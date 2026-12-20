import { AmbientGlow, GlassPanel, SectionHeading } from "./ui";

interface PartnerCard {
  name: string;
  label: string;
  description: string;
  logoSrc: string;
  logoAlt: string;
  logoClass?: string;
  logoFrameClass?: string;
}

const TECH_ECOSYSTEM: PartnerCard[] = [
  {
    name: "Google",
    label: "Technology Ecosystem",
    description:
      "Powered by Google Gemini and Google AI technologies for multimodal civic issue understanding.",
    logoSrc: "/images/partners/google-logo.png",
    logoAlt: "Google official logo",
    logoClass: "h-10 w-auto",
  },
  {
    name: "Google Developers",
    label: "Developer Community",
    description:
      "Built in the spirit of the Google developer ecosystem and innovation community.",
    logoSrc: "/images/partners/google-developers-logo.svg",
    logoAlt: "Google for Developers official logo",
    logoClass: "h-9 w-auto",
  },
];

const EVENT_ECOSYSTEM: PartnerCard[] = [
  {
    name: "Coditas",
    label: "Venue Partner",
    description: "Proud venue partner for the hackathon experience.",
    logoSrc: "/images/partners/coditas-logo.svg",
    logoAlt: "Coditas official logo",
    logoClass: "h-8 w-auto",
  },
];

const CIVIC_ECOSYSTEM: PartnerCard[] = [
  {
    name: "Pune Municipal Corporation",
    label: "Intended Civic Stakeholder",
    description:
      "CivicSight is designed to support municipal infrastructure visibility, issue prioritization and citizen reporting.",
    logoSrc: "/images/partners/pmc-logo.png",
    logoAlt: "Pune Municipal Corporation official emblem",
    logoClass: "h-16 w-auto",
  },
];

function EcosystemCard({ partner }: { partner: PartnerCard }) {
  return (
    <GlassPanel
      hover
      className="group flex h-full flex-col justify-between p-6 sm:p-7"
    >
      <div className="space-y-5">
        <div
          className={`flex h-20 items-center justify-center rounded-xl border border-white/[0.08] bg-[#07111F]/65 px-5 transition-colors group-hover:border-[#14D8C5]/30 ${
            partner.logoFrameClass ?? ""
          }`}
        >
          <img
            src={partner.logoSrc}
            alt={partner.logoAlt}
            loading="lazy"
            className={`max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.03] ${
              partner.logoClass ?? "h-10 w-auto"
            }`}
          />
        </div>

        <div className="space-y-2">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#14D8C5]">
            {partner.label}
          </div>
          <h3 className="font-display text-lg font-bold text-[#F5F7FA]">
            {partner.name}
          </h3>
          <p className="text-sm leading-relaxed text-[#9BAEC2]">
            {partner.description}
          </p>
        </div>
      </div>
    </GlassPanel>
  );
}

export function EcosystemPartnersSection() {
  return (
    <section
      id="ecosystem"
      className="relative overflow-hidden border-t border-white/[0.07] bg-[#07111F] py-24 sm:py-28"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#14D8C5]/50 to-transparent"
      />
      <AmbientGlow variant="split" />

      <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <SectionHeading
          pill
          eyebrow="Ecosystem & Stakeholders"
          title="Powered by Innovation."
          highlight="Built for Communities."
          description="Bringing together AI technology, developer communities and civic ecosystems to create more responsive cities."
        />

        {/* Three Distinct Ecosystem Groups */}
        <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch lg:gap-6">
          {/* Group 1: Technology Ecosystem */}
          <div className="flex flex-col gap-4 lg:col-span-6">
            <div className="flex items-center gap-3">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#39A9FF]">
                01 · Technology Ecosystem
              </span>
              <span className="h-px flex-1 bg-gradient-to-r from-[#39A9FF]/40 to-transparent" />
            </div>
            <div className="grid flex-1 grid-cols-1 gap-5 sm:grid-cols-2">
              {TECH_ECOSYSTEM.map((p) => (
                <EcosystemCard key={p.name} partner={p} />
              ))}
            </div>
          </div>

          {/* Group 2: Event Ecosystem */}
          <div className="flex flex-col gap-4 lg:col-span-3">
            <div className="flex items-center gap-3">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#14D8C5]">
                02 · Event Ecosystem
              </span>
              <span className="h-px flex-1 bg-gradient-to-r from-[#14D8C5]/40 to-transparent" />
            </div>
            <div className="flex-1">
              {EVENT_ECOSYSTEM.map((p) => (
                <EcosystemCard key={p.name} partner={p} />
              ))}
            </div>
          </div>

          {/* Group 3: Civic Ecosystem */}
          <div className="flex flex-col gap-4 lg:col-span-3">
            <div className="flex items-center gap-3">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5CE1D3]">
                03 · Civic Ecosystem
              </span>
              <span className="h-px flex-1 bg-gradient-to-r from-[#14B8A6]/40 to-transparent" />
            </div>
            <div className="flex-1">
              {CIVIC_ECOSYSTEM.map((p) => (
                <EcosystemCard key={p.name} partner={p} />
              ))}
            </div>
          </div>
        </div>

        {/* Subtle Clear Relationship Disclaimer */}
        <p className="mx-auto mt-10 max-w-3xl text-center text-xs leading-relaxed text-[#6E849C]">
          CivicSight is an independent hackathon project. Displayed organizations are referenced according to their respective technology, event or intended stakeholder relationships and do not imply endorsement.
        </p>
      </div>
    </section>
  );
}
