import {
  ArrowRight,
  BrainCircuit,
  Camera,
  CopyCheck,
  Database,
  Gauge,
  MapPin,
  Server,
  ShieldCheck,
} from "lucide-react";
import { MarketingNavbar } from "../components/MarketingNavbar";
import { Footer } from "../components/Footer";
import {
  AmbientGlow,
  GlassPanel,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  WorkflowStageCard,
} from "../components/ui";

const STAGES = [
  {
    num: "01",
    title: "Capture Multimodal Evidence",
    subtitle: "Citizen Reporting Portal · /report",
    description:
      "Citizens capture or upload outdoor infrastructure photos (JPEG, PNG, WebP up to 10 MB), attach optional video evidence (up to 25 MB), dictate context via Web Speech API voice input, and provide verified browser GPS or map-pinned coordinates.",
    technologies: ["React + TypeScript", "Web Speech API", "Browser Geolocation"],
    highlights: [
      "Drag-and-drop or direct mobile rear-camera capture",
      "Optional video evidence and live voice-to-text notes",
      "Explicit GPS detection with manual & map-pin fallback",
    ],
    icon: Camera,
    accent: "teal" as const,
  },
  {
    num: "02",
    title: "Understand with Gemini AI",
    subtitle: "Backend-Secured Google Gen AI SDK",
    description:
      "Images are sent securely to our FastAPI backend so API keys never touch the browser. Gemini inspects the evidence against a validated JSON schema, verifies it shows a real civic issue, rejects non-civic uploads, and classifies the category.",
    technologies: ["Google Gen AI SDK", "gemini-3.5-flash-lite", "Pydantic JSON"],
    highlights: [
      "Rejects selfies, menus, screenshots, and clean roads",
      "7 civic categories: pothole, road damage, garbage, waterlogging & more",
      "Extracts 2–5 concrete observable visual cues per report",
    ],
    icon: BrainCircuit,
    accent: "blue" as const,
  },
  {
    num: "03",
    title: "Prioritize and Detect Duplicates",
    subtitle: "Safety Triage & Spatial Matching",
    description:
      "Gemini recommends High, Medium, or Low severity with explicit safety reasoning before the citizen submits. On creation, the backend checks open same-category reports within 75 meters using Haversine distance to flag duplicates.",
    technologies: ["FastAPI", "Haversine 75m Check", "Unique CS-ID"],
    highlights: [
      "Transparent severity reasoning displayed prior to filing",
      "Automatic duplicateOf linking for nearby open issues",
      "Generates unique CS-YYYY-XXXXXX complaint tracking ID",
    ],
    icon: Gauge,
    accent: "teal" as const,
  },
  {
    num: "04",
    title: "Visualize Civic Intelligence",
    subtitle: "Authority Command Center · /dashboard",
    description:
      "Verified records persist in Firebase Firestore & Storage when configured (or local JSON/media storage in development), powering live KPIs, category breakdowns, area hotspots, an interactive dark map, and complaint status management.",
    technologies: ["Firebase / Local Store", "Google Maps JS API", "Leaflet Dark"],
    highlights: [
      "Color-coded severity markers with rich evidence popups",
      "Real-time filtering by category, severity, status, and keyword",
      "Inline status workflow: Open → In Progress → Resolved",
    ],
    icon: MapPin,
    accent: "blue" as const,
  },
];

const PIPELINE_NODES = [
  { label: "Citizen Input", detail: "Photo, Video, Voice, GPS", icon: Camera, color: "text-[#14D8C5]" },
  { label: "Gemini AI", detail: "Vision & JSON Validation", icon: BrainCircuit, color: "text-[#39A9FF]" },
  { label: "FastAPI", detail: "Validation & Deduplication", icon: Server, color: "text-[#14D8C5]" },
  { label: "Firebase / Local", detail: "Firestore & Media Storage", icon: Database, color: "text-[#39A9FF]" },
  { label: "Interactive Map", detail: "Dashboard & Evidence View", icon: MapPin, color: "text-[#14D8C5]" },
];

const EXAMPLE_SCHEMA = `{
  "isCivicIssue": true,
  "category": "pothole",
  "severity": "High",
  "confidence": 0.98,
  "description": "Deep pothole in the asphalt lane containing standing water and loose aggregate.",
  "severityReasoning": "Depth and lane position pose an immediate hazard to vehicles and cyclists.",
  "visibleEvidence": [
    "deep depression in asphalt",
    "exposed loose gravel sub-base",
    "cracked surrounding edges"
  ]
}`;

