import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BrainCircuit,
  Camera,
  Gauge,
  MapPin,
  Upload,
} from "lucide-react";
import { AmbientGlow } from "../ui";

interface StageMeta {
  num: string;
  title: string;
  desc: string;
  extra: string;
  icon: typeof Camera;
  accent: "teal" | "blue";
  visual: "capture" | "understand" | "prioritize" | "visualize";
}

const STAGES: StageMeta[] = [
  {
    num: "01",
    title: "Capture",
    desc: "Citizens submit photos, videos or voice reports with GPS or map-pinned coordinates.",
    extra: "Supports camera capture, drag-and-drop upload, Web Speech dictation & manual pin.",
    icon: Camera,
    accent: "teal",
    visual: "capture",
  },
  {
    num: "02",
    title: "Understand",
    desc: "Gemini analyzes the evidence, rejects non-civic photos and identifies the issue.",
    extra: "Validated JSON schema classifies 7 categories and extracts observable visual cues.",
    icon: BrainCircuit,
    accent: "blue",
    visual: "understand",
  },
  {
    num: "03",
    title: "Prioritize",
    desc: "AI recommends severity with reasoning and flags potential duplicate reports nearby.",
    extra: "High, Medium & Low triage plus automatic 75m Haversine proximity matching.",
    icon: Gauge,
    accent: "teal",
    visual: "prioritize",
  },
  {
    num: "04",
    title: "Visualize",
    desc: "Verified reports appear on an interactive city map and live authority dashboard.",
    extra: "Color-coded map markers, area hotspots, filters & status lifecycle tracking.",
    icon: MapPin,
    accent: "blue",
    visual: "visualize",
  },
];

function GeminiSparkMini() {
  return (
    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
      <path
        d="M10 1.5C10.6 6.2 13.8 9.4 18.5 10C13.8 10.6 10.6 13.8 10 18.5C9.4 13.8 6.2 10.6 1.5 10C6.2 9.4 9.4 6.2 10 1.5Z"
        fill="#14D8C5"
      />
    </svg>
  );
}

