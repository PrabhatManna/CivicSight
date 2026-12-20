import { AlertTriangle, CheckCircle2, MapPin, ShieldCheck } from "lucide-react";
import { resolveMediaUrl } from "../api/client";
import type { EvidenceRecord, IssueRecord } from "../types/issue";
import { VerificationBadge } from "./Badges";

function EvidenceMeta({ ev, fallbackLabel }: { ev: EvidenceRecord | null; fallbackLabel: string }) {
  if (!ev) {
    return (
      <div className="text-[11px] text-[#6E849C]">{fallbackLabel}</div>
    );
  }
  return (
    <div className="space-y-1.5 text-[11px] text-[#9BAEC2]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10px] text-[#14D8C5]">{ev.evidenceId}</span>
        <VerificationBadge state={ev.verificationState} />
      </div>
      <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#C7D4E2]">
        <MapPin className="h-3 w-3 text-[#39A9FF]" />
        {ev.latitude.toFixed(6)}, {ev.longitude.toFixed(6)}
        {ev.accuracyMeters !== null && (
          <span className="text-[#6E849C]">(±{ev.accuracyMeters}m)</span>
        )}
      </div>
      <div className="font-mono text-[10px] text-[#6E849C]">
        Captured: {new Date(ev.clientCaptureTimestamp).toLocaleString()}
      </div>
      <div className="break-all font-mono text-[9px] text-[#5B728A]">
        SHA-256: {ev.sha256.slice(0, 24)}…
      </div>
      {ev.remarks && (
        <p className="rounded-md border border-white/[0.08] bg-[#07111F]/80 p-2 text-xs text-[#DCE6F2]">
          {ev.remarks}
        </p>
      )}
    </div>
  );
}

export function BeforeAfterComparison({ issue }: { issue: IssueRecord }) {
  const beforeEv = issue.originalEvidence;
  const afterEv = issue.resolutionEvidence;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* BEFORE */}
        <div className="space-y-3 rounded-xl border border-white/[0.1] bg-[#0B192B]/80 p-4">
          <div className="flex items-center justify-between">
            <span className="rounded-md border border-[#EF5350]/35 bg-[#EF5350]/12 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#FF8A88]">
              Before Repair
            </span>
            <span className="font-mono text-[10px] text-[#6E849C]">Original Citizen Evidence</span>
          </div>
          <div className="overflow-hidden rounded-lg border border-white/[0.08] bg-[#050C17]">
            <img
              src={resolveMediaUrl(beforeEv?.imageUrl || issue.imageUrl)}
              alt="Before repair civic evidence"
              className="aspect-video w-full object-cover"
            />
          </div>
          <EvidenceMeta ev={beforeEv} fallbackLabel="Legacy record — original hash unavailable." />
        </div>

        {/* AFTER */}
        <div className="space-y-3 rounded-xl border border-[#14D8C5]/25 bg-[#0B192B]/80 p-4">
          <div className="flex items-center justify-between">
            <span className="rounded-md border border-[#14D8C5]/40 bg-[#14D8C5]/12 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#5EEAD4]">
              After Repair
            </span>
            <span className="font-mono text-[10px] text-[#6E849C]">Authority Resolution Evidence</span>
          </div>
          {afterEv ? (
            <>
              <div className="overflow-hidden rounded-lg border border-white/[0.08] bg-[#050C17]">
                <img
                  src={resolveMediaUrl(afterEv.imageUrl)}
                  alt="After repair resolution evidence"
                  className="aspect-video w-full object-cover"
                />
              </div>
              <EvidenceMeta ev={afterEv} fallbackLabel="" />
            </>
          ) : (
            <div className="flex aspect-video items-center justify-center rounded-lg border border-dashed border-white/[0.12] bg-[#07111F]/60 text-xs text-[#6E849C]">
              Awaiting authority after-repair capture
            </div>
          )}
        </div>
      </div>

      {/* Distance & Verification Comparison Bar */}
      {afterEv && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
            afterEv.distanceFlagged
              ? "border-[#F5A623]/40 bg-[#F5A623]/10 text-[#FCD48B]"
              : "border-[#14D8C5]/30 bg-[#14D8C5]/10 text-[#C7D4E2]"
          }`}
        >
          <div className="flex items-center gap-2">
            {afterEv.distanceFlagged ? (
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#F5A623]" />
            ) : (
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#14D8C5]" />
            )}
            <span>
              Distance between BEFORE &amp; AFTER locations:{" "}
              <strong className="font-mono">
                {afterEv.distanceFromOriginalMeters !== null
                  ? `${afterEv.distanceFromOriginalMeters}m`
                  : "Unknown"}
              </strong>
              {afterEv.distanceFlagged &&
                " — Flagged for additional verification (far from original complaint location)."}
            </span>
          </div>

          {issue.resolutionVerification && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                issue.resolutionVerification.decision === "APPROVED"
                  ? "bg-emerald-400/20 text-emerald-300"
                  : "bg-[#EF5350]/20 text-[#FF8A88]"
              }`}
            >
              <CheckCircle2 className="h-3 w-3" />
              {issue.resolutionVerification.decision}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
