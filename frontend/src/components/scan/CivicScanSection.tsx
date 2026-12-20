import { useEffect, useRef, useState } from "react";
import { AmbientGlow, SectionHeading } from "../ui";
import { CityVideoScene } from "./CityVideoScene";
import { DetectionOverlay } from "./DetectionOverlay";
import { GeminiAnalysisPanel } from "./GeminiAnalysisPanel";
import { CivicIntelligenceMap } from "./CivicIntelligenceMap";
import { RealCityMapScene } from "./RealCityMapScene";
import { ScrollProgressIndicator } from "./ScrollProgressIndicator";

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return reduced;
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    setIsDesktop(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return isDesktop;
}

function stageOpacity(
  progress: number,
  fadeInStart: number,
  peakStart: number,
  peakEnd: number,
  fadeOutEnd: number
): number {
  if (progress <= fadeInStart || progress >= fadeOutEnd) return 0;
  if (progress < peakStart) return (progress - fadeInStart) / (peakStart - fadeInStart);
  if (progress > peakEnd) return (fadeOutEnd - progress) / (fadeOutEnd - peakEnd);
  return 1;
}

export function CivicScanSection() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const reducedMotion = usePrefersReducedMotion();
  const isDesktop = useIsDesktop();
  const usePinned = isDesktop && !reducedMotion;

  useEffect(() => {
    if (!usePinned) return;

    let rafId = 0;
    const updateProgress = () => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const totalScrollable = rect.height - window.innerHeight;
      if (totalScrollable <= 0) {
        setProgress(0);
        return;
      }
      const next = Math.max(0, Math.min(1, -rect.top / totalScrollable));
      setProgress(next);
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [usePinned]);

  const handleJumpToScene = (targetProgress: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const absoluteTop = rect.top + window.scrollY;
    const totalScrollable = Math.max(0, el.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: absoluteTop + totalScrollable * targetProgress,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  // Smooth crossfade envelopes for all 5 scenes:
  //   01 Sunset Scan      : 0.00 – 0.16
  //   02 Defect Detection : 0.16 – 0.44
  //   03 Gemini AI        : 0.44 – 0.62
  //   04 City Map (18pts) : 0.62 – 0.80
  //   05 Real Google Map  : 0.80 – 1.00
  const op1 = progress < 0.13 ? 1 : stageOpacity(progress, -0.05, 0, 0.13, 0.19);
  const op2 = stageOpacity(progress, 0.14, 0.18, 0.42, 0.47);
  const op3 = stageOpacity(progress, 0.42, 0.46, 0.59, 0.65);
  const op4 = stageOpacity(progress, 0.60, 0.64, 0.77, 0.83);
  const op5 = progress > 0.84 ? 1 : stageOpacity(progress, 0.78, 0.84, 1.05, 1.1);

  return (
    <section
      id="ai-city-scan"
      className="relative overflow-x-clip border-t border-white/[0.06] bg-[#07111F] py-20 sm:py-24"
    >
      <AmbientGlow variant="split" />

      {/* Section Intro */}
      <div className="relative z-10 mx-auto mb-12 max-w-7xl px-5 sm:px-6 lg:px-8">
        <SectionHeading
          pill
          eyebrow="Gemini Multimodal Vision Engine"
          title="Your City."
          highlight="Understood by AI."
          description="From visible infrastructure defects to actionable civic intelligence. Watch how CivicSight transforms everyday city observations into structured insights."
        />
      </div>

      {/* Desktop Pinned 5-Scene Scroll Experience */}
      {usePinned ? (
        <div ref={trackRef} className="relative h-[460vh]">
          <div className="sticky top-0 flex h-screen flex-col justify-center px-5 pb-6 pt-20 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-h-[820px] w-full max-w-7xl flex-1 flex-col gap-3.5">
              {/* Stage Viewport */}
              <div className="relative min-h-[440px] flex-1">
                <div
                  className="absolute inset-0 transition-opacity duration-300"
                  style={{ opacity: op1, pointerEvents: op1 > 0.4 ? "auto" : "none" }}
                >
                  <CityVideoScene progress={progress} reducedMotion={reducedMotion} />
                </div>

                <div
                  className="absolute inset-0 transition-opacity duration-300"
                  style={{ opacity: op2, pointerEvents: op2 > 0.4 ? "auto" : "none" }}
                >
                  <DetectionOverlay progress={progress} reducedMotion={reducedMotion} />
                </div>

                <div
                  className="absolute inset-0 transition-opacity duration-300"
                  style={{ opacity: op3, pointerEvents: op3 > 0.4 ? "auto" : "none" }}
                >
                  <GeminiAnalysisPanel progress={progress} />
                </div>

                <div
                  className="absolute inset-0 transition-opacity duration-300"
                  style={{ opacity: op4, pointerEvents: op4 > 0.4 ? "auto" : "none" }}
                >
                  <CivicIntelligenceMap progress={progress} reducedMotion={reducedMotion} />
                </div>

                <div
                  className="absolute inset-0 transition-opacity duration-300"
                  style={{ opacity: op5, pointerEvents: op5 > 0.4 ? "auto" : "none" }}
                >
                  <RealCityMapScene />
                </div>
              </div>

              {/* Scroll Progress & Quick Jump HUD */}
              <ScrollProgressIndicator
                progress={progress}
                onJumpToScene={handleJumpToScene}
              />
            </div>
          </div>
        </div>
      ) : (
        /* Mobile & Reduced-Motion Clean Stacked Sequence */
        <div className="relative z-10 mx-auto max-w-5xl space-y-10 px-5 sm:px-6">
          <div className="space-y-3">
            <div className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#14D8C5]">
              01 · Sunset City Scanning
            </div>
            <div className="aspect-video w-full">
              <CityVideoScene progress={0.12} reducedMotion={reducedMotion} />
            </div>
          </div>

          <div className="space-y-3">
            <div className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#14D8C5]">
              02 · Progressive Defect Detection
            </div>
            <div className="aspect-video w-full">
              <DetectionOverlay progress={0.44} revealAll reducedMotion={reducedMotion} />
            </div>
          </div>

          <div className="space-y-3">
            <div className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#14D8C5]">
              03 · Gemini AI Analysis (Demonstration)
            </div>
            <GeminiAnalysisPanel progress={0.62} revealAll />
          </div>

          <div className="space-y-3">
            <div className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#14D8C5]">
              04 · Dynamic City Map (Illustrative Data)
            </div>
            <CivicIntelligenceMap progress={0.8} revealAll reducedMotion={reducedMotion} />
          </div>

          <div className="space-y-3">
            <div className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#14D8C5]">
              05 · Real-World Geographic Map (Simulated Demo)
            </div>
            <RealCityMapScene />
          </div>
        </div>
      )}
    </section>
  );
}
