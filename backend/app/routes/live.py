from __future__ import annotations

import asyncio
import base64
import json
import logging
import time
from typing import Optional

from fastapi import APIRouter, Depends, Query, WebSocket, WebSocketDisconnect
from google import genai
from google.genai import types

from app.config import Settings, get_settings
from app.models.issue import UserPublic
from app.services.auth_service import decode_access_token, get_current_user, to_public_user
from app.services.gemini_router import LIVE_AVATAR_NOTE, get_gemini_router
from app.services.storage_service import get_storage_services

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/live", tags=["live"])

LIVE_CIVIC_SYSTEM_INSTRUCTION = """You are CivicSight's Live Civic Assistant, helping citizens inspect outdoor public infrastructure in real time through their camera and microphone.

Guidelines:
1. Identify visible civic issues clearly: road potholes, open manholes, garbage accumulation, waterlogging, drainage blockages, damaged roads, broken streetlights, or other public hazards.
2. Prioritize safety first: if you see an open manhole, exposed wiring, fallen pole, or active traffic lane hazard, immediately advise the citizen to maintain a safe distance.
3. Give practical framing guidance so the citizen captures a clear, well-lit evidence photo for official inspection (e.g., step back safely to show surrounding curb/road context, keep the camera steady).
4. Keep spoken replies concise, helpful, and natural — 1 to 3 short sentences.
5. Never invent or guess GPS coordinates, street addresses, or ward numbers.
6. IMPORTANT: Your guidance is preliminary only. Never claim a complaint has been officially filed, approved, or assigned. When appropriate, remind the citizen to tap "Capture Evidence for Official Analysis" so the photo goes through CivicSight's structured AI verification and GPS recording pipeline.
"""

MAX_AUDIO_CHUNK_BYTES = 128 * 1024  # 128 KB
MAX_VIDEO_FRAME_BYTES = 200 * 1024  # 200 KB
MIN_VIDEO_INTERVAL_SECONDS = 0.5  # <= 2 FPS
MAX_TEXT_CHARS = 1000


def _sanitize_ws_error(exc: Exception) -> str:
    msg = str(exc).replace("\n", " ").strip()
    if len(msg) > 200:
        msg = msg[:197] + "..."
    return f"{type(exc).__name__}: {msg}" if msg else type(exc).__name__


