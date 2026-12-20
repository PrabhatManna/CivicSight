import { CheckCircle2, Loader2 } from "lucide-react";
import { DEFECT_SEVERITY_HEX, SCAN_DEFECTS } from "./types";

const PROCESSING_STAGES = [
  { num: "01", label: "Visual Evidence Received", threshold: 0.45 },
  { num: "02", label: "Civic Issue Classification", threshold: 0.485 },
  { num: "03", label: "Severity Assessment", threshold: 0.52 },
  { num: "04", label: "Structured Report Generated", threshold: 0.555 },
];

function GeminiSparkIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2.5C12.7 7.6 16.4 11.3 21.5 12C16.4 12.7 12.7 16.4 12 21.5C11.3 16.4 7.6 12.7 2.5 12C7.6 11.3 11.3 7.6 12 2.5Z"
        fill="url(#gemini-spark-grad)"
      />
      <defs>
        <linearGradient id="gemini-spark-grad" x1="2.5" y1="2.5" x2="21.5" y2="21.5">
          <stop stopColor="#14D8C5" />
          <stop offset="1" stopColor="#39A9FF" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function GeminiAnalysisPanel({
  progress,
  revealAll = false,
}: {
  progress: number;
  revealAll?: boolean;
}) {
  const revealedDefects = revealAll
    ? SCAN_DEFECTS
    : SCAN_DEFECTS.filter((d) => progress >= d.analysisRevealAt);
  const previewDefect =
    revealedDefects[revealedDefects.length - 1] ?? SCAN_DEFECTS[0];

  const jsonPreview = JSON.stringify(
    {
      category: previewDefect.shortLabel,
      severity: previewDefect.severity,
      confidence: previewDefect.confidence,
      visibleEvidence: previewDefect.evidence,
      recommendedAction: previewDefect.action,
    },
    null,
    2
  );

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl border border-white/[0.1]">
      {/* Dimmed annotated street backdrop */}
      <img
        src="/images/city-defects-scene.png"
        alt="Indian urban roadway undergoing demonstration AI analysis"
        className="absolute inset-0 h-full w-full scale-[1.03] object-cover object-center opacity-36 blur-[2.5px]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-br from-[#07111F]/90 via-[#0B192B]/86 to-[#07111F]/94"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(50% 45% at 24% 28%, rgba(20,216,197,0.16), transparent 70%), radial-gradient(45% 45% at 78% 72%, rgba(57,169,255,0.13), transparent 70%)",
        }}
      />

      <div className="relative z-10 flex h-full flex-col justify-center gap-4 overflow-y-auto p-5 sm:p-7">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#14D8C5]/35 bg-[#101F33]/90 shadow-[0_0_20px_-6px_rgba(20,216,197,0.55)]">
              <GeminiSparkIcon className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-base font-bold leading-tight text-[#F5F7FA] sm:text-lg">
                Gemini AI Analysis
              </h3>
              <p className="text-[11px] text-[#9BAEC2]">
                Structured issue reports mapped to each detected defect
              </p>
            </div>
          </div>

          <span className="rounded-full border border-[#F5A623]/35 bg-[#F5A623]/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.11em] text-[#FCD48B]">
            Demonstration Results · Live on /report
          </span>
        </div>

        {/* Split layout: pipeline stages + 5 sequential structured defect cards */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
          {/* Left: Processing pipeline */}
          <div className="rounded-xl border border-white/[0.1] bg-[#101F33]/78 p-4 backdrop-blur-xl sm:p-5 lg:col-span-4">
            <div className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#14D8C5]">
              Processing Pipeline
            </div>
            <div className="space-y-2.5">
              {PROCESSING_STAGES.map((stage) => {
                const done = revealAll || progress >= stage.threshold + 0.025;
                const active = !done && progress >= stage.threshold - 0.02;
                return (
                  <div
                    key={stage.num}
                    className={`flex items-center justify-between gap-2.5 rounded-lg border px-3 py-2.5 transition-all duration-300 ${
                      done
                        ? "border-[#14D8C5]/35 bg-[#14D8C5]/10"
                        : active
                          ? "animate-data-shimmer border-[#39A9FF]/40"
                          : "border-white/[0.06] bg-[#07111F]/65 opacity-55"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-bold text-[#14D8C5]">
                        {stage.num}
                      </span>
                      <span className="text-xs font-medium text-[#F5F7FA]">
                        {stage.label}
                      </span>
                    </div>
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#14D8C5]" />
                    ) : active ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#39A9FF]" />
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-white/15" />
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mt-4 rounded-lg border border-white/[0.08] bg-[#050C17]/92 p-3">
              <div className="mb-1.5 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.12em]">
                <span className="text-[#39A9FF]">Structured JSON</span>
                <span className="text-[#FCD48B]">Illustrative</span>
              </div>
              <pre className="overflow-x-auto font-mono text-[10px] leading-relaxed text-[#C7D4E2]">
                <code>{jsonPreview}</code>
              </pre>
            </div>
            <p className="mt-3 text-[10px] leading-relaxed text-[#7B92AA]">
              Illustrative demonstration output. Live Gemini inference runs securely on the backend in <span className="font-mono text-[#9BAEC2]">/report</span>.
            </p>
          </div>

          {/* Right: 5 sequential structured defect analysis cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-8">
            {SCAN_DEFECTS.map((defect, idx) => {
              const visible = revealAll || progress >= defect.analysisRevealAt;
              const color = DEFECT_SEVERITY_HEX[defect.severity];
              return (
                <div
                  key={defect.id}
                  className={`rounded-xl border border-white/[0.1] bg-[#0B192B]/84 p-3.5 backdrop-blur-xl transition-all duration-500 ${
                    idx === SCAN_DEFECTS.length - 1 ? "sm:col-span-2" : ""
                  } ${
                    visible
                      ? "translate-y-0 opacity-100"
                      : "translate-y-3 opacity-15"
                  }`}
                  style={{
                    borderTopColor: visible ? color : undefined,
                    borderTopWidth: visible ? "2px" : undefined,
                  }}
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold text-[#F5F7FA]">
                      {defect.shortLabel}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 font-mono text-[9px] font-bold text-[#07111F]"
                      style={{ backgroundColor: color }}
                    >
                      {defect.severity.toUpperCase()}
                    </span>
                  </div>

                  <div className="space-y-1 text-[11px] leading-snug">
                    <div>
                      <span className="text-[#6E849C]">Evidence: </span>
                      <span className="text-[#DCE6F2]">{defect.evidence}</span>
                    </div>
                    <div>
                      <span className="text-[#6E849C]">Action: </span>
                      <span className="text-[#14D8C5]">{defect.action}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
