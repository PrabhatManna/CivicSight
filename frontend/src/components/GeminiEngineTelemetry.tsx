import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  Cpu,
  Database,
  Loader2,
  Radio,
  RefreshCw,
} from "lucide-react";
import { probeAiModels } from "../api/client";
import type { AiEngineTelemetry, HealthResponse, ModelHealthItem } from "../types/issue";
import { GlassPanel } from "./ui";
import type { ToastMessage } from "./Toast";

function statusMeta(status?: AiEngineTelemetry["connectionStatus"]) {
  switch (status) {
    case "verified_online":
      return {
        label: "Verified Online",
        dot: "bg-[#14D8C5]",
        badge: "border-[#14D8C5]/35 bg-[#14D8C5]/10 text-[#5EEAD4]",
      };
    case "degraded_fallback":
      return {
        label: "Active (Fallback)",
        dot: "bg-[#F5A623]",
        badge: "border-[#F5A623]/35 bg-[#F5A623]/10 text-[#FCD48B]",
      };
    case "offline":
      return {
        label: "Offline",
        dot: "bg-[#EF5350]",
        badge: "border-[#EF5350]/35 bg-[#EF5350]/10 text-[#FF8A88]",
      };
    default:
      return {
        label: "Configured · Unverified",
        dot: "bg-[#39A9FF]",
        badge: "border-[#39A9FF]/35 bg-[#39A9FF]/10 text-[#7DC7FF]",
      };
  }
}

function modelPillClass(status: ModelHealthItem["status"]) {
  if (status === "online") return "border-[#14D8C5]/35 bg-[#14D8C5]/10 text-[#5EEAD4]";
  if (status === "degraded") return "border-[#F5A623]/35 bg-[#F5A623]/10 text-[#FCD48B]";
  if (status === "unavailable" || status === "offline")
    return "border-[#EF5350]/35 bg-[#EF5350]/10 text-[#FF8A88]";
  return "border-white/10 bg-[#07111F] text-[#9BAEC2]";
}

