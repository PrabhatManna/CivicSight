import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  ChevronDown,
  MapPin,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { MarketingNavbar } from "../components/MarketingNavbar";
import { Footer } from "../components/Footer";
import { EcosystemPartnersSection } from "../components/EcosystemPartnersSection";
import { CivicScanSection } from "../components/scan/CivicScanSection";
import { HowItWorksTimeline } from "../components/home/HowItWorksTimeline";
import { CivicImpactSection } from "../components/home/CivicImpactSection";
import {
  AmbientGlow,
  FeatureCard,
  GlassPanel,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  type FeatureVisualType,
} from "../components/ui";
import { fetchDashboardStats, fetchHealth } from "../api/client";
import type { DashboardStatsResponse, HealthResponse } from "../types/issue";

const INTRO_CARDS = [
  {
    eyebrow: "Citizen Intelligence",
    title: "Capture issues effortlessly",
    description:
      "Capture civic issues using photos, videos or voice from any mobile or desktop browser.",
    image: "/images/card-citizen.png",
    alt: "Citizen capturing an urban street issue with a smartphone at dusk",
  },
  {
    eyebrow: "Gemini AI Analysis",
    title: "Understand every report",
    description:
      "Automatically understand, classify and assess infrastructure issues with structured JSON reasoning.",
    image: "/images/card-ai.png",
    alt: "AI optical perception scanning modern urban roadway infrastructure",
  },
  {
    eyebrow: "Smart City Insights",
    title: "Prioritize with clarity",
    description:
      "Visualize reported issues, identify hotspots and support better prioritization across city zones.",
    image: "/images/card-insights.png",
    alt: "Dark smart-city operations center displaying geospatial maps",
  },
];

const FEATURES: {
  title: string;
  desc: string;
  visualType: FeatureVisualType;
  tag: string;
}[] = [
  {
    title: "Multimodal AI Issue Detection",
    desc: "Inspects real photo evidence using Google Gemini to detect genuine civic defects and reject irrelevant uploads.",
    visualType: "vision",
    tag: "Computer Vision",
  },
  {
    title: "Voice-Based Civic Reporting",
    desc: "Speak naturally with browser speech recognition to attach hazard context in seconds while on the move.",
    visualType: "voice",
    tag: "Speech Input",
  },
  {
    title: "AI Severity Assessment",
    desc: "Grades High, Medium, or Low urgency based on visible safety, traffic, flooding, or sanitation risks.",
    visualType: "severity",
    tag: "Risk Triage",
  },
  {
    title: "Automatic Complaint Generation",
    desc: "Produces concise factual descriptions, supporting evidence cues, and unique complaint tracking IDs.",
    visualType: "complaint",
    tag: "Structured JSON",
  },
  {
    title: "GPS-Based Issue Mapping",
    desc: "Uses real browser geolocation or manual map selection—never guessing coordinates from images.",
    visualType: "gps",
    tag: "Geolocation",
  },
  {
    title: "Duplicate Issue Detection",
    desc: "Automatically compares nearby open complaints of the same category to surface probable duplicates.",
    visualType: "duplicate",
    tag: "Haversine Check",
  },
  {
    title: "City Infrastructure Analytics",
    desc: "Computes live category breakdowns, severity distributions, and area hotspots from persisted records.",
    visualType: "analytics",
    tag: "Live Telemetry",
  },
  {
    title: "Real-Time Complaint Monitoring",
    desc: "Empowers officials to inspect evidence, filter backlogs, and transition status from Open to Resolved.",
    visualType: "monitoring",
    tag: "Status Pipeline",
  },
];

