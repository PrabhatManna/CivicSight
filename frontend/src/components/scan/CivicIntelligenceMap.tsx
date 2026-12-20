import { useState } from "react";
import { MapPin } from "lucide-react";
import {
  DEFECT_SEVERITY_HEX,
  DYNAMIC_MAP_CATEGORIES,
  DYNAMIC_MAP_CLUSTERS,
  DYNAMIC_MAP_ISSUES,
  type DefectSeverity,
  type DynamicMapIssue,
} from "./types";

type LegendFilter = "All" | DefectSeverity;

export function CivicIntelligenceMap({
  progress,
  revealAll = false,
  reducedMotion = false,
}: {
  progress: number;
  revealAll?: boolean;
  reducedMotion?: boolean;
}) {
  const [severityFilter, setSeverityFilter] = useState<LegendFilter>("All");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [selectedIssue, setSelectedIssue] = useState<DynamicMapIssue>(
    DYNAMIC_MAP_ISSUES[0]
  );

  // Scene 4 window: [0.62, 0.80]
  //   0.62 – 0.64 : empty dark city map
  //   0.64 – 0.742: rapid staggered burst of 18 markers (6 High -> 8 Med -> 4 Low)
  //   0.752 – 0.764: 3 clusters animate in
  //   0.76+ : selected issue card slides cleanly in
  const appearedIssues = DYNAMIC_MAP_ISSUES.filter(
    (issue) => revealAll || progress >= issue.appearAt
  );

  const highCount = appearedIssues.filter((i) => i.severity === "High").length;
  const medCount = appearedIssues.filter((i) => i.severity === "Medium").length;
  const lowCount = appearedIssues.filter((i) => i.severity === "Low").length;

  const showDetailCard = revealAll || progress >= 0.75;

  const fmt = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden rounded-xl border border-white/[0.1] bg-[#07111F]">
      {/* Header & Interactive Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#0B192B]/86 px-5 py-3.5 backdrop-blur-md sm:px-6">
        <div>
          <h3 className="font-display text-base font-bold tracking-tight text-[#F5F7FA] sm:text-lg">
            From Street-Level Evidence to{" "}
            <span className="text-gradient-teal">City-Wide Intelligence.</span>
          </h3>
          <p className="mt-0.5 text-xs text-[#9BAEC2]">
            Rapid geospatial clustering across illustrative urban zones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter demo category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-white/[0.12] bg-[#07111F]/90 px-2.5 py-1 text-[11px] font-medium text-[#C7D4E2] focus:border-[#14D8C5] focus:outline-none"
          >
            <option value="All">All Categories</option>
            {DYNAMIC_MAP_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div
            className="flex flex-wrap items-center gap-1"
            role="group"
            aria-label="Filter demonstration markers by severity"
          >
            {(["All", "High", "Medium", "Low"] as LegendFilter[]).map((item) => {
              const active = severityFilter === item;
              const dotColor =
                item === "All" ? "#39A9FF" : DEFECT_SEVERITY_HEX[item];
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSeverityFilter(item)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-all ${
                    active
                      ? "border-white/30 bg-white/[0.12] text-[#F5F7FA]"
                      : "border-white/[0.08] bg-[#07111F]/70 text-[#9BAEC2] hover:border-white/20"
                  }`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: dotColor }}
                  />
                  {item}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Stylized Dark Smart-City Map */}
      <div className="relative min-h-[320px] flex-1 sm:min-h-[380px]">
        <svg
          viewBox="0 0 960 520"
          className="h-full w-full object-cover"
          preserveAspectRatio="xMidYMid slice"
          role="img"
          aria-label="Dynamic stylized dark smart-city map showing 18 illustrative civic issues and clusters"
        >
          <defs>
            <radialGradient id="dyn-map-ambient" cx="46%" cy="50%" r="58%">
              <stop offset="0%" stopColor="rgba(20,216,197,0.16)" />
              <stop offset="55%" stopColor="rgba(57,169,255,0.06)" />
              <stop offset="100%" stopColor="rgba(7,17,31,0)" />
            </radialGradient>
            <pattern id="dyn-city-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path
                d="M 40 0 L 0 0 0 40"
                fill="none"
                stroke="rgba(57,169,255,0.065)"
                strokeWidth="1"
              />
            </pattern>
          </defs>

          <rect width="960" height="520" fill="#07111F" />
          <rect width="960" height="520" fill="url(#dyn-city-grid)" />
          <rect width="960" height="520" fill="url(#dyn-map-ambient)" />

          {/* District boundary polygons */}
          <polygon
            points="90,85 430,60 470,255 180,395 75,245"
            fill="#0B192B"
            fillOpacity="0.62"
            stroke="rgba(20,216,197,0.15)"
            strokeWidth="1.2"
            strokeDasharray="6 5"
          />
          <polygon
            points="445,55 835,85 885,295 510,275"
            fill="#0C1C30"
            fillOpacity="0.56"
            stroke="rgba(57,169,255,0.14)"
            strokeWidth="1.2"
            strokeDasharray="6 5"
          />
          <polygon
            points="205,405 515,290 875,320 795,480 250,485"
            fill="#0B192B"
            fillOpacity="0.5"
            stroke="rgba(20,216,197,0.12)"
            strokeWidth="1.2"
            strokeDasharray="6 5"
          />

          {/* Drainage / river corridor */}
          <path
            d="M -20 445 C 160 390, 290 480, 495 420 C 685 365, 815 430, 990 360"
            fill="none"
            stroke="#102944"
            strokeWidth="26"
            strokeLinecap="round"
          />
          <path
            d="M -20 445 C 160 390, 290 480, 495 420 C 685 365, 815 430, 990 360"
            fill="none"
            stroke="rgba(57,169,255,0.22)"
            strokeWidth="1.4"
          />

          {/* Arterial & secondary road network */}
          <g stroke="#17304F" strokeLinecap="round" fill="none">
            <path d="M 0 180 L 960 218" strokeWidth="9" />
            <path d="M 0 342 L 960 288" strokeWidth="8" />
            <path d="M 240 0 L 315 520" strokeWidth="9" />
            <path d="M 610 0 L 570 520" strokeWidth="8" />
            <path d="M 95 72 L 835 442" strokeWidth="4.5" opacity="0.65" />
            <path d="M 760 40 L 180 462" strokeWidth="4.5" opacity="0.6" />
            <path d="M 0 112 L 960 140" strokeWidth="2.5" opacity="0.55" />
            <path d="M 435 0 L 475 520" strokeWidth="2.5" opacity="0.55" />
          </g>
          <g stroke="rgba(20,216,197,0.22)" strokeLinecap="round" fill="none">
            <path d="M 0 180 L 960 218" strokeWidth="1.2" />
            <path d="M 240 0 L 315 520" strokeWidth="1.2" />
          </g>

          {/* Subtle sector labels */}
          <g fill="#4E6A88" fontFamily="JetBrains Mono, monospace" fontSize="10.5" letterSpacing="1.6">
            <text x="135" y="130">WEST PLAZA</text>
            <text x="530" y="122">EAST BAZAAR</text>
            <text x="690" y="425">SOUTH CORRIDOR</text>
            <text x="380" y="458">PARKSIDE LANE</text>
          </g>

          {/* Animated Clusters */}
          {DYNAMIC_MAP_CLUSTERS.map((cl) => {
            const visible = revealAll || progress >= cl.appearAt;
            if (!visible) return null;
            const color = DEFECT_SEVERITY_HEX[cl.severity];
            const dimmed = severityFilter !== "All" && severityFilter !== cl.severity;
            return (
              <g key={cl.id} opacity={dimmed ? 0.18 : 1} className="transition-opacity duration-300">
                <circle
                  cx={cl.cx}
                  cy={cl.cy}
                  r={cl.r}
                  fill={color}
                  fillOpacity="0.09"
                  stroke={color}
                  strokeOpacity="0.5"
                  strokeWidth="1.3"
                  strokeDasharray="5 4"
                />
                <g transform={`translate(${cl.cx}, ${cl.cy + cl.r + 14})`}>
                  <rect
                    x="-40"
                    y="-9"
                    width="80"
                    height="17"
                    rx="8"
                    fill="#07111F"
                    fillOpacity="0.92"
                    stroke={color}
                    strokeOpacity="0.55"
                    strokeWidth="1"
                  />
                  <text
                    textAnchor="middle"
                    y="3"
                    fill={color}
                    fontFamily="JetBrains Mono, monospace"
                    fontSize="9"
                    fontWeight="700"
                  >
                    {cl.label}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Rapidly Appearing 18 Pulsating Markers */}
          {appearedIssues.map((issue) => {
            const color = DEFECT_SEVERITY_HEX[issue.severity];
            const matchesSev =
              severityFilter === "All" || severityFilter === issue.severity;
            const matchesCat =
              categoryFilter === "All" || categoryFilter === issue.category;
            const dimmed = !matchesSev || !matchesCat;
            const isSelected = selectedIssue.id === issue.id;

            return (
              <g
                key={issue.id}
                transform={`translate(${issue.mapPos.x}, ${issue.mapPos.y})`}
                onClick={() => setSelectedIssue(issue)}
                onMouseEnter={() => setSelectedIssue(issue)}
                style={{ cursor: "pointer" }}
                opacity={dimmed ? 0.18 : 1}
              >
                {!reducedMotion && !dimmed && (
                  <circle
                    r={issue.severity === "High" ? 15 : 12}
                    fill={color}
                    fillOpacity="0.28"
                    className="animate-cv-dot-pulse"
                    style={{ transformOrigin: "0px 0px" }}
                  />
                )}
                <circle
                  r={isSelected ? 13 : 9.5}
                  fill={color}
                  fillOpacity="0.22"
                  stroke={color}
                  strokeWidth={isSelected ? 2 : 1.1}
                />
                <circle
                  r={isSelected ? 6.5 : 5}
                  fill={color}
                  stroke="#07111F"
                  strokeWidth="1.8"
                />
              </g>
            );
          })}
        </svg>

        {/* Animated Illustrative Metrics Box */}
        <div className="absolute left-3 top-3 z-10 w-[192px] rounded-xl border border-white/[0.12] bg-[#0B192B]/88 p-3.5 shadow-2xl backdrop-blur-xl sm:left-5 sm:top-5 sm:w-[218px] sm:p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#14D8C5]">
              Demo Metrics
            </span>
            <span className="rounded bg-[#F5A623]/15 px-1.5 py-0.5 font-mono text-[9px] text-[#FCD48B]">
              Illustrative
            </span>
          </div>
          <dl className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <dt className="text-[#9BAEC2]">Issues Identified</dt>
              <dd className="font-mono font-bold text-[#F5F7FA]">
                {fmt(appearedIssues.length)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#FF8A88]">High Severity</dt>
              <dd className="font-mono font-bold text-[#EF5350]">
                {fmt(highCount)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#FBC566]">Medium Severity</dt>
              <dd className="font-mono font-bold text-[#F5A623]">
                {fmt(medCount)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#5CE1D3]">Low Severity</dt>
              <dd className="font-mono font-bold text-[#14B8A6]">
                {fmt(lowCount)}
              </dd>
            </div>
          </dl>
        </div>

        {/* Selected Issue Card */}
        <div
          className={`absolute bottom-3 right-3 z-10 w-[235px] rounded-xl border border-white/[0.12] bg-[#0B192B]/90 p-3.5 shadow-2xl backdrop-blur-xl transition-all duration-500 sm:bottom-5 sm:right-5 sm:w-[272px] sm:p-4 ${
            showDetailCard
              ? "translate-y-0 opacity-100"
              : "pointer-events-none translate-y-4 opacity-0"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F5F7FA]">
              <MapPin
                className="h-3.5 w-3.5"
                style={{ color: DEFECT_SEVERITY_HEX[selectedIssue.severity] }}
              />
              {selectedIssue.category}
            </span>
            <span
              className="rounded-full px-2 py-0.5 font-mono text-[9px] font-bold text-[#07111F]"
              style={{
                backgroundColor: DEFECT_SEVERITY_HEX[selectedIssue.severity],
              }}
            >
              {selectedIssue.severity.toUpperCase()}
            </span>
          </div>
          <div className="mt-1 font-mono text-[10px] text-[#14D8C5]">
            {selectedIssue.zone}
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[#C7D4E2]">
            {selectedIssue.evidence}
          </p>
          <div className="mt-2 border-t border-white/[0.08] pt-2 text-[10px] text-[#9BAEC2]">
            Action: <span className="text-[#F5F7FA]">{selectedIssue.action}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