export function GeminiEngineTelemetry({
  variant,
  health,
  onProbed,
  onNotify,
}: {
  variant: "sidebar" | "panel";
  health: HealthResponse | null;
  onProbed?: (aiEngine: AiEngineTelemetry) => void;
  onNotify?: (type: ToastMessage["type"], text: string) => void;
}) {
  const [probing, setProbing] = useState(false);
  const ai = health?.aiEngine;
  const meta = statusMeta(ai?.connectionStatus);

  const handleProbe = async () => {
    setProbing(true);
    try {
      const updated = await probeAiModels();
      onProbed?.(updated);
      onNotify?.(
        "success",
        updated.activeModel
          ? `Model check complete. Active model: ${updated.activeModel}`
          : "Model check complete. No configured analysis model responded."
      );
    } catch (err) {
      onNotify?.("error", err instanceof Error ? err.message : "Failed to probe models.");
    } finally {
      setProbing(false);
    }
  };

  if (variant === "sidebar") {
    return (
      <div className="space-y-2.5">
        <div className="rounded-xl border border-white/[0.08] bg-[#0B192B]/90 p-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#F5F7FA]">
            <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
            <span>{health ? meta.label : "Connecting..."}</span>
          </div>

          <div className="mt-2.5 space-y-1.5 border-t border-white/[0.06] pt-2.5 text-[10px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold uppercase tracking-wider text-[#6E849C]">
                Primary
              </span>
              <span className="truncate font-mono text-[#F5F7FA]">
                {ai?.primaryModel ?? health?.geminiModel ?? "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold uppercase tracking-wider text-[#6E849C]">
                Live
              </span>
              <span className="truncate font-mono text-[#5EEAD4]">
                {ai?.liveModel ?? health?.liveModel ?? "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold uppercase tracking-wider text-[#6E849C]">
                Fallback
              </span>
              <span className="truncate font-mono text-[#7DC7FF]">
                {ai?.fallbackModel ?? health?.fallbackModel ?? "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-1.5">
              <span className="font-semibold uppercase tracking-wider text-[#6E849C]">
                Active
              </span>
              <span className="truncate font-mono font-semibold text-[#14D8C5]">
                {ai?.activeModel ?? "Pending check"}
              </span>
            </div>
          </div>
        </div>

        {/* Storage mode strictly separated from AI engine status */}
        <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#07111F]/90 px-3 py-2 text-[10px]">
          <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[#6E849C]">
            <Database className="h-3 w-3 text-[#39A9FF]" />
            Storage
          </span>
          <span className="font-mono text-[#C7D4E2]">
            {health
              ? health.storageMode === "firebase"
                ? "Firebase Firestore"
                : "Local JSON"
              : "—"}
          </span>
        </div>
      </div>
    );
  }

  const modelList = ai ? Object.values(ai.models) : [];

  return (
    <GlassPanel accentLine="blue" className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display flex items-center gap-2 text-sm font-bold text-[#F5F7FA]">
            <Cpu className="h-4 w-4 text-[#14D8C5]" />
            Gemini Multi-Model Engine Telemetry
          </h2>
          <p className="mt-0.5 text-[11px] text-[#9BAEC2]">
            Real backend model routing, live API verification status, and latency metrics
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold ${meta.badge}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
            {meta.label}
          </span>
          <button
            type="button"
            onClick={() => void handleProbe()}
            disabled={probing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#101F33] px-3 py-1.5 text-xs font-semibold text-[#F5F7FA] hover:border-[#14D8C5]/45 disabled:opacity-60"
          >
            {probing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#14D8C5]" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5 text-[#14D8C5]" />
            )}
            Verify Models
          </button>
        </div>
      </div>

      {/* Primary / Live / Fallback / Active Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-white/[0.08] bg-[#07111F]/80 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6E849C]">
            Primary Model
          </div>
          <div className="mt-1 font-display text-sm font-bold text-[#F5F7FA]">
            Gemini 4 Carbon
          </div>
          <div className="font-mono text-[10px] text-[#9BAEC2]">
            {ai?.primaryModel ?? health?.geminiModel ?? "—"}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#07111F]/80 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6E849C]">
            Live Model
          </div>
          <div className="mt-1 flex items-center gap-1.5 font-display text-sm font-bold text-[#5EEAD4]">
            <Radio className="h-3.5 w-3.5" />
            Gemini 3.8 Live
          </div>
          <div className="font-mono text-[10px] text-[#9BAEC2]">
            {ai?.liveModel ?? health?.liveModel ?? "—"} · Active: {ai?.liveActiveSessions ?? 0}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#07111F]/80 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6E849C]">
            Fallback Model
          </div>
          <div className="mt-1 font-display text-sm font-bold text-[#7DC7FF]">
            Gemini 4 Hydrogen
          </div>
          <div className="font-mono text-[10px] text-[#9BAEC2]">
            {ai?.fallbackModel ?? health?.fallbackModel ?? "—"}
          </div>
        </div>

        <div className="rounded-xl border border-[#14D8C5]/25 bg-[#07111F]/80 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#14D8C5]">
            Active Model (Last Verified)
          </div>
          <div className="mt-1 truncate font-mono text-sm font-bold text-[#F5F7FA]">
            {ai?.activeModel ?? "Pending check"}
          </div>
          <div className="font-mono text-[10px] text-[#6E849C]">
            {ai?.lastSuccessfulRequestAt
              ? `Last OK: ${new Date(ai.lastSuccessfulRequestAt).toLocaleTimeString()}`
              : "No analysis recorded yet"}
          </div>
        </div>
      </div>

      {/* Numeric Counters */}
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-white/[0.06] bg-[#0B192B]/70 p-2.5 text-xs">
          <div className="text-[10px] text-[#6E849C]">Avg Latency</div>
          <div className="mt-0.5 font-mono text-base font-bold text-[#F5F7FA]">
            {ai?.averageLatencyMs !== null && ai?.averageLatencyMs !== undefined
              ? `${ai.averageLatencyMs} ms`
              : "—"}
          </div>
        </div>
        <div className="rounded-lg border border-white/[0.06] bg-[#0B192B]/70 p-2.5 text-xs">
          <div className="text-[10px] text-[#6E849C]">Successful Analyses</div>
          <div className="mt-0.5 font-mono text-base font-bold text-[#14D8C5]">
            {ai?.successfulAnalysisCount ?? 0}
          </div>
        </div>
        <div className="rounded-lg border border-white/[0.06] bg-[#0B192B]/70 p-2.5 text-xs">
          <div className="text-[10px] text-[#6E849C]">Failed Requests</div>
          <div className="mt-0.5 font-mono text-base font-bold text-[#EF5350]">
            {ai?.failedRequestCount ?? 0}
          </div>
        </div>
        <div className="rounded-lg border border-white/[0.06] bg-[#0B192B]/70 p-2.5 text-xs">
          <div className="text-[10px] text-[#6E849C]">Fallback Invocations</div>
          <div className="mt-0.5 font-mono text-base font-bold text-[#F5A623]">
            {ai?.fallbackInvocationCount ?? 0}
          </div>
        </div>
      </div>

      {/* Per-Model Health Matrix */}
      {modelList.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {modelList.map((m) => (
            <div
              key={m.modelId}
              title={m.lastError || `${m.displayName} (${m.role})`}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] ${modelPillClass(
                m.status
              )}`}
            >
              <Activity className="h-3 w-3" />
              <span>{m.modelId}</span>
              <span className="opacity-70">· {m.status}</span>
              {m.lastLatencyMs !== null && (
                <span className="opacity-70">{m.lastLatencyMs}ms</span>
              )}
            </div>
          ))}
        </div>
      )}

      {ai?.lastError && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#F5A623]/30 bg-[#F5A623]/10 px-3 py-2 text-[10px] text-[#FCD48B]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F5A623]" />
          <span className="break-all font-mono">Latest model notice: {ai.lastError}</span>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[10px] text-[#6E849C]">
        <span>
          Live Avatar: {ai?.liveAvatarSupported ? "Supported" : "Unavailable on current endpoint/tier (using voice + transcript + optional client visual)"}
        </span>
        <span className="inline-flex items-center gap-1 font-mono">
          <Database className="h-3 w-3 text-[#39A9FF]" />
          Storage: {health?.storageMode === "firebase" ? "Firebase Firestore" : "Local JSON"}
        </span>
      </div>
    </GlassPanel>
  );
}