function StageMicroVisual({ type }: { type: StageMeta["visual"] }) {
  switch (type) {
    case "capture":
      return (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-[#07111F]/80 px-3 py-2 text-[10px] font-mono">
          <span className="inline-flex items-center gap-1.5 text-[#C7D4E2]">
            <Upload className="h-3 w-3 text-[#14D8C5] transition-transform duration-300 group-hover:-translate-y-0.5" />
            Photo · Video · Voice
          </span>
          <span className="inline-flex items-center gap-1 text-[#7DC7FF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#39A9FF] transition-transform duration-300 group-hover:scale-125" />
            GPS
          </span>
        </div>
      );
    case "understand":
      return (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-[#07111F]/80 px-3 py-2 text-[10px] font-mono">
          <span className="inline-flex items-center gap-1.5 text-[#5EEAD4]">
            <GeminiSparkMini />
            Gemini Vision
          </span>
          <span className="rounded border border-[#39A9FF]/30 bg-[#39A9FF]/10 px-1.5 py-0.5 text-[9px] text-[#7DC7FF]">
            JSON
          </span>
        </div>
      );
    case "prioritize":
      return (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-[#07111F]/80 px-3 py-2 text-[10px] font-mono">
          <div className="flex items-center gap-1">
            <span className="h-1.5 w-5 rounded-full bg-[#EF5350] transition-all duration-300 group-hover:w-6" />
            <span className="h-1.5 w-4 rounded-full bg-[#F5A623]" />
            <span className="h-1.5 w-3 rounded-full bg-[#14B8A6]" />
          </div>
          <span className="text-[#FCD48B]">75m Dedup</span>
        </div>
      );
    case "visualize":
      return (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-[#07111F]/80 px-3 py-2 text-[10px] font-mono">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#EF5350] transition-transform duration-300 group-hover:scale-125" />
            <span className="h-2 w-2 rounded-full bg-[#F5A623] transition-transform duration-300 delay-75 group-hover:scale-125" />
            <span className="h-2 w-2 rounded-full bg-[#14B8A6] transition-transform duration-300 delay-150 group-hover:scale-125" />
          </div>
          <div className="flex items-end gap-0.5 h-3">
            <span className="w-1 h-1.5 rounded-t-xs bg-[#39A9FF]/70 transition-all duration-300 group-hover:h-2.5" />
            <span className="w-1 h-2.5 rounded-t-xs bg-[#14D8C5] transition-all duration-300 group-hover:h-3" />
            <span className="w-1 h-2 rounded-t-xs bg-[#39A9FF]/80 transition-all duration-300 group-hover:h-2" />
          </div>
        </div>
      );
  }
}

export function HowItWorksTimeline() {
  const sectionRef = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          observer.disconnect(); // one-shot: never flicker when scrolling back
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative overflow-x-clip border-y border-white/[0.06] bg-[#0B192B]/78 py-24 sm:py-28"
    >
      <AmbientGlow variant="split" className="opacity-80" />

      <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        {/* Header + Upgraded CTA */}
        <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#14D8C5]/30 bg-[#07111F]/70 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#14D8C5]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#14D8C5]" />
              How It Works
            </div>
            <h2 className="font-display mt-3 text-3xl font-bold tracking-tight text-[#F5F7FA] sm:text-4xl">
              From Street Photo to{" "}
              <span className="text-gradient-teal">Citywide Action</span>
            </h2>
          </div>

          <Link
            to="/how-it-works"
            className="group inline-flex items-center gap-2 rounded-lg border border-[#14D8C5]/35 bg-[#101F33]/80 px-4 py-2.5 text-sm font-semibold text-[#14D8C5] backdrop-blur-md transition-all hover:border-[#14D8C5] hover:bg-[#14D8C5]/12 hover:shadow-[0_0_24px_-6px_rgba(20,216,197,0.6)]"
          >
            Explore full workflow
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        </div>

        {/* Connected Interactive Workflow */}
        <div className="relative mt-14">
          {/* Desktop Horizontal Animated Connector Rail */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[12%] right-[12%] top-6 hidden h-[2px] overflow-hidden rounded-full bg-white/[0.08] lg:block"
          >
            <div
              className="h-full origin-left bg-gradient-to-r from-[#14D8C5] via-[#39A9FF] to-[#14D8C5] transition-transform duration-1000 ease-out"
              style={{ transform: inView ? "scaleX(1)" : "scaleX(0)" }}
            />
            {inView && (
              <div className="animate-timeline-x absolute top-0 h-full w-28 bg-gradient-to-r from-transparent via-white/90 to-transparent" />
            )}
          </div>

          {/* Mobile Vertical Animated Connector Rail */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-10 left-5 top-10 w-[2px] overflow-hidden rounded-full bg-white/[0.08] md:hidden"
          >
            <div
              className="w-full origin-top bg-gradient-to-b from-[#14D8C5] via-[#39A9FF] to-[#14D8C5] transition-transform duration-1000 ease-out"
              style={{
                height: "100%",
                transform: inView ? "scaleY(1)" : "scaleY(0)",
              }}
            />
            {inView && (
              <div className="animate-timeline-y absolute left-0 h-20 w-full bg-gradient-to-b from-transparent via-white/90 to-transparent" />
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {STAGES.map((step, idx) => {
              const Icon = step.icon;
              const isBlue = step.accent === "blue";
              const delayMs = idx * 140;

              return (
                <div
                  key={step.num}
                  style={{
                    transitionDelay: inView ? `${delayMs}ms` : "0ms",
                  }}
                  className={`relative pl-12 transition-all duration-700 ease-out md:pl-0 ${
                    inView
                      ? "translate-y-0 opacity-100"
                      : "translate-y-6 opacity-0"
                  }`}
                >
                  {/* Numbered Timeline Node */}
                  <div className="mb-4 flex items-center justify-center lg:mb-6">
                    <div
                      className={`absolute left-0 top-1 flex h-10 w-10 items-center justify-center rounded-xl border font-mono text-xs font-bold backdrop-blur-md transition-all duration-500 md:static md:h-12 md:w-12 md:text-sm ${
                        isBlue
                          ? "border-[#39A9FF]/45 bg-[#07111F] text-[#7DC7FF] shadow-[0_0_24px_-6px_rgba(57,169,255,0.5)]"
                          : "border-[#14D8C5]/45 bg-[#07111F] text-[#14D8C5] shadow-[0_0_24px_-6px_rgba(20,216,197,0.5)]"
                      }`}
                    >
                      {step.num}
                    </div>
                  </div>

                  {/* Interactive Frosted Glass Stage Card */}
                  <article
                    className={`group relative flex h-full flex-col overflow-hidden rounded-xl border border-white/[0.1] bg-[#101F33]/82 p-6 shadow-[0_18px_45px_-22px_rgba(0,0,0,0.75)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 ${
                      isBlue
                        ? "hover:border-[#39A9FF]/50 hover:shadow-[0_22px_50px_-20px_rgba(57,169,255,0.28)]"
                        : "hover:border-[#14D8C5]/50 hover:shadow-[0_22px_50px_-20px_rgba(20,216,197,0.28)]"
                    }`}
                  >
                    {/* Top hairline gradient highlight */}
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-0 top-0 h-[1.5px] opacity-60 transition-opacity duration-300 group-hover:opacity-100 ${
                        isBlue
                          ? "bg-gradient-to-r from-transparent via-[#39A9FF] to-transparent"
                          : "bg-gradient-to-r from-transparent via-[#14D8C5] to-transparent"
                      }`}
                    />

                    {/* Soft ambient corner glow on hover */}
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100 ${
                        isBlue ? "bg-[#39A9FF]/22" : "bg-[#14D8C5]/22"
                      }`}
                    />

                    <div className="relative flex items-center justify-between">
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.1] bg-[#0B192B] transition-all duration-300 group-hover:scale-105 ${
                          isBlue
                            ? "text-[#39A9FF] group-hover:border-[#39A9FF]/45"
                            : "text-[#14D8C5] group-hover:border-[#14D8C5]/45"
                        }`}
                      >
                        <Icon className="h-6 w-6 transition-transform duration-300 group-hover:rotate-[-4deg]" />
                      </div>
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6E849C] transition-colors group-hover:text-[#C7D4E2]">
                        Stage {step.num}
                      </span>
                    </div>

                    <h3 className="font-display relative mt-5 text-xl font-bold text-[#F5F7FA]">
                      {step.title}
                    </h3>
                    <p className="relative mt-2 text-sm leading-relaxed text-[#9BAEC2]">
                      {step.desc}
                    </p>

                    {/* Expandable hover detail */}
                    <div className="relative grid grid-rows-[0fr] transition-all duration-300 group-hover:grid-rows-[1fr]">
                      <div className="overflow-hidden">
                        <p className="pt-2.5 text-xs leading-relaxed text-[#C7D4E2]">
                          {step.extra}
                        </p>
                      </div>
                    </div>

                    {/* Contextual micro-visual */}
                    <div className="relative mt-auto pt-5">
                      <StageMicroVisual type={step.visual} />
                    </div>
                  </article>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
