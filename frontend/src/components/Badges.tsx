import type {
  IssueCategory,
  IssueStatus,
  SeverityLevel,
  VerificationState,
} from "../types/issue";

export function SeverityBadge({
  severity,
  size = "sm",
}: {
  severity: SeverityLevel;
  size?: "sm" | "md";
}) {
  const styles: Record<SeverityLevel, string> = {
    High: "bg-[#EF5350]/15 text-[#FF8A88] ring-1 ring-inset ring-[#EF5350]/40",
    Medium: "bg-[#F5A623]/15 text-[#FBC566] ring-1 ring-inset ring-[#F5A623]/40",
    Low: "bg-[#14B8A6]/15 text-[#5CE1D3] ring-1 ring-inset ring-[#14B8A6]/40",
  };
  const dots: Record<SeverityLevel, string> = {
    High: "bg-[#EF5350]",
    Medium: "bg-[#F5A623]",
    Low: "bg-[#14B8A6]",
  };
  const pad = size === "md" ? "px-3 py-1 text-xs" : "px-2.5 py-0.5 text-[11px]";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${pad} ${styles[severity]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dots[severity]}`} />
      {severity}
    </span>
  );
}

export function StatusBadge({ status }: { status: IssueStatus | string }) {
  const styles: Record<string, string> = {
    Submitted: "bg-slate-400/15 text-slate-200 ring-1 ring-inset ring-slate-400/35",
    "AI Verified": "bg-[#14D8C5]/15 text-[#5EEAD4] ring-1 ring-inset ring-[#14D8C5]/35",
    "Under Review": "bg-sky-400/15 text-sky-300 ring-1 ring-inset ring-sky-400/35",
    Assigned: "bg-indigo-400/15 text-indigo-300 ring-1 ring-inset ring-indigo-400/35",
    "In Progress": "bg-[#F5A623]/15 text-[#FBC566] ring-1 ring-inset ring-[#F5A623]/35",
    "Resolution Submitted": "bg-purple-400/15 text-purple-200 ring-1 ring-inset ring-purple-400/35",
    Resolved: "bg-emerald-400/15 text-emerald-300 ring-1 ring-inset ring-emerald-400/35",
    Reopened: "bg-rose-400/15 text-rose-200 ring-1 ring-inset ring-rose-400/35",
    Rejected: "bg-[#EF5350]/15 text-[#FF8A88] ring-1 ring-inset ring-[#EF5350]/35",
    Open: "bg-white/[0.06] text-[#DCE6F2] ring-1 ring-inset ring-white/[0.15]",
  };
  const cls = styles[status] ?? styles.Open;
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${cls}`}>
      {status}
    </span>
  );
}

export function VerificationBadge({ state }: { state: VerificationState }) {
  const styles: Record<VerificationState, string> = {
    "Location Verified": "bg-[#14D8C5]/15 text-[#5EEAD4] ring-1 ring-inset ring-[#14D8C5]/40",
    "Integrity Recorded": "bg-[#39A9FF]/15 text-[#7DC7FF] ring-1 ring-inset ring-[#39A9FF]/40",
    "Pending Verification": "bg-[#F5A623]/15 text-[#FCD48B] ring-1 ring-inset ring-[#F5A623]/40",
    "Verification Failed": "bg-[#EF5350]/15 text-[#FF8A88] ring-1 ring-inset ring-[#EF5350]/40",
  };
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${styles[state]}`}>
      {state}
    </span>
  );
}

export function CategoryBadge({ category }: { category: IssueCategory | string }) {
  const label = category
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  return (
    <span className="inline-flex items-center rounded-md bg-[#162B45]/90 px-2.5 py-0.5 text-[11px] font-medium text-[#C7D4E2] ring-1 ring-inset ring-white/[0.1]">
      {label}
    </span>
  );
}