export function LandingPage() {
  const location = useLocation();
  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [telemetryLoading, setTelemetryLoading] = useState(true);
  const [telemetryError, setTelemetryError] = useState(false);

  useEffect(() => {
    let active = true;
    setTelemetryLoading(true);
    setTelemetryError(false);

    Promise.all([fetchDashboardStats(), fetchHealth()])
      .then(([statsRes, healthRes]) => {
        if (!active) return;
        setStats(statsRes);
        setHealth(healthRes);
        setTelemetryError(false);
      })
      .catch(() => {
        if (!active) return;
        setStats(null);
        setHealth(null);
        setTelemetryError(true);
      })
      .finally(() => {
        if (active) setTelemetryLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace("#", "");
    const el = document.getElementById(id);
    if (el) {
      setTimeout(() => el.scrollIntoView({ behavior: "smooth" }), 60);
    }
  }, [location.hash]);

  const scrollToIntro = () => {
    const el = document.getElementById("introduction");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-[#07111F] text-[#F5F7FA]">
      <MarketingNavbar transparentTop />

      {/* 1. CINEMATIC HERO */}
      <section className="relative flex min-h-screen items-center justify-center overflow-hidden pt-20">
        <img
          src="/images/hero-city.png"
          alt="Aerial night photograph of a modern city skyline and illuminated highways"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        {/* Deep navy cinematic overlay (~65%) + bottom fade into #07111F */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#07111F]/70 via-[#07111F]/62 to-[#07111F]" />
        <div className="hero-radial-glow absolute inset-0" />

        {/* Subtle Floating Telemetry Cards (Desktop Only, Perimeter Positioning) */}
        <div className="pointer-events-none absolute inset-0 mx-auto hidden max-w-7xl lg:block">
          <div className="animate-float-slow glass-card absolute left-8 top-[24%] flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 shadow-2xl">
            <span className="h-2 w-2 rounded-full bg-[#14D8C5] shadow-[0_0_10px_#14D8C5]" />
            <div>
              <div className="text-[11px] font-semibold text-[#F5F7FA]">
                AI detecting road damage
              </div>
              <div className="font-mono text-[10px] text-[#9BAEC2]">
                Multimodal Vision Pipeline
              </div>
            </div>
          </div>

          <div className="animate-float-slow-alt glass-card absolute right-8 top-[28%] flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 shadow-2xl">
            <Sparkles className="h-4 w-4 text-[#39A9FF]" />
            <div>
              <div className="text-[11px] font-semibold text-[#F5F7FA]">
                Civic issue identified
              </div>
              <div className="font-mono text-[10px] text-[#9BAEC2]">
                Structured JSON · Verified
              </div>
            </div>
          </div>

          <div className="animate-float-slow-alt glass-card absolute bottom-[22%] left-12 flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 shadow-2xl">
            <MapPin className="h-4 w-4 text-[#14D8C5]" />
            <div>
              <div className="text-[11px] font-semibold text-[#F5F7FA]">
                Location detected
              </div>
              <div className="font-mono text-[10px] text-[#9BAEC2]">
                Browser GPS · Manual Pin
              </div>
            </div>
          </div>

          <div className="animate-float-slow glass-card absolute bottom-[24%] right-10 flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 shadow-2xl">
            <ShieldAlert className="h-4 w-4 text-[#EF5350]" />
            <div>
              <div className="text-[11px] font-semibold text-[#F5F7FA]">
                Infrastructure alert
              </div>
              <div className="font-mono text-[10px] text-[#9BAEC2]">
                Severity Triage Active
              </div>
            </div>
          </div>
        </div>

        {/* Center Hero Copy */}
        <div className="relative z-10 mx-auto max-w-4xl px-5 text-center sm:px-8">
          <div className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-[#14D8C5]/30 bg-[#0B192B]/70 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#14D8C5] backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#14D8C5]" />
            Gemini-Powered Civic Intelligence
          </div>

          <h1 className="animate-fade-up-delay-1 font-display mt-7 text-4xl font-extrabold leading-[1.06] tracking-[-0.03em] text-[#F5F7FA] sm:text-6xl lg:text-[4.6rem]">
            See the Issues.
            <br />
            <span className="text-gradient-teal">Shape the City.</span>
          </h1>

          <p className="animate-fade-up-delay-2 mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[#C7D4E2] sm:text-lg">
            Transform everyday civic observations into actionable intelligence. Capture infrastructure issues, let AI understand the problem, and empower cities with the insights to act.
          </p>

          <div className="animate-fade-up-delay-3 mt-10 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
            <button
              type="button"
              onClick={scrollToIntro}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#14D8C5] px-7 py-3.5 text-sm font-semibold text-[#07111F] transition-all hover:bg-[#3CE4D4] hover:shadow-[0_0_28px_-6px_rgba(20,216,197,0.7)] sm:w-auto"
            >
              Explore CivicSight
              <ArrowRight className="h-4 w-4" />
            </button>
            <Link
              to="/report"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#101F33]/65 px-7 py-3.5 text-sm font-semibold text-[#F5F7FA] backdrop-blur-md transition-all hover:border-[#14D8C5]/50 hover:bg-[#162B45]/80 sm:w-auto"
            >
              Try the Platform
            </Link>
          </div>
        </div>

        {/* Scroll Indicator */}
        <button
          type="button"
          onClick={scrollToIntro}
          aria-label="Scroll to introduction"
          className="absolute bottom-7 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#9BAEC2] transition-colors hover:text-[#14D8C5]"
        >
          <span>Scroll</span>
          <ChevronDown className="animate-scroll-pulse h-4 w-4 text-[#14D8C5]" />
        </button>
      </section>

      {/* CINEMATIC SCROLL-DRIVEN AI CITY SCANNING EXPERIENCE */}
      <CivicScanSection />

      {/* 2. PRODUCT INTRODUCTION */}
      <section id="introduction" className="relative py-24 sm:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-[#14D8C5]">
              Platform Overview
            </div>
            <h2 className="font-display mt-3 text-3xl font-bold tracking-tight text-[#F5F7FA] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]">
              Your City Has Problems.{" "}
              <span className="text-[#9BAEC2]">We Help You See Them.</span>
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#9BAEC2] sm:text-lg">
              Every pothole, damaged streetlight and overflowing garbage point tells a story. CivicSight turns these observations into structured civic intelligence.
            </p>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-3">
            {INTRO_CARDS.map((card) => (
              <article
                key={card.eyebrow}
                className="group relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#101F33] transition-all duration-300 hover:border-[#14D8C5]/40 hover:shadow-[0_20px_50px_-20px_rgba(20,216,197,0.2)]"
              >
                <div className="relative aspect-[4/3] overflow-hidden">
                  <img
                    src={card.image}
                    alt={card.alt}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B192B] via-[#0B192B]/55 to-transparent" />
                </div>
                <div className="relative -mt-12 space-y-2 p-6 pt-0">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#14D8C5]">
                    {card.eyebrow}
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#F5F7FA]">
                    {card.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#9BAEC2]">
                    {card.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3. HOW IT WORKS INTERACTIVE TIMELINE */}
      <HowItWorksTimeline />

      {/* 4. FEATURES GRID */}
      <section id="features" className="relative overflow-hidden py-24 sm:py-28">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <img
            src="/images/bg-digital-map.png"
            alt=""
            className="h-full w-full scale-[1.03] object-cover object-center opacity-55 blur-[2px]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#07111F] via-[#07111F]/80 to-[#07111F]" />
          <AmbientGlow variant="split" />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <SectionHeading
            pill
            eyebrow="Capabilities"
            title="Engineered for Real"
            highlight="Municipal Workflows"
            description="Every capability connects live to our FastAPI, Gemini, storage, and mapping pipeline."
          />

          <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
            {FEATURES.map((feat) => (
              <FeatureCard
                key={feat.title}
                title={feat.title}
                description={feat.desc}
                visualType={feat.visualType}
                tag={feat.tag}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 5. IMPACT SECTION (LIVE DATA ONLY) */}
      <CivicImpactSection
        stats={stats}
        health={health}
        loading={telemetryLoading}
        error={telemetryError}
      />

      <EcosystemPartnersSection />

      {/* Final Homepage CTA */}
      <section className="relative overflow-hidden border-t border-white/[0.06] bg-[#050C17] py-20 sm:py-24">
        <AmbientGlow variant="center" />
        <div className="relative z-10 mx-auto max-w-4xl px-5 text-center sm:px-6">
          <GlassPanel accentLine="teal" className="px-6 py-12 sm:px-12 sm:py-14">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#F5F7FA] sm:text-4xl lg:text-[2.6rem]">
              Every Issue Deserves to{" "}
              <span className="text-gradient-teal">Be Seen.</span>
            </h2>
            <p className="mx-auto mt-3.5 max-w-xl text-sm leading-relaxed text-[#9BAEC2] sm:text-base">
              Transform everyday civic observations into actionable city-wide intelligence.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
              <PrimaryButton to="/report" className="w-full px-7 py-3 sm:w-auto">
                Report an Issue
                <ArrowRight className="h-4 w-4" />
              </PrimaryButton>
              <SecondaryButton to="/dashboard" className="w-full px-7 py-3 sm:w-auto">
                Explore Dashboard
              </SecondaryButton>
            </div>
          </GlassPanel>
        </div>
      </section>

      <Footer />
    </div>
  );
}
