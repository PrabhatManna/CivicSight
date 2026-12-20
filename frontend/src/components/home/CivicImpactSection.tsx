import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Eye,
  FileCheck2,
  Gauge,
  MapPin,
  MapPinned,
  Radar,
} from "lucide-react";
import { AmbientGlow, SectionHeading } from "../ui";
import { useCountUp } from "../../hooks/useCountUp";
import type { DashboardStatsResponse, HealthResponse } from "../../types/issue";

const BENEFITS = [
  {
    title: "Better visibility of civic problems",
    desc: "Replace fragmented phone calls and unindexed messages with a unified geospatial view of city infrastructure.",
    icon: Eye,
  },
  {
    title: "Structured and evidence-backed complaints",
    desc: "Every report pairs citizen-captured imagery with validated AI classifications and concrete visual cues.",
    icon: FileCheck2,
  },
  {
    title: "Improved issue prioritization",
    desc: "Transparent severity reasoning helps teams triage critical hazards ahead of routine maintenance.",
    icon: Gauge,
  },
  {
    title: "Location-based infrastructure insights",
    desc: "Area-wise distributions reveal recurring corridors and localized clusters requiring targeted action.",
    icon: MapPinned,
  },
];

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

const formatNum = (n: number | null) =>
  n === null ? "—" : new Intl.NumberFormat("en-US").format(n);