export function HowItWorksPage() {
  return (
    <div className="min-h-screen overflow-x-clip bg-[#07111F] text-[#F5F7FA]">
      <MarketingNavbar transparentTop />

      {/* Cinematic Hero */}
      <section className="relative overflow-hidden border-b border-white/[0.06] pt-32 pb-20 sm:pt-36 sm:pb-24">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <img
            src="/images/hero-city.png"
            alt=""
            className="h-full w-full scale-[1.04] object-cover object-center opacity-55 blur-[3px]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#07111F]/80 via-[#07111F]/84 to-[#07111F]" />
          <AmbientGlow variant="hero" />
        </div>

        <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
          <SectionHeading
            as="h1"
            pill
            eyebrow="AI Workflow Architecture"
            title="How CivicSight Turns Evidence into"
            highlight="Civic Intelligence"
            description="A transparent multimodal pipeline combining citizen-captured evidence, Google Gemini structured vision analysis, spatial deduplication, and real-time geospatial visualization."
          />

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <PrimaryButton to="/report">
              Try Reporting Live
              <ArrowRight className="h-4 w-4" />
            </PrimaryButton>
            <SecondaryButton to="/dashboard">
              Open Command Center
            </SecondaryButton>
          </div>
        </div>
      </section>

      {/* Main Content with Subtle Digital Map Atmosphere */}
      <main className="relative overflow-x-clip py-20 sm:py-24">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <img
            src="/images/bg-digital-map.png"
            alt=""
            className="h-full w-full object-cover object-center opacity-40 blur-[2px]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#07111F] via-[#07111F]/90 to-[#07111F]" />
          <AmbientGlow variant="split" />
        </div>

        <div className="relative z-10 mx-auto max-w-6xl space-y-20 px-5 sm:px-6 lg:px-8">
          {/* 4-Stage Workflow with Glowing Teal Connector Rail */}
          <div className="relative space-y-7">
            <div
              aria-hidden="true"
              className="connector-glow pointer-events-none absolute bottom-12 left-6 top-12 hidden w-[2px] md:block"
            />
            {STAGES.map((stage) => (
              <WorkflowStageCard key={stage.num} {...stage} />
            ))}
          </div>

          {/* Visual System Architecture Pipeline */}
          <section className="space-y-8">
            <SectionHeading
              eyebrow="End-to-End Architecture"
              title="From Citizen Input to"
              highlight="Interactive Civic Map"
              description="Every component shown below reflects the actual configured application stack."
            />

            <GlassPanel accentLine="teal" className="p-6 sm:p-8">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-5 lg:items-center">
                {PIPELINE_NODES.map((node, idx) => {
                  const Icon = node.icon;
                  return (
                    <div key={node.label} className="relative flex flex-col items-center">
                      <div className="flex w-full flex-col items-center rounded-xl border border-white/[0.09] bg-[#07111F]/85 p-4 text-center transition-colors hover:border-[#14D8C5]/40">
                        <div className={`mb-2.5 flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-[#101F33] ${node.color}`}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="font-display text-sm font-bold text-[#F5F7FA]">
                          {node.label}
                        </div>
                        <div className="mt-1 font-mono text-[10px] text-[#9BAEC2]">
                          {node.detail}
                        </div>
                      </div>

                      {idx < PIPELINE_NODES.length - 1 && (
                        <>
                          <div
                            aria-hidden="true"
                            className="connector-glow-x pointer-events-none absolute -right-4 top-1/2 hidden h-[2px] w-4 -translate-y-1/2 lg:block"
                          />
                          <div
                            aria-hidden="true"
                            className="connector-glow my-2 h-4 w-[2px] lg:hidden"
                          />
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </GlassPanel>
          </section>

          {/* Schema & Integrity Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <GlassPanel accentLine="blue" className="p-6 sm:p-7 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#F5F7FA]">
                  Validated Gemini Output Schema
                </h3>
                <span className="rounded-md border border-[#14D8C5]/30 bg-[#14D8C5]/10 px-2.5 py-0.5 font-mono text-[11px] text-[#14D8C5]">
                  Pydantic JSON
                </span>
              </div>
              <pre className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#050C17]/95 p-4 font-mono text-xs leading-relaxed text-[#C7D4E2]">
                <code>{EXAMPLE_SCHEMA}</code>
              </pre>
            </GlassPanel>

            <GlassPanel accentLine="teal" className="flex flex-col justify-between p-6 sm:p-7 lg:col-span-5">
              <div className="space-y-4">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#14D8C5]/30 bg-[#14D8C5]/10 text-[#14D8C5]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="font-display text-lg font-bold text-[#F5F7FA]">
                  Built-In Integrity Principles
                </h3>
                <ul className="space-y-3 text-sm text-[#C7D4E2]">
                  <li className="flex items-start gap-2.5">
                    <CopyCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#39A9FF]" />
                    <span>No fabricated GPS coordinates from image pixels.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CopyCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#39A9FF]" />
                    <span>Non-civic uploads are blocked before complaint creation.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CopyCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#39A9FF]" />
                    <span>Private Gemini &amp; Firebase credentials stay server-side only.</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <PrimaryButton to="/report" className="flex-1">
                  Try Reporting
                  <ArrowRight className="h-4 w-4" />
                </PrimaryButton>
                <SecondaryButton to="/dashboard" className="flex-1">
                  View Dashboard
                </SecondaryButton>
              </div>
            </GlassPanel>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
