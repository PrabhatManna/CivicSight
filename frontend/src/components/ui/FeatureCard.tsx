export type FeatureVisualType =
  | "vision"
  | "voice"
  | "severity"
  | "complaint"
  | "gps"
  | "duplicate"
  | "analytics"
  | "monitoring";

function FeatureVisual({ type }: { type: FeatureVisualType }) {
  switch (type) {
    case "vision":
      return (
        <div className="relative flex h-24 w-full items-center justify-center overflow-hidden rounded-lg border border-white/[0.06] bg-[#07111F]/80">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(20,216,197,0.14),transparent_70%)]" />
          <svg viewBox="0 0 180 72" className="h-16 w-40" aria-hidden="true">
            <path d="M18 58 L62 18 L118 18 L162 58" stroke="#1E3552" strokeWidth="1.2" fill="none" />
            <line x1="90" y1="18" x2="90" y2="58" stroke="#1E3552" strokeWidth="1.2" strokeDasharray="4 4" />
            <rect x="64" y="28" width="52" height="24" rx="3" stroke="#14D8C5" strokeWidth="1.5" fill="rgba(20,216,197,0.08)" />
            <path d="M64 35 V28 H71 M109 28 H116 V35 M116 45 V52 H109 M71 52 H64 V45" stroke="#14D8C5" strokeWidth="2" fill="none" />
            <circle cx="90" cy="40" r="3.5" fill="#39A9FF" />
          </svg>
        </div>
      );
    case "voice":
      return (
        <div className="relative flex h-24 w-full items-center justify-center gap-1.5 overflow-hidden rounded-lg border border-white/[0.06] bg-[#07111F]/80 px-6">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(57,169,255,0.12),transparent_70%)]" />
          {[16, 30, 44, 24, 54, 38, 60, 32, 48, 22, 36, 18].map((h, idx) => (
            <span
              key={idx}
              className="relative w-1.5 rounded-full bg-gradient-to-t from-[#39A9FF] to-[#14D8C5] opacity-85 transition-transform duration-300 group-hover:scale-y-110"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      );
    case "severity":
      return (
        <div className="relative flex h-24 w-full flex-col justify-center gap-2 overflow-hidden rounded-lg border border-white/[0.06] bg-[#07111F]/80 px-5">
          {[
            { label: "HIGH", w: "86%", color: "bg-[#EF5350]", text: "text-[#FF8A88]" },
            { label: "MED", w: "58%", color: "bg-[#F5A623]", text: "text-[#FBC566]" },
            { label: "LOW", w: "34%", color: "bg-[#14B8A6]", text: "text-[#5CE1D3]" },
          ].map((row) => (
            <div key={row.label} className="flex items-center gap-2.5">
              <span className={`w-8 font-mono text-[9px] font-semibold ${row.text}`}>{row.label}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#162B45]">
                <div className={`h-full rounded-full ${row.color}`} style={{ width: row.w }} />
              </div>
            </div>
          ))}
        </div>
      );
    case "complaint":
      return (
        <div className="relative flex h-24 w-full items-center justify-center overflow-hidden rounded-lg border border-white/[0.06] bg-[#07111F]/80 px-5">
          <div className="w-full max-w-[185px] rounded-md border border-white/[0.1] bg-[#0B192B] p-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9px] font-semibold text-[#14D8C5]">CS-2026-EBA65C</span>
              <span className="h-1.5 w-1.5 rounded-full bg-[#14D8C5]" />
            </div>
            <div className="mt-2 h-1.5 w-4/5 rounded bg-white/15" />
            <div className="mt-1.5 h-1.5 w-3/5 rounded bg-white/10" />
            <div className="mt-2 flex gap-1">
              <span className="h-2 w-8 rounded-sm bg-[#39A9FF]/30" />
              <span className="h-2 w-10 rounded-sm bg-[#14D8C5]/25" />
            </div>
          </div>
        </div>
      );
    case "gps":
      return (
        <div className="relative flex h-24 w-full items-center justify-center overflow-hidden rounded-lg border border-white/[0.06] bg-[#07111F]/80">
          <svg viewBox="0 0 180 72" className="h-full w-full" aria-hidden="true">
            <path d="M0 20 H180 M0 42 H180 M0 60 H180 M35 0 V72 M90 0 V72 M140 0 V72" stroke="#14273E" strokeWidth="1" />
            <circle cx="90" cy="36" r="24" stroke="#14D8C5" strokeOpacity="0.28" strokeWidth="1" fill="none" />
            <circle cx="90" cy="36" r="13" stroke="#39A9FF" strokeOpacity="0.45" strokeWidth="1.2" fill="rgba(57,169,255,0.08)" />
            <circle cx="90" cy="36" r="4.5" fill="#14D8C5" />
            <circle cx="48" cy="24" r="2.5" fill="#EF5350" />
            <circle cx="132" cy="48" r="2.5" fill="#F5A623" />
          </svg>
        </div>
      );
    case "duplicate":
      return (
        <div className="relative flex h-24 w-full items-center justify-center overflow-hidden rounded-lg border border-white/[0.06] bg-[#07111F]/80">
          <svg viewBox="0 0 180 72" className="h-18 w-44" aria-hidden="true">
            <circle cx="78" cy="36" r="22" stroke="#14D8C5" strokeOpacity="0.55" strokeDasharray="3 3" strokeWidth="1.3" fill="rgba(20,216,197,0.07)" />
            <circle cx="102" cy="36" r="22" stroke="#F5A623" strokeOpacity="0.65" strokeWidth="1.3" fill="rgba(245,166,35,0.08)" />
            <circle cx="78" cy="36" r="3.5" fill="#14D8C5" />
            <circle cx="102" cy="36" r="3.5" fill="#F5A623" />
            <line x1="78" y1="36" x2="102" y2="36" stroke="#F5F7FA" strokeOpacity="0.6" strokeWidth="1" />
          </svg>
          <span className="absolute bottom-1.5 right-2.5 font-mono text-[9px] text-[#FBC566]">75m radius</span>
        </div>
      );
    case "analytics":
      return (
        <div className="relative flex h-24 w-full items-end justify-center gap-2 overflow-hidden rounded-lg border border-white/[0.06] bg-[#07111F]/80 px-7 pb-3 pt-5">
          {[32, 54, 42, 74, 62, 86, 68].map((h, i) => (
            <span
              key={i}
              className="w-3 rounded-t-sm bg-gradient-to-t from-[#162B45] via-[#39A9FF]/75 to-[#14D8C5] transition-all duration-300 group-hover:brightness-125"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      );
    case "monitoring":
      return (
        <div className="relative flex h-24 w-full flex-col justify-center gap-2.5 overflow-hidden rounded-lg border border-white/[0.06] bg-[#07111F]/80 px-5">
          <div className="flex items-center justify-between">
            <span className="h-2.5 w-2.5 rounded-full bg-[#9BAEC2]" />
            <span className="mx-1.5 h-px flex-1 bg-gradient-to-r from-[#9BAEC2]/40 to-[#39A9FF]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#39A9FF] shadow-[0_0_8px_#39A9FF]" />
            <span className="mx-1.5 h-px flex-1 bg-gradient-to-r from-[#39A9FF] to-[#14D8C5]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#14D8C5] shadow-[0_0_8px_#14D8C5]" />
          </div>
          <div className="flex items-center justify-between font-mono text-[9px] text-[#9BAEC2]">
            <span>OPEN</span>
            <span className="text-[#7DC7FF]">ACTIVE</span>
            <span className="text-[#5EEAD4]">RESOLVED</span>
          </div>
        </div>
      );
  }
}

export function FeatureCard({
  title,
  description,
  visualType,
  tag,
}: {
  title: string;
  description: string;
  visualType: FeatureVisualType;
  tag: string;
}) {
  return (
    <article className="group glass-panel-edge relative flex flex-col overflow-hidden rounded-xl border border-white/[0.09] bg-[#101F33]/72 p-5 backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:border-[#14D8C5]/40 hover:bg-[#142740]/80 hover:shadow-[0_20px_48px_-20px_rgba(20,216,197,0.22)]">
      <FeatureVisual type={visualType} />
      <div className="mt-4 flex flex-1 flex-col">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#14D8C5]">
          {tag}
        </span>
        <h3 className="font-display mt-1.5 text-base font-bold text-[#F5F7FA]">
          {title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[#9BAEC2]">
          {description}
        </p>
      </div>
    </article>
  );
}
