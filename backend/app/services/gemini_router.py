from __future__ import annotations

import logging
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from typing import Optional

from fastapi import HTTPException
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import ValidationError

from app.config import Settings
from app.models.issue import (
    AiEngineTelemetry,
    AnalyzeResponse,
    GeminiAnalysisResult,
    ModelHealthItem,
)

logger = logging.getLogger(__name__)

LIVE_AVATAR_NOTE = (
    "Server-side Gemini Live Avatar video is unavailable on the current API endpoint/tier; "
    "using live 24 kHz audio, transcripts, and optional client-side visual assistant."
)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _sanitize_error(exc: Exception) -> str:
    """Return a concise, safe error summary without exposing secrets or raw payloads."""
    raw = str(exc).replace("\n", " ").strip()
    if len(raw) > 220:
        raw = raw[:217] + "..."
    return f"{type(exc).__name__}: {raw}" if raw else type(exc).__name__


def _build_display_name(model_id: str) -> str:
    known = {
        "gemini-4-carbon": "Gemini 4 Carbon",
        "gemini-4-hydrogen": "Gemini 4 Hydrogen",
        "gemini-4-neon": "Gemini 4 Neon",
        "gemini-helium": "Gemini Helium",
        "gemini-3.5-flash-lite": "Gemini 3.5 Flash-Lite",
        "gemini-3.8-live": "Gemini 3.8 Live",
        "gemini-live-1": "Gemini Live 1",
    }
    return known.get(model_id, model_id)


def _is_thinking_level_rejection(exc: Exception) -> bool:
    msg = str(exc).lower()
    return ("thinking" in msg or "generation_config" in msg) and (
        "invalid" in msg or "not supported" in msg or "400" in msg
    )


