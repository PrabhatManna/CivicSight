import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  BarChart3,
  Camera,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Home,
  LayoutDashboard,
  Loader2,
  Lock,
  LogIn,
  MapPin,
  Menu,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import {
  fetchAuthorities,
  fetchDashboardStats,
  fetchHealth,
  fetchIssues,
  resolveMediaUrl,
  submitResolutionEvidence,
  updateAuthorityStatus,
  verifyResolution,
} from "../api/client";
import {
  AUTHORITY_DIRECT_STATUSES,
  ISSUE_CATEGORIES,
  ISSUE_STATUSES,
  SEVERITY_LEVELS,
  type DashboardStatsResponse,
  type HealthResponse,
  type IssueRecord,
  type IssueStatus,
  type UserPublic,
} from "../types/issue";
import {
  CategoryBadge,
  SeverityBadge,
  StatusBadge,
  VerificationBadge,
} from "../components/Badges";
import { IssuesMap } from "../components/IssuesMap";
import { BrandLogo } from "../components/BrandLogo";
import { NotificationBell } from "../components/NotificationBell";
import {
  CameraEvidenceCapture,
  type CapturedEvidencePayload,
} from "../components/CameraEvidenceCapture";
import { BeforeAfterComparison } from "../components/BeforeAfterComparison";
import { GeminiEngineTelemetry } from "../components/GeminiEngineTelemetry";
import {
  CinematicPageBackground,
  GlassPanel,
  PrimaryButton,
  SecondaryButton,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import type { ToastMessage } from "../components/Toast";

export function DashboardPage({
  onNotify,
}: {
  onNotify: (type: ToastMessage["type"], text: string) => void;
}) {
  const { user, loading: authLoading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [issues, setIssues] = useState<IssueRecord[]>([]);
  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [authorities, setAuthorities] = useState<UserPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [areaFilter, setAreaFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [focusCenter, setFocusCenter] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
  } | null>(null);

  // Authority Action Form
  const [actionStatus, setActionStatus] = useState<IssueStatus>("Under Review");
  const [assignAuthId, setAssignAuthId] = useState("");
  const [publicRemarks, setPublicRemarks] = useState("");
  const [internalRemarks, setInternalRemarks] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Resolution Evidence Modal
  const [showResModal, setShowResModal] = useState(false);
  const [afterEvidence, setAfterEvidence] =
    useState<CapturedEvidencePayload | null>(null);
  const [completionRemarks, setCompletionRemarks] = useState("");
  const [submittingRes, setSubmittingRes] = useState(false);

  // Resolution Verification
  const [verifyRemarks, setVerifyRemarks] = useState("");
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    fetchHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    if (user?.role === "authority") {
      fetchAuthorities()
        .then(setAuthorities)
        .catch(() => setAuthorities([]));
    }
  }, [user]);

  const loadData = useCallback(async () => {
    if (!user || user.role !== "authority") return;
    setLoading(true);
    setError(null);
    try {
      const [issueList, dashboardStats] = await Promise.all([
        fetchIssues({
          category: categoryFilter,
          severity: severityFilter,
          status: statusFilter,
          area: areaFilter,
          dateFrom,
          dateTo,
          search: searchQuery,
        }),
        fetchDashboardStats(),
      ]);
      setIssues(issueList);
      setStats(dashboardStats);
      setSelectedIssueId((prev) =>
        prev && issueList.some((i) => i.issueId === prev)
          ? prev
          : issueList[0]?.issueId ?? null
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, [user, categoryFilter, severityFilter, statusFilter, areaFilter, dateFrom, dateTo, searchQuery]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedIssue =
    issues.find((i) => i.issueId === selectedIssueId) ?? issues[0] ?? null;

  useEffect(() => {
    if (selectedIssue) {
      const defaultStatus = AUTHORITY_DIRECT_STATUSES.includes(selectedIssue.status)
        ? selectedIssue.status
        : "Under Review";
      setActionStatus(defaultStatus);
      setAssignAuthId(selectedIssue.assignedAuthorityId || "");
    }
  }, [selectedIssue]);

  const handleApplyAction = async () => {
    if (!selectedIssue) return;
    setUpdatingStatus(true);
    try {
      const updated = await updateAuthorityStatus(selectedIssue.issueId, {
        status: actionStatus,
        assignedAuthorityId: assignAuthId || undefined,
        publicRemarks: publicRemarks.trim() || undefined,
        internalRemarks: internalRemarks.trim() || undefined,
      });
      setIssues((prev) =>
        prev.map((item) => (item.issueId === updated.issueId ? updated : item))
      );
      setPublicRemarks("");
      setInternalRemarks("");
      setStats(await fetchDashboardStats());
      onNotify("success", `${updated.issueId} updated to ${updated.status}.`);
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Status update failed.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSubmitResolution = async () => {
    if (!selectedIssue || !afterEvidence) return;
    if (afterEvidence.latitude === null || afterEvidence.longitude === null) {
      onNotify("error", "GPS location is required for resolution evidence.");
      return;
    }
    if (completionRemarks.trim().length < 5) {
      onNotify("error", "Please enter completion remarks (at least 5 characters).");
      return;
    }
    setSubmittingRes(true);
    try {
      const updated = await submitResolutionEvidence(selectedIssue.issueId, {
        image: afterEvidence.file,
        latitude: afterEvidence.latitude,
        longitude: afterEvidence.longitude,
        accuracyMeters: afterEvidence.accuracyMeters,
        locationSource: afterEvidence.locationSource,
        clientCaptureTimestamp: afterEvidence.captureTimestamp,
        completionRemarks: completionRemarks.trim(),
      });
      setIssues((prev) =>
        prev.map((item) => (item.issueId === updated.issueId ? updated : item))
      );
      setStats(await fetchDashboardStats());
      setShowResModal(false);
      setAfterEvidence(null);
      setCompletionRemarks("");
      onNotify("success", `Resolution evidence submitted for ${updated.issueId}.`);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to submit resolution evidence."
      );
    } finally {
      setSubmittingRes(false);
    }
  };

  const handleVerifyDecision = async (decision: "APPROVE" | "REJECT") => {
    if (!selectedIssue) return;
    if (decision === "REJECT" && verifyRemarks.trim().length < 5) {
      onNotify("error", "A rejection reason (at least 5 characters) is required.");
      return;
    }
    setVerifying(true);
    try {
      const updated = await verifyResolution(
        selectedIssue.issueId,
        decision,
        verifyRemarks.trim()
      );
      setIssues((prev) =>
        prev.map((item) => (item.issueId === updated.issueId ? updated : item))
      );
      setStats(await fetchDashboardStats());
      setVerifyRemarks("");
      onNotify(
        "success",
        decision === "APPROVE"
          ? `${updated.issueId} verified & marked Resolved.`
          : `${updated.issueId} rejected and returned to In Progress.`
      );
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setVerifying(false);
    }
  };

  const resetFilters = () => {
    setCategoryFilter("all");
    setSeverityFilter("all");
    setStatusFilter("all");
    setAreaFilter("");
    setDateFrom("");
    setDateTo("");
    setSearchQuery("");
  };

  // RBAC guard view for signed-out or Citizen users
  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#07111F]">
        <Loader2 className="h-8 w-8 animate-spin text-[#14D8C5]" />
      </div>
    );
  }

  if (!user || user.role !== "authority") {
    return (
      <CinematicPageBackground
        imageSrc="/images/bg-digital-map.png"
        overlayClass="bg-gradient-to-b from-[#07111F]/90 via-[#07111F]/88 to-[#07111F]/95"
        fixed
        className="flex min-h-screen items-center justify-center px-5"
      >
        <GlassPanel accentLine="high" className="w-full max-w-lg p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[#EF5350]/40 bg-[#EF5350]/12 text-[#EF5350]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#F5F7FA]">
            Municipal Authority Access Required
          </h1>
          <p className="mt-2 text-sm text-[#9BAEC2]">
            {user
              ? `Signed in as Citizen (${user.email}). Citizens cannot access municipal authority queues or approve resolutions.`
              : "Please sign in with an authorized municipal authority account to access the command center."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <PrimaryButton to="/login">Sign In as Authority</PrimaryButton>
            {user && <SecondaryButton to="/track">Track My Complaints</SecondaryButton>}
            <SecondaryButton to="/">Home</SecondaryButton>
          </div>
        </GlassPanel>
      </CinematicPageBackground>
    );
  }

  const jumpTo = (id: string) => {
    setSidebarOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between border-r border-white/[0.08] bg-[#0B192B]/94 p-5 backdrop-blur-xl">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" aria-label="CivicSight Home">
            <BrandLogo size="sm" showTagline />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-[#9BAEC2] hover:bg-white/10 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <GeminiEngineTelemetry variant="sidebar" health={health} />

        <nav className="space-y-1 text-sm" aria-label="Command Center Navigation">
          <button
            type="button"
            onClick={() => jumpTo("overview")}
            className="flex w-full items-center gap-2.5 rounded-lg bg-[#14D8C5]/12 px-3 py-2 text-left font-medium text-[#14D8C5] ring-1 ring-inset ring-[#14D8C5]/25"
          >
            <LayoutDashboard className="h-4 w-4" />
            Overview
          </button>
          <button
            type="button"
            onClick={() => jumpTo("city-map")}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left font-medium text-[#9BAEC2] hover:bg-white/[0.05] hover:text-[#F5F7FA]"
          >
            <MapPin className="h-4 w-4" />
            Geospatial Map
          </button>
          <button
            type="button"
            onClick={() => jumpTo("complaints-log")}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left font-medium text-[#9BAEC2] hover:bg-white/[0.05] hover:text-[#F5F7FA]"
          >
            <ClipboardList className="h-4 w-4" />
            Complaints Queue
          </button>
          <button
            type="button"
            onClick={() => jumpTo("analytics")}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left font-medium text-[#9BAEC2] hover:bg-white/[0.05] hover:text-[#F5F7FA]"
          >
            <BarChart3 className="h-4 w-4" />
            Analytics
          </button>

          <div className="px-2.5 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5B728A]">
            Links
          </div>
          <Link to="/track" className="flex items-center gap-2.5 rounded-lg px-3 py-2 font-medium text-[#9BAEC2] hover:bg-white/[0.05] hover:text-[#F5F7FA]">
            <ShieldCheck className="h-4 w-4 text-[#39A9FF]" />
            Track Portal
          </Link>
          <Link to="/report" className="flex items-center gap-2.5 rounded-lg px-3 py-2 font-medium text-[#9BAEC2] hover:bg-white/[0.05] hover:text-[#F5F7FA]">
            <Camera className="h-4 w-4 text-[#14D8C5]" />
            Report Portal
          </Link>
          <Link to="/how-it-works" className="flex items-center gap-2.5 rounded-lg px-3 py-2 font-medium text-[#9BAEC2] hover:bg-white/[0.05] hover:text-[#F5F7FA]">
            <Sparkles className="h-4 w-4" />
            How It Works
          </Link>
          <Link to="/" className="flex items-center gap-2.5 rounded-lg px-3 py-2 font-medium text-[#9BAEC2] hover:bg-white/[0.05] hover:text-[#F5F7FA]">
            <Home className="h-4 w-4" />
            Home
          </Link>
        </nav>
      </div>

      <div className="border-t border-white/[0.07] pt-4 text-xs">
        <div className="truncate font-semibold text-[#F5F7FA]">{user.displayName}</div>
        <div className="truncate font-mono text-[10px] text-[#39A9FF]">
          {user.department || "Municipal Authority"}
        </div>
        <Link
          to="/login"
          className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#9BAEC2] hover:text-[#14D8C5]"
        >
          <LogIn className="h-3 w-3" />
          Switch Account
        </Link>
      </div>
    </div>
  );

  const sc = stats?.statusCounts ?? {};

  return (
    <CinematicPageBackground
      imageSrc="/images/bg-digital-map.png"
      overlayClass="bg-gradient-to-b from-[#07111F]/90 via-[#07111F]/88 to-[#07111F]/95"
      blurClass="blur-[2.5px] scale-[1.03]"
      glowVariant="subtle"
      fixed
      className="min-h-screen text-[#F5F7FA]"
    >
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">{sidebarContent}</aside>
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/65 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 h-full w-64">{sidebarContent}</aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="glass-nav sticky top-0 z-30 flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#101F33] text-[#F5F7FA] lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h1 className="font-display text-base font-bold text-[#F5F7FA] sm:text-lg leading-none">
                Municipal Authority Command Center
              </h1>
              <p className="mt-0.5 hidden text-[11px] text-[#9BAEC2] sm:block">
                Verified complaint triage, repair evidence capture &amp; resolution approval
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <NotificationBell />
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#101F33] px-3 py-2 text-xs font-semibold text-[#F5F7FA] hover:border-[#14D8C5]/40"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#14D8C5] ${loading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          {/* 8-Metric Overview KPIs */}
          <section id="overview" className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
            {[
              { label: "Total", value: stats?.totalIssues ?? 0, accent: "text-[#F5F7FA]" },
              { label: "New / AI", value: (sc["Submitted"] ?? 0) + (sc["AI Verified"] ?? 0), accent: "text-[#14D8C5]" },
              { label: "Under Review", value: sc["Under Review"] ?? 0, accent: "text-sky-300" },
              { label: "Assigned", value: sc["Assigned"] ?? 0, accent: "text-indigo-300" },
              { label: "In Progress", value: sc["In Progress"] ?? 0, accent: "text-[#F5A623]" },
              { label: "Res. Submitted", value: sc["Resolution Submitted"] ?? 0, accent: "text-purple-300" },
              { label: "Resolved", value: sc["Resolved"] ?? 0, accent: "text-emerald-300" },
              { label: "High Active", value: stats?.activeHighSeverity ?? 0, accent: "text-[#EF5350]" },
            ].map((kpi) => (
              <GlassPanel key={kpi.label} className="p-3.5">
                <div className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#9BAEC2]">
                  {kpi.label}
                </div>
                <div className={`font-display mt-1.5 text-2xl font-bold tabular-nums ${kpi.accent}`}>
                  {kpi.value}
                </div>
              </GlassPanel>
            ))}
          </section>

          {/* Multi-Model Gemini Engine Telemetry */}
          <GeminiEngineTelemetry
            variant="panel"
            health={health}
            onProbed={(aiEngine) =>
              setHealth((prev) => (prev ? { ...prev, aiEngine } : prev))
            }
            onNotify={onNotify}
          />

          {/* Filters */}
          <GlassPanel className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-7">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E849C]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, area, officer..."
                className="w-full rounded-lg border border-white/[0.1] bg-[#0B192B] py-2 pl-9 pr-3 text-xs text-[#F5F7FA] placeholder:text-[#6E849C]"
              />
            </div>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="rounded-lg border border-white/[0.1] bg-[#0B192B] px-2.5 py-2 text-xs text-[#F5F7FA]">
              <option value="all">All Categories</option>
              {ISSUE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} className="rounded-lg border border-white/[0.1] bg-[#0B192B] px-2.5 py-2 text-xs text-[#F5F7FA]">
              <option value="all">All Severities</option>
              {SEVERITY_LEVELS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-white/[0.1] bg-[#0B192B] px-2.5 py-2 text-xs text-[#F5F7FA]">
              <option value="all">All Statuses</option>
              {ISSUE_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
            <input
              type="text"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              placeholder="Area / Ward"
              className="rounded-lg border border-white/[0.1] bg-[#0B192B] px-2.5 py-2 text-xs text-[#F5F7FA] placeholder:text-[#6E849C]"
            />
            <div className="flex gap-1.5">
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-1/2 rounded-lg border border-white/[0.1] bg-[#0B192B] px-1.5 py-2 text-[10px] text-[#F5F7FA]" />
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-1/2 rounded-lg border border-white/[0.1] bg-[#0B192B] px-1.5 py-2 text-[10px] text-[#F5F7FA]" />
            </div>
            <div className="flex justify-end sm:col-span-2 lg:col-span-7">
              <button type="button" onClick={resetFilters} className="text-xs font-semibold text-[#14D8C5] hover:underline">
                Reset All Filters
              </button>
            </div>
          </GlassPanel>

          {error && (
            <div className="rounded-xl border border-[#EF5350]/40 bg-[#EF5350]/10 p-4 text-sm text-[#FFD7D6]">
              {error}
            </div>
          )}

          {/* Interactive Map + Authority Action Panel */}
          <section id="city-map" className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <GlassPanel accentLine="teal" className="p-5 xl:col-span-7">
              <h2 className="font-display mb-3 flex items-center gap-2 text-sm font-bold text-[#F5F7FA]">
                <MapPin className="h-4 w-4 text-[#14D8C5]" />
                Geospatial Complaint Map ({issues.length})
              </h2>
              <IssuesMap
                mode="dashboard"
                issues={issues}
                selectedIssueId={selectedIssue?.issueId ?? null}
                onSelectIssue={(i) => setSelectedIssueId(i.issueId)}
                focusCenter={focusCenter}
                heightClass="h-[460px]"
              />
            </GlassPanel>

            {/* Detail & Action Panel */}
            <GlassPanel accentLine="blue" className="flex flex-col gap-4 p-5 xl:col-span-5">
              <h2 className="font-display text-sm font-bold text-[#F5F7FA]">
                Complaint Detail &amp; Authority Actions
              </h2>
              {selectedIssue ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <img
                      src={resolveMediaUrl(selectedIssue.imageUrl)}
                      alt={selectedIssue.category}
                      className="h-20 w-24 shrink-0 rounded-lg border border-white/10 object-cover"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-[#14D8C5]">
                          {selectedIssue.issueId}
                        </span>
                        <StatusBadge status={selectedIssue.status} />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <CategoryBadge category={selectedIssue.category} />
                        <SeverityBadge severity={selectedIssue.severity} />
                        <VerificationBadge state={selectedIssue.verificationState} />
                      </div>
                      <div className="font-mono text-[10px] text-[#9BAEC2]">
                        {selectedIssue.areaName} · {selectedIssue.latitude.toFixed(5)}, {selectedIssue.longitude.toFixed(5)}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-[#C7D4E2]">
                    {selectedIssue.description}
                  </p>

                  {/* Status & Assignment Form (NO direct Resolved option!) */}
                  <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#0B192B]/85 p-3.5">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <select
                        value={actionStatus}
                        onChange={(e) => setActionStatus(e.target.value as IssueStatus)}
                        className="rounded-lg border border-white/[0.12] bg-[#07111F] px-2.5 py-1.5 text-xs text-[#F5F7FA]"
                      >
                        {AUTHORITY_DIRECT_STATUSES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>

                      <select
                        value={assignAuthId}
                        onChange={(e) => setAssignAuthId(e.target.value)}
                        className="rounded-lg border border-white/[0.12] bg-[#07111F] px-2.5 py-1.5 text-xs text-[#F5F7FA]"
                      >
                        <option value="">Keep / Unassigned</option>
                        {authorities.map((a) => (
                          <option key={a.userId} value={a.userId}>
                            {a.displayName}
                          </option>
                        ))}
                      </select>
                    </div>

                    <input
                      type="text"
                      value={publicRemarks}
                      onChange={(e) => setPublicRemarks(e.target.value)}
                      placeholder="Public update remark (visible to citizen)..."
                      className="w-full rounded-lg border border-white/[0.1] bg-[#07111F] px-2.5 py-1.5 text-xs text-[#F5F7FA] placeholder:text-[#6E849C]"
                    />
                    <input
                      type="text"
                      value={internalRemarks}
                      onChange={(e) => setInternalRemarks(e.target.value)}
                      placeholder="Internal authority remark (hidden from citizen)..."
                      className="w-full rounded-lg border border-[#F5A623]/25 bg-[#07111F] px-2.5 py-1.5 text-xs text-[#FCD48B] placeholder:text-[#8E7748]"
                    />

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleApplyAction()}
                        disabled={updatingStatus}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#39A9FF]/20 px-3 py-2 text-xs font-semibold text-[#7DC7FF] ring-1 ring-inset ring-[#39A9FF]/40 hover:bg-[#39A9FF]/30 disabled:opacity-60"
                      >
                        {updatingStatus ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save Update"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setAfterEvidence(null);
                          setCompletionRemarks("");
                          setShowResModal(true);
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#14D8C5] px-3 py-2 text-xs font-bold text-[#07111F] hover:bg-[#3CE4D4]"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Submit Resolution Evidence
                      </button>
                    </div>
                  </div>

                  {/* Resolution Verification Gate when status == Resolution Submitted */}
                  {selectedIssue.status === "Resolution Submitted" && selectedIssue.resolutionEvidence && (
                    <div className="space-y-3 rounded-xl border border-purple-400/35 bg-purple-400/10 p-3.5">
                      <div className="flex items-center justify-between text-xs font-bold text-purple-200">
                        <span>Resolution Verification Pending</span>
                        <span className="font-mono text-[10px]">
                          {selectedIssue.resolutionEvidence.distanceFromOriginalMeters ?? "?"}m away
                        </span>
                      </div>
                      <BeforeAfterComparison issue={selectedIssue} />
                      <input
                        type="text"
                        value={verifyRemarks}
                        onChange={(e) => setVerifyRemarks(e.target.value)}
                        placeholder="Verification note (required if rejecting)..."
                        className="w-full rounded-lg border border-white/[0.15] bg-[#07111F] px-2.5 py-1.5 text-xs text-[#F5F7FA]"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void handleVerifyDecision("APPROVE")}
                          disabled={verifying}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-[#07111F] hover:bg-emerald-400 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          APPROVE RESOLUTION
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleVerifyDecision("REJECT")}
                          disabled={verifying}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#EF5350] px-3 py-2 text-xs font-bold text-white hover:bg-[#f16865] disabled:opacity-60"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          REJECT RESOLUTION
                        </button>
                      </div>
                    </div>
                  )}

                  <Link
                    to={`/issues/${selectedIssue.issueId}`}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#101F33] px-3 py-2 text-xs font-semibold text-[#F5F7FA] hover:border-[#14D8C5]/45"
                  >
                    Open Full Investigation &amp; Before/After View
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-[#6E849C]">
                  Select a complaint marker or table row.
                </div>
              )}
            </GlassPanel>
          </section>

          {/* Complaints Management Table */}
          <section id="complaints-log">
            <GlassPanel className="bg-[#0B192B]/90">
              <div className="border-b border-white/[0.08] px-5 py-4">
                <h2 className="font-display text-sm font-bold text-[#F5F7FA]">
                  Complaint Management Queue ({issues.length})
                </h2>
              </div>
              {loading ? (
                <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-[#14D8C5]" /></div>
              ) : issues.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#9BAEC2]">No matching complaints found.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-white/[0.06] text-left text-xs">
                    <thead className="bg-[#07111F]/90 text-[10px] font-semibold uppercase tracking-wider text-[#6E849C]">
                      <tr>
                        <th className="px-4 py-3">Complaint ID</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Severity</th>
                        <th className="px-4 py-3">Location</th>
                        <th className="px-4 py-3">Submitted</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Assigned Authority</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {issues.map((item) => (
                        <tr
                          key={item.issueId}
                          onClick={() => {
                            setSelectedIssueId(item.issueId);
                            setFocusCenter({ lat: item.latitude, lng: item.longitude, zoom: 15 });
                          }}
                          className={`cursor-pointer ${
                            selectedIssue?.issueId === item.issueId ? "bg-[#14D8C5]/10" : "hover:bg-white/[0.03]"
                          }`}
                        >
                          <td className="px-4 py-3 font-mono font-semibold text-[#14D8C5]">{item.issueId}</td>
                          <td className="px-4 py-3"><CategoryBadge category={item.category} /></td>
                          <td className="px-4 py-3"><SeverityBadge severity={item.severity} /></td>
                          <td className="px-4 py-3 text-[#C7D4E2]">{item.areaName}</td>
                          <td className="px-4 py-3 font-mono text-[#6E849C]">{new Date(item.createdAt).toLocaleDateString()}</td>
                          <td className="px-4 py-3"><StatusBadge status={item.status} /></td>
                          <td className="px-4 py-3 text-[#9BAEC2]">{item.assignedAuthorityName || "Unassigned"}</td>
                          <td className="px-4 py-3 text-right">
                            <Link
                              to={`/issues/${item.issueId}`}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 font-semibold text-[#14D8C5] hover:underline"
                            >
                              Inspect <ExternalLink className="h-3 w-3" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </GlassPanel>
          </section>

          {/* Analytics Row */}
          <section id="analytics" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <GlassPanel className="p-5">
              <h2 className="font-display mb-4 text-sm font-bold text-[#F5F7FA]">Category Breakdown</h2>
              <div className="space-y-2.5">
                {(stats?.categoryBreakdown ?? []).map((item) => (
                  <div key={item.category}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="capitalize text-[#C7D4E2]">{item.category}</span>
                      <span className="font-mono text-[#F5F7FA]">{item.count} ({item.percentage}%)</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#07111F]">
                      <div className="h-full rounded-full bg-gradient-to-r from-[#14D8C5] to-[#39A9FF]" style={{ width: `${item.percentage}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </GlassPanel>

            <GlassPanel className="p-5">
              <h2 className="font-display mb-4 text-sm font-bold text-[#F5F7FA]">Area-wise Distribution</h2>
              <div className="space-y-2">
                {(stats?.areaDistribution ?? []).map((area) => (
                  <button
                    key={area.areaName}
                    type="button"
                    onClick={() => setFocusCenter({ lat: area.latitude, lng: area.longitude, zoom: 14 })}
                    className="flex w-full items-center justify-between rounded-lg border border-white/[0.06] bg-[#0B192B]/80 px-3.5 py-2.5 text-left text-xs hover:border-[#14D8C5]/40"
                  >
                    <span className="font-semibold text-[#F5F7FA]">{area.areaName}</span>
                    <span className="font-mono text-[#9BAEC2]">
                      {area.count} total {area.highSeverityCount > 0 ? `· ${area.highSeverityCount} high` : ""}
                    </span>
                  </button>
                ))}
              </div>
            </GlassPanel>
          </section>
        </main>
      </div>

      {/* Live Authority Resolution Evidence Modal */}
      {showResModal && selectedIssue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm overflow-y-auto">
          <GlassPanel accentLine="teal" className="my-8 w-full max-w-3xl p-6 space-y-5 bg-[#0B192B]">
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#F5F7FA]">
                  Submit Resolution Evidence — {selectedIssue.issueId}
                </h3>
                <p className="text-xs text-[#9BAEC2]">
                  Capture a live after-repair photo at the complaint site. Backend records SHA-256 hash and checks proximity to original coordinates.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowResModal(false)}
                className="rounded-lg p-1.5 text-[#9BAEC2] hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
              <div className="md:col-span-4 space-y-2">
                <div className="font-mono text-[10px] font-semibold uppercase text-[#FF8A88]">
                  Before Repair (Original)
                </div>
                <img
                  src={resolveMediaUrl(selectedIssue.imageUrl)}
                  alt="Before repair"
                  className="aspect-video w-full rounded-lg border border-white/10 object-cover"
                />
                <div className="font-mono text-[10px] text-[#9BAEC2]">
                  {selectedIssue.latitude.toFixed(6)}, {selectedIssue.longitude.toFixed(6)}
                </div>
              </div>

              <div className="md:col-span-8">
                <CameraEvidenceCapture
                  title="Capture After-Repair Photograph"
                  description="Take a live photo showing the completed repair. Location distance against the original complaint is flagged automatically."
                  maxAccuracyMeters={health?.maxGpsAccuracyMeters ?? 50}
                  confirmed={afterEvidence}
                  onConfirm={setAfterEvidence}
                  onClear={() => setAfterEvidence(null)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-[#C7D4E2]">
                Completion Remarks *
              </label>
              <textarea
                rows={2}
                value={completionRemarks}
                onChange={(e) => setCompletionRemarks(e.target.value)}
                placeholder="Describe repair work performed, materials used, and safety check..."
                className="w-full rounded-lg border border-white/[0.12] bg-[#07111F] px-3 py-2 text-sm text-[#F5F7FA]"
              />
            </div>

            <div className="flex justify-end gap-3 border-t border-white/[0.08] pt-4">
              <SecondaryButton onClick={() => setShowResModal(false)}>Cancel</SecondaryButton>
              <PrimaryButton
                onClick={() => void handleSubmitResolution()}
                disabled={!afterEvidence || submittingRes}
              >
                {submittingRes ? <Loader2 className="h-4 w-4 animate-spin" /> : <AlertTriangle className="h-4 w-4" />}
                Submit Resolution Evidence
              </PrimaryButton>
            </div>
          </GlassPanel>
        </div>
      )}
    </CinematicPageBackground>
  );
}
