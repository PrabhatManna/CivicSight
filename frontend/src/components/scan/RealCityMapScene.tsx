import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, MapPin } from "lucide-react";
import { fetchIssues } from "../../api/client";
import { IssuesMap } from "../IssuesMap";
import { CategoryBadge, SeverityBadge } from "../Badges";
import { ISSUE_CATEGORIES, type IssueRecord } from "../../types/issue";
import { SIMULATED_GEO_ISSUES } from "./types";

type SourceFilter = "all" | "live" | "demo";

export function RealCityMapScene() {
  const [liveIssues, setLiveIssues] = useState<IssueRecord[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [selectedId, setSelectedId] = useState<string>(SIMULATED_GEO_ISSUES[0].issueId);

  useEffect(() => {
    let active = true;
    fetchIssues()
      .then((records) => {
        if (active) setLiveIssues(records);
      })
      .catch(() => {
        if (active) setLiveIssues([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const combinedIssues = useMemo(() => {
    const base =
      sourceFilter === "live"
        ? liveIssues
        : sourceFilter === "demo"
          ? SIMULATED_GEO_ISSUES
          : [...liveIssues, ...SIMULATED_GEO_ISSUES];

    if (categoryFilter === "all") return base;
    return base.filter((i) => i.category === categoryFilter);
  }, [liveIssues, sourceFilter, categoryFilter]);

  const selected =
    combinedIssues.find((i) => i.issueId === selectedId) ??
    combinedIssues[0] ??
    null;

  const isSelectedDemo = Boolean(selected?.issueId.startsWith("DEMO-"));

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden rounded-xl border border-white/[0.12] bg-[#0B192B]/90 backdrop-blur-xl">
      {/* Header + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#07111F]/82 px-5 py-3.5 sm:px-6">
        <div>
          <h3 className="font-display text-lg font-bold tracking-tight text-[#F5F7FA] sm:text-xl">
            From AI Detection to{" "}
            <span className="text-gradient-teal">Real-World Locations.</span>
          </h3>
          <p className="mt-0.5 text-xs text-[#9BAEC2] sm:text-sm">
            Every civic issue becomes a location-aware insight that can be inspected geographically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter real map by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-white/[0.12] bg-[#0B192B] px-2.5 py-1.5 text-[11px] font-medium text-[#C7D4E2] focus:border-[#14D8C5] focus:outline-none"
          >
            <option value="all">All Categories</option>
            {ISSUE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div
            className="inline-flex rounded-lg border border-white/[0.1] bg-[#0B192B] p-0.5 text-[10px] font-semibold"
            role="group"
            aria-label="Filter map data source"
          >
            {(
              [
                { key: "all", label: `All (${liveIssues.length + SIMULATED_GEO_ISSUES.length})` },
                { key: "live", label: `Live (${liveIssues.length})` },
                { key: "demo", label: `Demo (${SIMULATED_GEO_ISSUES.length})` },
              ] as { key: SourceFilter; label: string }[]
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSourceFilter(opt.key)}
                className={`rounded-md px-2 py-1 transition-colors ${
                  sourceFilter === opt.key
                    ? "bg-[#14D8C5]/18 text-[#14D8C5]"
                    : "text-[#9BAEC2] hover:text-[#F5F7FA]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Real Interactive Google Maps / Leaflet Map + Glass Inspector */}
      <div className="grid flex-1 grid-cols-1 gap-4 p-4 sm:p-5 lg:grid-cols-12">
        <div className="lg:col-span-8 xl:col-span-9">
          <IssuesMap
            mode="dashboard"
            issues={combinedIssues}
            selectedIssueId={selected?.issueId ?? null}
            onSelectIssue={(issue) => setSelectedId(issue.issueId)}
            heightClass="h-[340px] sm:h-[390px] lg:h-[430px]"
          />
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-xl border border-white/[0.1] bg-[#07111F]/84 p-4 backdrop-blur-xl lg:col-span-4 xl:col-span-3">
          {selected ? (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2">
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${
                      isSelectedDemo
                        ? "border border-[#F5A623]/40 bg-[#F5A623]/12 text-[#FCD48B]"
                        : "border border-[#14D8C5]/40 bg-[#14D8C5]/12 text-[#14D8C5]"
                    }`}
                  >
                    {isSelectedDemo ? "Simulated Demo" : "Live Complaint"}
                  </span>
                  <span className="font-mono text-[10px] text-[#9BAEC2]">
                    {selected.issueId}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <CategoryBadge category={selected.category} />
                  <SeverityBadge severity={selected.severity} />
                </div>

                <p className="text-xs leading-relaxed text-[#C7D4E2]">
                  {selected.description}
                </p>

                <div className="space-y-1 rounded-lg border border-white/[0.07] bg-[#0B192B]/85 p-3 text-[11px]">
                  <div className="flex items-center gap-1.5 font-semibold text-[#F5F7FA]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#14D8C5]" />
                    <span className="truncate">{selected.areaName}</span>
                  </div>
                  <div className="font-mono text-[10px] text-[#9BAEC2]">
                    {selected.latitude.toFixed(4)}, {selected.longitude.toFixed(4)}
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[10px] text-[#9BAEC2]">
                    <span>AI Confidence</span>
                    <span className="font-mono text-[#14D8C5]">
                      {Math.round(selected.confidence * 100)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#162B45]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#14D8C5] to-[#39A9FF]"
                      style={{ width: `${Math.round(selected.confidence * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              {isSelectedDemo ? (
                <div className="border-t border-white/[0.08] pt-3 text-[10px] leading-relaxed text-[#7B92AA]">
                  Simulated markers sit in the Connaught Place Demo Corridor. Live citizen complaints appear with real GPS coordinates.
                </div>
              ) : (
                <Link
                  to={`/issues/${selected.issueId}`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#14D8C5] px-3 py-2 text-xs font-bold text-[#07111F] transition-colors hover:bg-[#3CE4D4]"
                >
                  Inspect Full Complaint
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              )}
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center text-center text-xs text-[#9BAEC2]">
              <MapPin className="mb-2 h-6 w-6 text-[#5B728A]" />
              No markers match the selected filter.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