class GeminiModelRouter:
    """Centralized multi-model Gemini router with honest telemetry & bounded failover."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._active_model: Optional[str] = None
        self._last_successful_model: Optional[str] = None
        self._last_successful_request_at: Optional[str] = None
        self._last_error: Optional[str] = None
        self._successful_analysis_count: int = 0
        self._failed_request_count: int = 0
        self._fallback_invocation_count: int = 0
        self._total_latency_ms: int = 0
        self._live_active_sessions: int = 0
        self._live_total_sessions: int = 0
        self._model_stats: dict[str, ModelHealthItem] = {}

    def _ensure_models_locked(self, settings: Settings) -> list[tuple[str, str]]:
        specs: list[tuple[str, str]] = [
            (settings.gemini_model, "primary"),
            (settings.gemini_fallback_model, "fallback"),
            (settings.gemini_neon_model, "reasoning"),
            (settings.gemini_helium_model, "fast_fallback"),
            (settings.gemini_lite_model, "lightweight_fallback"),
            (settings.gemini_live_model, "live"),
            (settings.gemini_live_fallback_model, "live_fallback"),
        ]
        seen: set[str] = set()
        ordered: list[tuple[str, str]] = []
        for model_id, role in specs:
            clean = (model_id or "").strip()
            if not clean or clean in seen:
                continue
            seen.add(clean)
            ordered.append((clean, role))
            if clean not in self._model_stats:
                self._model_stats[clean] = ModelHealthItem(
                    modelId=clean,
                    role=role,
                    displayName=_build_display_name(clean),
                    status="offline" if not settings.gemini_configured else "unverified",
                )
            else:
                self._model_stats[clean].role = role
                if not settings.gemini_configured:
                    self._model_stats[clean].status = "offline"
        return ordered

    def _build_client(self, settings: Settings, timeout_ms: int) -> genai.Client:
        if not settings.gemini_configured:
            raise HTTPException(
                status_code=503,
                detail=(
                    "Gemini API key is not configured on the backend. "
                    "Set GEMINI_API_KEY in the server environment or backend/.env."
                ),
            )
        # Critical: attempts=1 prevents SDK from stalling 20-30s retrying Free Tier 429s
        return genai.Client(
            api_key=settings.gemini_api_key,
            http_options=types.HttpOptions(
                timeout=timeout_ms,
                retry_options=types.HttpRetryOptions(attempts=1),
            ),
        )

    def build_analysis_chain(self, settings: Settings, model_mode: str = "auto") -> list[str]:
        mode = (model_mode or "auto").strip().lower()
        if mode == "neon":
            raw = [
                settings.gemini_neon_model,
                settings.gemini_model,
                settings.gemini_fallback_model,
                settings.gemini_helium_model,
                settings.gemini_lite_model,
            ]
        else:
            raw = [
                settings.gemini_model,
                settings.gemini_fallback_model,
                settings.gemini_helium_model,
                settings.gemini_lite_model,
            ]
        chain: list[str] = []
        for m in raw:
            clean = (m or "").strip()
            if clean and clean not in chain:
                chain.append(clean)
        return chain

    def _timeout_for_model(self, model_id: str, settings: Settings) -> int:
        if model_id == settings.gemini_fallback_model:
            return max(2000, int(settings.gemini_fallback_timeout_ms))
        return max(3000, int(settings.gemini_request_timeout_ms))

    def _call_interaction_structured(
        self,
        client: genai.Client,
        model: str,
        system_instruction: str,
        user_text: str,
        image_b64: str,
        out_mime: str,
    ) -> GeminiAnalysisResult:
        kwargs = {
            "model": model,
            "system_instruction": system_instruction,
            "input": [
                {"type": "text", "text": user_text},
                {
                    "type": "image",
                    "data": image_b64,
                    "mime_type": out_mime,
                },
            ],
            "response_format": {
                "type": "text",
                "mime_type": "application/json",
                "schema": GeminiAnalysisResult.model_json_schema(),
            },
            "generation_config": {"thinking_level": "low"},
            "store": False,
        }
        try:
            interaction = client.interactions.create(**kwargs)
        except Exception as exc:
            if _is_thinking_level_rejection(exc):
                logger.info("Model %s rejected thinking_level='low'; retrying once without generation_config", model)
                kwargs.pop("generation_config", None)
                interaction = client.interactions.create(**kwargs)
            else:
                raise

        raw_text = interaction.output_text
        if not raw_text:
            raise ValueError("Gemini returned an empty response body.")
        return GeminiAnalysisResult.model_validate_json(raw_text)

    def _classify_model_error_status(self, err_msg: str) -> str:
        low = err_msg.lower()
        if "429" in low or "rate limit" in low or "quota" in low or "resource_exhausted" in low:
            return "unavailable"
        if "404" in low or "not found" in low:
            return "unavailable"
        if "timeout" in low or "deadline" in low or "504" in low:
            return "degraded"
        return "offline"

    def analyze_image(
        self,
        *,
        image_b64: str,
        out_mime: str,
        system_instruction: str,
        user_text: str,
        settings: Settings,
        model_mode: str = "auto",
    ) -> AnalyzeResponse:
        if not settings.gemini_configured:
            raise HTTPException(
                status_code=503,
                detail=(
                    "Gemini API key is not configured on the backend. "
                    "Set GEMINI_API_KEY in the server environment or backend/.env."
                ),
            )

        chain = self.build_analysis_chain(settings, model_mode=model_mode)
        attempted: list[str] = []
        last_exc: Optional[Exception] = None
        last_err_summary: str = ""

        with self._lock:
            self._ensure_models_locked(settings)

        for idx, model in enumerate(chain):
            attempted.append(model)
            timeout_ms = self._timeout_for_model(model, settings)
            client = self._build_client(settings, timeout_ms=timeout_ms)
            t0 = time.perf_counter()

            try:
                parsed: Optional[GeminiAnalysisResult] = None
                max_json_attempts = max(1, int(settings.gemini_max_json_retries) + 1)
                for json_attempt in range(max_json_attempts):
                    try:
                        parsed = self._call_interaction_structured(
                            client=client,
                            model=model,
                            system_instruction=system_instruction,
                            user_text=user_text,
                            image_b64=image_b64,
                            out_mime=out_mime,
                        )
                        break
                    except (ValidationError, ValueError) as parse_err:
                        if json_attempt + 1 < max_json_attempts:
                            logger.warning(
                                "Model %s returned malformed JSON on attempt %d, retrying once: %s",
                                model,
                                json_attempt + 1,
                                parse_err,
                            )
                            continue
                        raise

                assert parsed is not None
                latency_ms = int(round((time.perf_counter() - t0) * 1000))
                fallback_used = idx > 0
                now_iso = _now_iso()

                with self._lock:
                    self._ensure_models_locked(settings)
                    self._active_model = model
                    self._last_successful_model = model
                    self._last_successful_request_at = now_iso
                    self._successful_analysis_count += 1
                    self._total_latency_ms += latency_ms
                    if fallback_used:
                        self._fallback_invocation_count += 1
                    item = self._model_stats[model]
                    item.status = "online"
                    item.lastLatencyMs = latency_ms
                    item.lastCheckedAt = now_iso
                    item.lastError = None
                    item.successCount += 1

                rejection_reason = None if parsed.is_civic_issue else (
                    parsed.rejection_reason
                    or "The captured image does not clearly show a civic infrastructure issue."
                )

                return AnalyzeResponse(
                    isCivicIssue=parsed.is_civic_issue,
                    rejectionReason=rejection_reason,
                    category=parsed.category,
                    description=parsed.description.strip(),
                    severity=parsed.severity,
                    severityReasoning=parsed.severity_reasoning.strip(),
                    safetyReasoning=parsed.safety_reasoning.strip(),
                    recommendedAction=parsed.recommended_action.strip(),
                    visibleEvidence=[cue.strip() for cue in parsed.visible_evidence if cue.strip()],
                    confidence=round(float(parsed.confidence), 4),
                    aiModel=model,
                    analyzedAt=now_iso,
                    fallbackUsed=fallback_used,
                    attemptedModels=attempted,
                    latencyMs=latency_ms,
                )

            except HTTPException:
                raise
            except (genai_errors.APIError, Exception) as exc:
                latency_ms = int(round((time.perf_counter() - t0) * 1000))
                err_summary = _sanitize_error(exc)
                last_exc = exc
                last_err_summary = err_summary
                now_iso = _now_iso()
                logger.warning("Gemini model %s failed (%dms): %s", model, latency_ms, err_summary)

                with self._lock:
                    self._ensure_models_locked(settings)
                    self._failed_request_count += 1
                    self._last_error = f"{model}: {err_summary}"
                    item = self._model_stats[model]
                    item.status = self._classify_model_error_status(err_summary)  # type: ignore[assignment]
                    item.lastLatencyMs = latency_ms
                    item.lastCheckedAt = now_iso
                    item.lastError = err_summary
                    item.errorCount += 1

        # All models in chain failed
        raise HTTPException(
            status_code=502,
            detail=(
                f"All configured Gemini models failed ({', '.join(attempted)}). "
                f"Last error: {last_err_summary or type(last_exc).__name__}"
            ),
        )

    def _probe_single_model(self, model_id: str, settings: Settings) -> tuple[str, bool, int, Optional[str]]:
        t0 = time.perf_counter()
        try:
            client = self._build_client(settings, timeout_ms=8000)
            try:
                res = client.interactions.create(
                    model=model_id,
                    input="Reply with just OK",
                    generation_config={"thinking_level": "low"},
                    store=False,
                )
            except Exception as exc:
                if _is_thinking_level_rejection(exc):
                    res = client.interactions.create(
                        model=model_id,
                        input="Reply with just OK",
                        store=False,
                    )
                else:
                    raise
            latency_ms = int(round((time.perf_counter() - t0) * 1000))
            if not res.output_text:
                return model_id, False, latency_ms, "Empty response"
            return model_id, True, latency_ms, None
        except Exception as exc:
            latency_ms = int(round((time.perf_counter() - t0) * 1000))
            return model_id, False, latency_ms, _sanitize_error(exc)

    def probe_models(self, settings: Settings) -> AiEngineTelemetry:
        if not settings.gemini_configured:
            return self.get_telemetry(settings)

        targets: list[str] = []
        for m in (
            settings.gemini_model,
            settings.gemini_fallback_model,
            settings.gemini_helium_model,
            settings.gemini_lite_model,
        ):
            clean = (m or "").strip()
            if clean and clean not in targets:
                targets.append(clean)

        results: dict[str, tuple[bool, int, Optional[str]]] = {}
        with ThreadPoolExecutor(max_workers=len(targets)) as pool:
            futs = [pool.submit(self._probe_single_model, m, settings) for m in targets]
            for fut in as_completed(futs):
                mid, ok, latency_ms, err = fut.result()
                results[mid] = (ok, latency_ms, err)

        now_iso = _now_iso()
        with self._lock:
            self._ensure_models_locked(settings)
            for mid, (ok, latency_ms, err) in results.items():
                item = self._model_stats[mid]
                item.lastLatencyMs = latency_ms
                item.lastCheckedAt = now_iso
                if ok:
                    item.status = "online"
                    item.lastError = None
                else:
                    item.status = self._classify_model_error_status(err or "")  # type: ignore[assignment]
                    item.lastError = err

            # Set activeModel to highest-priority probed model that responded OK
            chosen: Optional[str] = None
            for m in targets:
                if results.get(m, (False, 0, None))[0]:
                    chosen = m
                    break
            if chosen is not None:
                self._active_model = chosen
            elif all(not results.get(m, (False, 0, None))[0] for m in targets):
                self._active_model = None
                last_m = targets[0]
                self._last_error = f"{last_m}: {results[last_m][2] or 'Unavailable'}"

        return self.get_telemetry(settings)

    def record_live_session_start(self, model_id: str, settings: Settings) -> None:
        now_iso = _now_iso()
        with self._lock:
            self._ensure_models_locked(settings)
            self._live_active_sessions += 1
            self._live_total_sessions += 1
            if model_id in self._model_stats:
                item = self._model_stats[model_id]
                item.status = "online"
                item.lastCheckedAt = now_iso
                item.lastError = None
                item.successCount += 1

    def record_live_session_end(
        self,
        model_id: str,
        settings: Settings,
        error: Optional[str] = None,
    ) -> None:
        now_iso = _now_iso()
        with self._lock:
            self._ensure_models_locked(settings)
            if self._live_active_sessions > 0:
                self._live_active_sessions -= 1
            if error and model_id in self._model_stats:
                item = self._model_stats[model_id]
                item.status = self._classify_model_error_status(error)  # type: ignore[assignment]
                item.lastCheckedAt = now_iso
                item.lastError = error
                item.errorCount += 1

    def get_live_active_sessions(self) -> int:
        with self._lock:
            return self._live_active_sessions

    def get_telemetry(self, settings: Settings) -> AiEngineTelemetry:
        with self._lock:
            self._ensure_models_locked(settings)
            if not settings.gemini_configured:
                conn_status = "offline"
            elif self._active_model is None and self._failed_request_count == 0:
                conn_status = "configured_unverified"
            elif self._active_model == settings.gemini_model:
                conn_status = "verified_online"
            elif self._active_model is not None:
                conn_status = "degraded_fallback"
            else:
                conn_status = "offline"

            avg_latency = (
                int(round(self._total_latency_ms / self._successful_analysis_count))
                if self._successful_analysis_count > 0
                else None
            )

            return AiEngineTelemetry(
                primaryModel=settings.gemini_model,
                fallbackModel=settings.gemini_fallback_model,
                neonModel=settings.gemini_neon_model,
                heliumModel=settings.gemini_helium_model,
                liteModel=settings.gemini_lite_model,
                liveModel=settings.gemini_live_model,
                activeModel=self._active_model,
                lastSuccessfulModel=self._last_successful_model,
                connectionStatus=conn_status,  # type: ignore[arg-type]
                lastSuccessfulRequestAt=self._last_successful_request_at,
                averageLatencyMs=avg_latency,
                successfulAnalysisCount=self._successful_analysis_count,
                failedRequestCount=self._failed_request_count,
                fallbackInvocationCount=self._fallback_invocation_count,
                lastError=self._last_error,
                liveActiveSessions=self._live_active_sessions,
                liveTotalSessions=self._live_total_sessions,
                liveAvatarSupported=False,
                liveAvatarNote=LIVE_AVATAR_NOTE,
                models={k: v.model_copy() for k, v in self._model_stats.items()},
            )


_ROUTER_SINGLETON = GeminiModelRouter()


def get_gemini_router() -> GeminiModelRouter:
    return _ROUTER_SINGLETON