export function CivicImpactSection({
  stats,
  health,
  loading,
  error,
}: {
  stats: DashboardStatsResponse | null;
  health: HealthResponse | null;
  loading: boolean;
  error: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          observer.disconnect(); // trigger count-up cleanly once
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const isConnected = !loading && !error && Boolean(health && stats);

  // Separate actual API target values from animated displayed values
  const actualIssues = stats ? stats.totalIssues : null;
  const actualHigh = stats ? stats.severityCounts.High : null;
  const actualAreas = stats ? stats.areaDistribution.length : null;

  const displayedIssues = useCountUp(actualIssues, inView, {
    durationMs: 1400,
    reducedMotion,
  });
  const displayedHigh = useCountUp(actualHigh, inView, {
    durationMs: 1400,
    reducedMotion,
  });
  const displayedAreas = useCountUp(actualAreas, inView, {
    durationMs: 1500,
    reducedMotion,
  });

  const nonZeroCategories = useMemo(() => {
    if (!stats) return [];
    return stats.categoryBreakdown.filter((c) => c.count > 0).slice(0, 4);
  }, [stats]);

  const severityPercents = useMemo(() => {
    if (!stats || stats.totalIssues === 0) {
      return { high: 0, medium: 0, low: 0 };
    }
    const total = stats.totalIssues;
    return {
      high: (stats.severityCounts.High / total) * 100,
      medium: (stats.severityCounts.Medium / total) * 100,
      low: (stats.severityCounts.Low / total) * 100,
    };
  }, [stats]);

  return (
    <section
      id="about"
      className="relative overflow-hidden border-t border-white/[0.06] py-24 sm:py-28"
    >
      {/* Subtle blurred city infrastructure photograph + dark navy overlay */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <img
          src="/images/bg-infrastructure.png"
          alt=""
          className="h-full w-full scale-[1.03] object-cover object-center opacity-55 blur-[3px]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#07111F]/88 via-[#07111F]/82 to-[#050C17]/96" />
        <AmbientGlow variant="center" />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
          {/* LEFT: Heading + 4 Enhanced Benefit Cards */}
          <div className="space-y-6 lg:col-span-6">
            <SectionHeading
              align="left"
              pill
              eyebrow="Civic Impact"
              title="Building More Responsive"
              highlight="Cities, Together."
              description="CivicSight bridges citizen reporting and municipal triage without guesswork. Below are live figures read directly from the connected backend database."
            />

            <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
              {BENEFITS.map((b) => {
                const Icon = b.icon;
                return (
                  <article
                    key={b.title}
                    className="group glass-panel-edge relative overflow-hidden rounded-xl border border-white/[0.09] bg-[#101F33]/74 p-5 backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-[#14D8C5]/40 hover:bg-[#142740]/82 hover:shadow-[0_18px_40px_-20px_rgba(20,216,197,0.25)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#14D8C5]/25 bg-[#14D8C5]/10 text-[#14D8C5] transition-transform duration-300 group-hover:scale-105">
                        <Icon className="h-5 w-5" />
                      </div>
                      <CheckCircle2 className="h-4 w-4 text-[#14D8C5]/60 transition-all duration-300 group-hover:scale-110 group-hover:text-[#14D8C5]" />
                    </div>
                    <h3 className="font-display mt-4 text-sm font-bold text-[#F5F7FA]">
                      {b.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#9BAEC2]">
                      {b.desc}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Live Platform Telemetry Command Panel */}
          <div ref={panelRef} className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-xl border border-white/[0.11] bg-[#0B192B]/84 p-6 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:p-8">
              {/* Animated glowing top border */}
              <div
                aria-hidden="true"
                className="animate-telemetry-border pointer-events-none absolute inset-x-0 top-0 h-[2px]"
              />

              {/* Soft ambient blue glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-[#39A9FF]/12 blur-3xl"
              />

              {/* Panel Header */}
              <div className="relative mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#14D8C5]">
                  <Radar className="h-4 w-4" />
                  <span>Live Platform Telemetry</span>
                </div>

                {/* Honest Connectivity Indicator */}
                {isConnected ? (
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#14D8C5]/35 bg-[#14D8C5]/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#5EEAD4]">
                    <span className="relative flex h-2 w-2">
                      {!reducedMotion && (
                        <span className="animate-cv-dot-pulse absolute inline-flex h-full w-full rounded-full bg-[#14D8C5]" />
                      )}
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-[#14D8C5]" />
                    </span>
                    <span>LIVE</span>
                    <span className="text-white/25">·</span>
                    <span className="text-[#C7D4E2]">{health?.storageMode}</span>
                  </div>
                ) : loading ? (
                  <span className="rounded-full border border-white/10 bg-[#07111F] px-2.5 py-1 font-mono text-[10px] text-[#9BAEC2]">
                    CONNECTING...
                  </span>
                ) : (
                  <span className="rounded-full border border-[#EF5350]/40 bg-[#EF5350]/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#FF8A88]">
                    UNAVAILABLE
                  </span>
                )}
              </div>

              {/* Offline / Error Clear Message */}
              {!loading && error && (
                <div className="mb-5 rounded-lg border border-[#EF5350]/35 bg-[#EF5350]/10 px-3.5 py-2.5 text-xs text-[#FFD7D6]">
                  Backend telemetry is currently unreachable. Real figures will populate automatically once the API reconnects.
                </div>
              )}

              {/* 4 KPI Cards (2x2 on sm+, stacked on narrow mobile) */}
              <div className="relative grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* KPI 1: Issues Recorded */}
                <div className="rounded-xl border border-[#14D8C5]/22 bg-[#07111F]/84 p-5 shadow-[0_0_28px_-16px_rgba(20,216,197,0.45)] transition-colors hover:border-[#14D8C5]/45">
                  <div className="flex items-center justify-between text-xs font-medium text-[#9BAEC2]">
                    <span>Issues Recorded</span>
                    <Activity className="h-4 w-4 text-[#14D8C5]" />
                  </div>
                  <div className="font-display mt-2 text-3xl font-bold tabular-nums text-[#F5F7FA]">
                    {error ? "—" : formatNum(displayedIssues)}
                  </div>
                  <div className="mt-1 text-[11px] text-[#6E849C]">
                    Verified civic reports
                  </div>
                </div>

                {/* KPI 2: High Severity */}
                <div className="rounded-xl border border-[#EF5350]/25 bg-[#07111F]/84 p-5 transition-colors hover:border-[#EF5350]/45">
                  <div className="flex items-center justify-between text-xs font-medium text-[#FF8A88]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="relative flex h-2 w-2">
                        {!reducedMotion && isConnected && (actualHigh ?? 0) > 0 && (
                          <span className="animate-cv-dot-pulse absolute inline-flex h-full w-full rounded-full bg-[#EF5350]" />
                        )}
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-[#EF5350]" />
                      </span>
                      High Severity
                    </span>
                    <AlertTriangle className="h-4 w-4 text-[#EF5350]" />
                  </div>
                  <div className="font-display mt-2 text-3xl font-bold tabular-nums text-[#EF5350]">
                    {error ? "—" : formatNum(displayedHigh)}
                  </div>
                  <div className="mt-1 text-[11px] text-[#6E849C]">
                    Active safety hazards
                  </div>
                </div>

                {/* KPI 3: Areas Mapped */}
                <div className="rounded-xl border border-[#39A9FF]/22 bg-[#07111F]/84 p-5 transition-colors hover:border-[#39A9FF]/45">
                  <div className="flex items-center justify-between text-xs font-medium text-[#9BAEC2]">
                    <span>Areas Mapped</span>
                    <span className="relative flex h-5 w-5 items-center justify-center">
                      {!reducedMotion && isConnected && (
                        <span className="animate-cv-dot-pulse absolute inline-flex h-3 w-3 rounded-full bg-[#39A9FF]/50" />
                      )}
                      <MapPin className="relative h-4 w-4 text-[#39A9FF]" />
                    </span>
                  </div>
                  <div className="font-display mt-2 text-3xl font-bold tabular-nums text-[#39A9FF]">
                    {error ? "—" : formatNum(displayedAreas)}
                  </div>
                  <div className="mt-1 text-[11px] text-[#6E849C]">
                    Unique GPS zones
                  </div>
                </div>

                {/* KPI 4: AI Engine (honest active model & status) */}
                <div className="rounded-xl border border-[#14D8C5]/25 bg-[#07111F]/84 p-5 transition-colors hover:border-[#14D8C5]/45">
                  <div className="flex items-center justify-between text-xs font-medium text-[#14D8C5]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="relative flex h-2 w-2">
                        {!reducedMotion &&
                          isConnected &&
                          health?.aiEngine?.connectionStatus === "verified_online" && (
                            <span className="animate-cv-dot-pulse absolute inline-flex h-full w-full rounded-full bg-[#14D8C5]" />
                          )}
                        <span
                          className={`relative inline-flex h-2 w-2 rounded-full ${
                            !health || error || !health.geminiConfigured
                              ? "bg-[#EF5350]"
                              : health.aiEngine?.connectionStatus === "verified_online"
                                ? "bg-[#14D8C5]"
                                : health.aiEngine?.connectionStatus === "degraded_fallback"
                                  ? "bg-[#F5A623]"
                                  : "bg-[#39A9FF]"
                          }`}
                        />
                      </span>
                      AI Engine
                    </span>
                    <Cpu className="h-4 w-4 text-[#14D8C5]" />
                  </div>
                  <div className="font-mono mt-2.5 truncate text-sm font-semibold text-[#F5F7FA]">
                    {error || !health
                      ? "Unavailable"
                      : health.geminiConfigured
                        ? health.aiEngine?.activeModel || health.geminiModel
                        : "Key Required"}
                  </div>
                  <div className="mt-1 text-[11px] text-[#6E849C]">
                    {error || !health
                      ? "Awaiting backend link"
                      : !health.geminiConfigured
                        ? "Set GEMINI_API_KEY"
                        : health.aiEngine?.connectionStatus === "verified_online"
                          ? "Verified online"
                          : health.aiEngine?.connectionStatus === "degraded_fallback"
                            ? "Active via fallback"
                            : "Configured · ready"}
                  </div>
                </div>
              </div>

              {/* Compact Real Severity & Category Distribution */}
              <div className="relative mt-5 rounded-xl border border-white/[0.08] bg-[#07111F]/76 p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9BAEC2]">
                    Live Distribution
                  </span>
                  {/* Subtle signal sparkline only when connected */}
                  {isConnected && (
                    <svg
                      viewBox="0 0 80 18"
                      className="h-4 w-20 text-[#14D8C5]"
                      fill="none"
                      aria-hidden="true"
                    >
                      <polyline
                        points="0,12 12,10 22,14 34,5 46,11 58,7 70,9 80,4"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </div>

                {!stats || stats.totalIssues === 0 ? (
                  <p className="text-xs text-[#6E849C]">
                    {error
                      ? "Distribution unavailable while disconnected."
                      : loading
                        ? "Loading distribution from backend..."
                        : "No civic reports recorded yet. Submit a report to populate live analytics."}
                  </p>
                ) : (
                  <div className="space-y-3.5">
                    {/* Severity Stacked Bar */}
                    <div>
                      <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#162B45]">
                        <div
                          className="h-full bg-[#EF5350] transition-all duration-1000 ease-out"
                          style={{ width: `${inView ? severityPercents.high : 0}%` }}
                        />
                        <div
                          className="h-full bg-[#F5A623] transition-all duration-1000 ease-out"
                          style={{ width: `${inView ? severityPercents.medium : 0}%` }}
                        />
                        <div
                          className="h-full bg-[#14B8A6] transition-all duration-1000 ease-out"
                          style={{ width: `${inView ? severityPercents.low : 0}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] text-[#9BAEC2]">
                        <span className="inline-flex items-center gap-1">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#EF5350]" />
                          High {stats.severityCounts.High}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#F5A623]" />
                          Med {stats.severityCounts.Medium}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#14B8A6]" />
                          Low {stats.severityCounts.Low}
                        </span>
                      </div>
                    </div>

                    {/* Real Category Breakdown Bars */}
                    {nonZeroCategories.length > 0 && (
                      <div className="space-y-2 border-t border-white/[0.06] pt-3">
                        {nonZeroCategories.map((cat) => (
                          <div key={cat.category} className="space-y-1">
                            <div className="flex justify-between text-[11px]">
                              <span className="capitalize text-[#C7D4E2]">
                                {cat.category}
                              </span>
                              <span className="font-mono text-[#9BAEC2]">
                                {cat.count} ({cat.percentage}%)
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#162B45]">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#14D8C5] to-[#39A9FF] transition-all duration-1000 ease-out"
                                style={{ width: `${inView ? cat.percentage : 0}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Enhanced CTA Buttons */}
              <div className="relative mt-6 flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/report"
                  className="group inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#14D8C5] px-5 py-3 text-sm font-semibold text-[#07111F] transition-all hover:bg-[#3CE4D4] hover:shadow-[0_0_26px_-6px_rgba(20,216,197,0.75)]"
                >
                  Report an Issue
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/dashboard"
                  className="group inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#101F33]/85 px-5 py-3 text-sm font-semibold text-[#F5F7FA] transition-all hover:border-[#14D8C5]/50 hover:bg-[#162B45]"
                >
                  Authority Dashboard
                  <ArrowRight className="h-4 w-4 text-[#14D8C5] transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
