import { CheckCircle2, Clock } from "lucide-react";
import {
  STATUS_COLORS,
  type AuditLogEntry,
  type IssueStatus,
} from "../types/issue";

const MAIN_FLOW: IssueStatus[] = [
  "Submitted",
  "AI Verified",
  "Under Review",
  "Assigned",
  "In Progress",
  "Resolution Submitted",
  "Resolved",
];

export function StatusTimeline({
  currentStatus,
  history,
  showInternalRemarks = false,
}: {
  currentStatus: IssueStatus;
  history: AuditLogEntry[];
  showInternalRemarks?: boolean;
}) {
  const isSpecial = currentStatus === "Reopened" || currentStatus === "Rejected";
  const currentIdx = MAIN_FLOW.indexOf(currentStatus);

  return (
    <div className="space-y-6">
      {/* Visual Horizontal 7-Step Lifecycle Rail */}
      <div className="overflow-x-auto pb-2">
        <div className="flex min-w-[640px] items-start justify-between gap-2">
          {MAIN_FLOW.map((step, idx) => {
            const reached = !isSpecial && currentIdx >= idx;
            const active = currentStatus === step;
            const color = STATUS_COLORS[step];
            return (
              <div key={step} className="relative flex flex-1 flex-col items-center text-center">
                {idx < MAIN_FLOW.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="absolute left-[55%] right-[-45%] top-3.5 h-[2px]"
                    style={{
                      backgroundColor:
                        !isSpecial && currentIdx > idx
                          ? color
                          : "rgba(255,255,255,0.1)",
                    }}
                  />
                )}
                <div
                  className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 text-[10px] font-bold transition-all ${
                    active ? "scale-110 shadow-lg" : ""
                  }`}
                  style={{
                    borderColor: reached ? color : "rgba(255,255,255,0.18)",
                    backgroundColor: reached ? `${color}28` : "#07111F",
                    color: reached ? color : "#6E849C",
                  }}
                >
                  {reached ? <CheckCircle2 className="h-3.5 w-3.5" /> : idx + 1}
                </div>
                <span
                  className="mt-2 text-[10px] font-semibold leading-tight"
                  style={{ color: active ? "#F5F7FA" : reached ? "#C7D4E2" : "#6E849C" }}
                >
                  {step}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {isSpecial && (
        <div
          className="rounded-lg border px-3.5 py-2 text-xs font-semibold"
          style={{
            borderColor: `${STATUS_COLORS[currentStatus]}55`,
            backgroundColor: `${STATUS_COLORS[currentStatus]}16`,
            color: STATUS_COLORS[currentStatus],
          }}
        >
          Current Status: {currentStatus}
        </div>
      )}

      {/* Chronological Audit Trail */}
      {history.length > 0 && (
        <div className="space-y-3 border-t border-white/[0.08] pt-4">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9BAEC2]">
            Chronological Audit Trail ({history.length})
          </div>
          <ol className="relative space-y-3 border-l border-white/[0.12] pl-4">
            {history.map((entry) => {
              const col = STATUS_COLORS[entry.newStatus as IssueStatus] ?? "#14D8C5";
              return (
                <li key={entry.auditId} className="relative space-y-1">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[#07111F]"
                    style={{ backgroundColor: col }}
                  />
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-[#F5F7FA]">
                      {entry.previousStatus ? `${entry.previousStatus} → ` : ""}
                      <span style={{ color: col }}>{entry.newStatus}</span>
                    </span>
                    <span className="font-mono text-[10px] text-[#6E849C]">
                      <Clock className="mr-1 inline h-3 w-3" />
                      {new Date(entry.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#9BAEC2]">
                    By <span className="text-[#DCE6F2]">{entry.updatedByName}</span>{" "}
                    <span className="font-mono text-[10px] uppercase text-[#6E849C]">
                      ({entry.updatedByRole})
                    </span>
                    {entry.evidenceId && (
                      <span className="ml-2 font-mono text-[10px] text-[#14D8C5]">
                        [{entry.evidenceId}]
                      </span>
                    )}
                  </div>
                  {entry.remarks && (
                    <p className="text-xs leading-relaxed text-[#C7D4E2]">{entry.remarks}</p>
                  )}
                  {showInternalRemarks && entry.internalRemarks && (
                    <p className="rounded-md border border-[#F5A623]/25 bg-[#F5A623]/10 px-2.5 py-1.5 text-[11px] text-[#FCD48B]">
                      <strong>Internal Note:</strong> {entry.internalRemarks}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
