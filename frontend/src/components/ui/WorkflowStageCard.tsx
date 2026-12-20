import { CheckCircle2, type LucideIcon } from "lucide-react";
import { GlassPanel } from "./GlassPanel";

export function WorkflowStageCard({
  num,
  title,
  subtitle,
  description,
  technologies,
  highlights,
  icon: Icon,
  accent = "teal",
}: {
  num: string;
  title: string;
  subtitle: string;
  description: string;
  technologies: string[];
  highlights: string[];
  icon: LucideIcon;
  accent?: "teal" | "blue";
}) {
  const accentColor = accent === "blue" ? "text-[#39A9FF]" : "text-[#14D8C5]";
  const badgeBorder =
    accent === "blue"
      ? "border-[#39A9FF]/35 bg-[#39A9FF]/12 text-[#7DC7FF]"
      : "border-[#14D8C5]/35 bg-[#14D8C5]/12 text-[#5EEAD4]";

  return (
    <div className="relative flex gap-5 lg:gap-7">
      {/* Left numbered node on connector rail (md+) */}
      <div className="hidden md:flex md:flex-col md:items-center">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${badgeBorder} font-mono text-sm font-bold shadow-[0_0_24px_-6px_rgba(20,216,197,0.45)] backdrop-blur-md`}
        >
          {num}
        </div>
      </div>

      <GlassPanel
        accentLine={accent}
        hover
        className="flex-1 p-6 sm:p-8"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-semibold md:hidden ${badgeBorder}`}
              >
                STAGE {num}
              </span>
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#9BAEC2]">
                {subtitle}
              </span>
            </div>

            <div className="flex items-start gap-3.5">
              <div
                className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-[#0B192B] ${accentColor}`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#F5F7FA]">
                {title}
              </h2>
            </div>

            <p className="text-sm leading-relaxed text-[#C7D4E2] sm:text-[15px]">
              {description}
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              {technologies.map((tech) => (
                <span
                  key={tech}
                  className="rounded-md border border-white/[0.1] bg-[#07111F]/80 px-2.5 py-1 font-mono text-[11px] text-[#9BAEC2]"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-xl border border-white/[0.08] bg-[#07111F]/78 p-5">
              <div className={`mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] ${accentColor}`}>
                Stage Guarantees
              </div>
              <ul className="space-y-2.5">
                {highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-xs leading-relaxed text-[#C7D4E2]"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14D8C5]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </GlassPanel>
    </div>
  );
}