@router.get("/status")
def get_live_status(
    _user: UserPublic = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    router_svc = get_gemini_router()
    return {
        "liveModel": settings.gemini_live_model,
        "fallbackLiveModel": settings.gemini_live_fallback_model,
        "configured": settings.gemini_configured,
        "activeSessions": router_svc.get_live_active_sessions(),
        "maxConcurrentSessions": settings.live_max_concurrent_sessions,
        "maxSessionSeconds": settings.live_max_session_seconds,
        "avatarSupported": False,
        "avatarNote": LIVE_AVATAR_NOTE,
    }


@router.websocket("/ws")
async def live_civic_assistant_ws(
    websocket: WebSocket,
    token: Optional[str] = Query(default=None),
    settings: Settings = Depends(get_settings),
) -> None:
    # Authenticate BEFORE accepting the WebSocket upgrade
    if not token:
        await websocket.close(code=4401, reason="Authentication required")
        return

    try:
        payload = decode_access_token(token, settings)
        user_id = str(payload.get("sub") or "")
        repo, _ = get_storage_services(settings)
        stored = repo.get_user_by_id(user_id) if user_id else None
        if stored is None:
            await websocket.close(code=4401, reason="Invalid user session")
            return
        _user = to_public_user(stored)
    except Exception:
        await websocket.close(code=4401, reason="Invalid or expired token")
        return

    await websocket.accept()

    if not settings.gemini_configured:
        await websocket.send_json(
            {
                "type": "error",
                "message": "Gemini API key is not configured on the backend.",
            }
        )
        await websocket.close(code=4503, reason="Gemini not configured")
        return

    router_svc = get_gemini_router()
    if router_svc.get_live_active_sessions() >= settings.live_max_concurrent_sessions:
        await websocket.send_json(
            {
                "type": "error",
                "message": "Maximum concurrent Live Civic Assistant sessions reached. Please try again shortly.",
            }
        )
        await websocket.close(code=4429, reason="Too many concurrent live sessions")
        return

    candidates: list[str] = []
    for m in (settings.gemini_live_model, settings.gemini_live_fallback_model):
        clean = (m or "").strip()
        if clean and clean not in candidates:
            candidates.append(clean)

    live_config = types.LiveConnectConfig(
        response_modalities=[types.Modality.AUDIO],
        input_audio_transcription=types.AudioTranscriptionConfig(),
        output_audio_transcription=types.AudioTranscriptionConfig(),
        speech_config=types.SpeechConfig(
            voice_config=types.VoiceConfig(
                prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name="Fola")
            )
        ),
        system_instruction=types.Content(
            parts=[types.Part(text=LIVE_CIVIC_SYSTEM_INSTRUCTION)]
        ),
    )

    client_beta = genai.Client(
        api_key=settings.gemini_api_key,
        http_options={"api_version": "v1beta"},
    )

    connected_model: Optional[str] = None
    last_err: Optional[str] = None

    for candidate in candidates:
        try:
            async with client_beta.aio.live.connect(model=candidate, config=live_config) as session:
                connected_model = candidate
                router_svc.record_live_session_start(candidate, settings)
                await websocket.send_json(
                    {
                        "type": "ready",
                        "model": candidate,
                        "fallbackUsed": candidate != settings.gemini_live_model,
                        "maxSessionSeconds": settings.live_max_session_seconds,
                        "avatarSupported": False,
                        "avatarNote": LIVE_AVATAR_NOTE,
                    }
                )

                stop_reason: Optional[str] = None
                last_video_ts = 0.0
                first_audio_seen = False

                async def client_to_gemini() -> None:
                    nonlocal last_video_ts
                    while True:
                        raw_msg = await websocket.receive_text()
                        try:
                            msg = json.loads(raw_msg)
                        except json.JSONDecodeError:
                            continue
                        if not isinstance(msg, dict):
                            continue
                        msg_type = msg.get("type")

                        if msg_type == "stop":
                            break
                        if msg_type == "audio":
                            data_b64 = msg.get("data")
                            if not isinstance(data_b64, str) or not data_b64:
                                continue
                            try:
                                pcm_bytes = base64.b64decode(data_b64)
                            except Exception:
                                continue
                            if not pcm_bytes or len(pcm_bytes) > MAX_AUDIO_CHUNK_BYTES:
                                continue
                            await session.send_realtime_input(
                                audio=types.Blob(data=pcm_bytes, mime_type="audio/pcm;rate=16000")
                            )
                        elif msg_type == "video":
                            now = time.monotonic()
                            if now - last_video_ts < MIN_VIDEO_INTERVAL_SECONDS:
                                continue
                            data_b64 = msg.get("data")
                            if not isinstance(data_b64, str) or not data_b64:
                                continue
                            try:
                                jpeg_bytes = base64.b64decode(data_b64)
                            except Exception:
                                continue
                            if not jpeg_bytes or len(jpeg_bytes) > MAX_VIDEO_FRAME_BYTES:
                                continue
                            last_video_ts = now
                            await session.send_realtime_input(
                                video=types.Blob(data=jpeg_bytes, mime_type="image/jpeg")
                            )
                        elif msg_type == "text":
                            txt = msg.get("text")
                            if isinstance(txt, str):
                                clean_txt = txt.strip()[:MAX_TEXT_CHARS]
                                if clean_txt:
                                    await session.send_realtime_input(text=clean_txt)

                async def gemini_to_client() -> None:
                    nonlocal first_audio_seen
                    while True:
                        async for response in session.receive():
                            sc = response.server_content
                            if not sc:
                                continue
                            if sc.interrupted:
                                first_audio_seen = False
                                await websocket.send_json({"type": "interrupted"})
                            if sc.input_transcription and sc.input_transcription.text:
                                await websocket.send_json(
                                    {
                                        "type": "transcript",
                                        "source": "user",
                                        "text": sc.input_transcription.text,
                                    }
                                )
                            if sc.model_turn and sc.model_turn.parts:
                                for part in sc.model_turn.parts:
                                    inline = part.inline_data
                                    if inline and inline.data:
                                        chunk = inline.data
                                        if not first_audio_seen and len(chunk) <= 4 and all(b == 0 for b in chunk):
                                            continue
                                        first_audio_seen = True
                                        await websocket.send_json(
                                            {
                                                "type": "audio",
                                                "data": base64.b64encode(chunk).decode("ascii"),
                                                "mimeType": inline.mime_type or "audio/pcm;rate=24000",
                                            }
                                        )
                            if sc.output_transcription and sc.output_transcription.text:
                                await websocket.send_json(
                                    {
                                        "type": "transcript",
                                        "source": "model",
                                        "text": sc.output_transcription.text,
                                    }
                                )
                            if sc.turn_complete:
                                first_audio_seen = False
                                await websocket.send_json({"type": "turn_complete"})

                c2g = asyncio.create_task(client_to_gemini())
                g2c = asyncio.create_task(gemini_to_client())
                try:
                    done, pending = await asyncio.wait(
                        {c2g, g2c},
                        timeout=max(30, int(settings.live_max_session_seconds)),
                        return_when=asyncio.FIRST_COMPLETED,
                    )
                    for task in pending:
                        task.cancel()
                    await asyncio.gather(*pending, return_exceptions=True)

                    if not done:
                        stop_reason = "Session duration limit reached."
                        try:
                            await websocket.send_json({"type": "ended", "reason": stop_reason})
                        except Exception:
                            pass
                    else:
                        for task in done:
                            exc = task.exception()
                            if exc and not isinstance(exc, (WebSocketDisconnect, asyncio.CancelledError)):
                                last_err = _sanitize_ws_error(exc)
                                logger.warning("Gemini Live session error (%s): %s", candidate, last_err)
                                try:
                                    await websocket.send_json(
                                        {"type": "error", "message": f"Live session ended: {last_err}"}
                                    )
                                except Exception:
                                    pass
                finally:
                    for task in (c2g, g2c):
                        if not task.done():
                            task.cancel()
                    await asyncio.gather(c2g, g2c, return_exceptions=True)
                    router_svc.record_live_session_end(candidate, settings, error=last_err)
                break
        except WebSocketDisconnect:
            break
        except Exception as exc:
            last_err = _sanitize_ws_error(exc)
            logger.warning("Failed to open Gemini Live session on %s: %s", candidate, last_err)
            router_svc.record_live_session_start(candidate, settings)
            router_svc.record_live_session_end(candidate, settings, error=last_err)
            continue

    if connected_model is None:
        try:
            await websocket.send_json(
                {
                    "type": "error",
                    "message": f"Unable to connect to Gemini Live models ({', '.join(candidates)}). {last_err or ''}".strip(),
                }
            )
            await websocket.close(code=4502, reason="Gemini Live unavailable")
        except Exception:
            pass
    else:
        try:
            await websocket.close()
        except Exception:
            pass
