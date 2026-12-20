import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CheckCircle2,
  Loader2,
  Lock,
  MapPin,
  RotateCcw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { fetchIssues, reopenComplaint, trackComplaint } from "../api/client";
import type { IssueRecord } from "../types/issue";
import { CategoryBadge, SeverityBadge, StatusBadge, VerificationBadge } from "../components/Badges";
import { StatusTimeline } from "../components/StatusTimeline";
import { BeforeAfterComparison } from "../components/BeforeAfterComparison";
import { IssuesMap } from "../components/IssuesMap";
import { GlassPanel, PrimaryButton, SecondaryButton } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import type { ToastMessage } from "../components/Toast";

export function TrackComplaintPage({
  onNotify,
}: {
  onNotify: (type: ToastMessage["type"], text: string) => void;
}) {
  const { user, loading: authLoading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = searchParams.get("id") || "";

  const [queryId, setQueryId] = useState(initialId);
  const [tracked, setTracked] = useState<IssueRecord | null>(null);
  const [myComplaints, setMyComplaints] = useState<IssueRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [reopenReason, setReopenReason] = useState("");
  const [reopening, setReopening] = useState(false);

  const lookup = useCallback(async (id: string) => {
    const clean = id.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const record = await trackComplaint(clean);
      setTracked(record);
    } catch (err) {
      setTracked(null);
      setErrorMsg(err instanceof Error ? err.message : "Complaint not found.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    fetchIssues()
      .then((list) => setMyComplaints(list))
      .catch(() => setMyComplaints([]));
    if (initialId) {
      void lookup(initialId);
    }
  }, [user, initialId, lookup]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!queryId.trim()) return;
    setSearchParams({ id: queryId.trim().toUpperCase() });
    void lookup(queryId);
  };

  const handleReopen = async (e: FormEvent) => {
    e.preventDefault();
    if (!tracked) return;
    if (reopenReason.trim().length < 5) {
      onNotify("error", "Please explain why the issue remains unresolved (at least 5 characters).");
      return;
    }
    setReopening(true);
    try {
      const updated = await reopenComplaint(tracked.issueId, reopenReason.trim());
      setTracked(updated);
      setReopenReason("");
      onNotify("success", "Reopen request submitted for municipal authority review.");
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to submit reopen request.");
    } finally {
      setReopening(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#14D8C5]" />
      </div>
    );
  }

  if (!user) {
    return (
      <GlassPanel accentLine="teal" className="mx-auto max-w-lg p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[#14D8C5]/35 bg-[#14D8C5]/10 text-[#14D8C5]">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="font-display text-xl font-bold text-[#F5F7FA]">
          Sign In to Track Complaints
        </h1>
        <p className="mt-2 text-sm text-[#9BAEC2]">
          Complaint tracking is access-controlled so citizens only see their own reports and authorized status updates.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <PrimaryButton to="/login">Sign In</PrimaryButton>
          <SecondaryButton to="/">Home</SecondaryButton>
        </div>
      </GlassPanel>
    );
  }

  const canReopen =
    user.role === "citizen" &&
    tracked &&
    (tracked.status === "Resolved" || tracked.status === "Resolution Submitted");

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header + Search */}
      <GlassPanel accentLine="teal" className="p-6 sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#14D8C5]/30 bg-[#14D8C5]/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#14D8C5]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Complaint Tracking
            </div>
            <h1 className="font-display mt-3 text-2xl font-bold text-[#F5F7FA] sm:text-3xl">
              Track Your Civic Complaint
            </h1>
            <p className="mt-1 text-sm text-[#9BAEC2]">
              Enter your unique Complaint ID to inspect live status, timeline, and resolution evidence.
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex w-full max-w-md gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E849C]" />
              <input
                type="text"
                value={queryId}
                onChange={(e) => setQueryId(e.target.value)}
                placeholder="e.g. CS-2026-EBA65C"
                className="w-full rounded-lg border border-white/[0.14] bg-[#07111F] py-2.5 pl-9 pr-3 font-mono text-sm text-[#F5F7FA] placeholder:text-[#6E849C] focus:border-[#14D8C5] focus:outline-none"
              />
            </div>
            <PrimaryButton type="submit" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Track"}
            </PrimaryButton>
          </form>
        </div>

        {/* Quick list of own complaints */}
        {myComplaints.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/[0.08] pt-4">
            <span className="text-[11px] font-medium text-[#6E849C]">
              {user.role === "authority" ? "Recent:" : "Your Complaints:"}
            </span>
            {myComplaints.slice(0, 6).map((c) => (
              <button
                key={c.issueId}
                type="button"
                onClick={() => {
                  setQueryId(c.issueId);
                  setSearchParams({ id: c.issueId });
                  void lookup(c.issueId);
                }}
                className={`rounded-md border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                  tracked?.issueId === c.issueId
                    ? "border-[#14D8C5] bg-[#14D8C5]/15 text-[#14D8C5]"
                    : "border-white/[0.1] bg-[#07111F]/80 text-[#C7D4E2] hover:border-[#14D8C5]/40"
                }`}
              >
                {c.issueId}
              </button>
            ))}
          </div>
        )}
      </GlassPanel>

      {errorMsg && (
        <div className="rounded-xl border border-[#EF5350]/40 bg-[#EF5350]/10 p-4 text-sm text-[#FFD7D6]">
          {errorMsg}
        </div>
      )}

      {tracked && (
        <div className="space-y-6">
          {/* Resolution Status Callout Banner */}
          {tracked.status === "Resolution Submitted" && (
            <GlassPanel accentLine="blue" className="p-5">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#39A9FF]" />
                <div>
                  <h2 className="font-display text-base font-bold text-[#F5F7FA]">
                    Resolution Evidence Submitted
                  </h2>
                  <p className="mt-0.5 text-sm text-[#C7D4E2]">
                    The municipal authority has uploaded live after-repair evidence. It is currently undergoing verification before final closure.
                  </p>
                </div>
              </div>
            </GlassPanel>
          )}

          {tracked.status === "Resolved" && (
            <GlassPanel accentLine="low" className="p-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                <div>
                  <h2 className="font-display text-base font-bold text-[#F5F7FA]">
                    Your Complaint Has Been Resolved
                  </h2>
                  <p className="mt-0.5 text-sm text-[#C7D4E2]">
                    Repair evidence was inspected and approved. You may review the before-and-after comparison below or submit a reopen request if the problem persists.
                  </p>
                </div>
              </div>
            </GlassPanel>
          )}

          {/* Main Summary + Map */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <GlassPanel className="space-y-4 p-6 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xl font-bold text-[#14D8C5]">
                  {tracked.issueId}
                </span>
                <StatusBadge status={tracked.status} />
              </div>

              <div className="flex flex-wrap gap-2">
                <CategoryBadge category={tracked.category} />
                <SeverityBadge severity={tracked.severity} />
                <VerificationBadge state={tracked.verificationState} />
              </div>

              <p className="text-sm leading-relaxed text-[#F5F7FA]">
                {tracked.description}
              </p>

              <div className="grid grid-cols-1 gap-3 rounded-xl border border-white/[0.08] bg-[#0B192B]/85 p-4 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-[#6E849C]">Submitted:</span>{" "}
                  <span className="font-mono text-[#F5F7FA]">
                    {new Date(tracked.createdAt).toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-[#6E849C]">Assigned Department:</span>{" "}
                  <span className="text-[#F5F7FA]">
                    {tracked.assignedDepartment || "Pending assignment"}
                  </span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-[#6E849C]">Latest Authority Update:</span>{" "}
                  <span className="text-[#5EEAD4]">
                    {tracked.latestPublicUpdate || "Awaiting municipal review."}
                  </span>
                </div>
              </div>
            </GlassPanel>

            <GlassPanel className="space-y-3 p-5 lg:col-span-5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-[#F5F7FA]">
                  <MapPin className="h-4 w-4 text-[#14D8C5]" />
                  {tracked.areaName}
                </span>
                <span className="font-mono text-[10px] text-[#9BAEC2]">
                  {tracked.latitude.toFixed(5)}, {tracked.longitude.toFixed(5)}
                </span>
              </div>
              <IssuesMap
                mode="single"
                issues={[tracked]}
                selectedIssueId={tracked.issueId}
                heightClass="h-56"
              />
            </GlassPanel>
          </div>

          {/* 9-Status Visual Tracking Timeline */}
          <GlassPanel className="p-6">
            <h2 className="font-display mb-5 text-base font-bold text-[#F5F7FA]">
              Complaint Status Timeline
            </h2>
            <StatusTimeline
              currentStatus={tracked.status}
              history={tracked.statusHistory}
              showInternalRemarks={user.role === "authority"}
            />
          </GlassPanel>

          {/* Before & After Evidence Comparison */}
          <GlassPanel className="p-6">
            <h2 className="font-display mb-4 text-base font-bold text-[#F5F7FA]">
              Evidence Record {tracked.resolutionEvidence ? "— Before & After Repair" : ""}
            </h2>
            <BeforeAfterComparison issue={tracked} />
          </GlassPanel>

          {/* Controlled Citizen Reopen Request */}
          {canReopen && (
            <GlassPanel accentLine="medium" className="p-6">
              <h2 className="font-display flex items-center gap-2 text-base font-bold text-[#F5F7FA]">
                <RotateCcw className="h-4 w-4 text-[#F5A623]" />
                Issue Remains Unresolved? Request Reopening
              </h2>
              <p className="mt-1 text-xs text-[#9BAEC2]">
                Submitting a reopen request notifies the municipal authority for secondary review without altering historical evidence.
              </p>
              <form onSubmit={handleReopen} className="mt-4 space-y-3">
                <textarea
                  rows={2}
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  placeholder="Describe why the issue is still unresolved..."
                  className="w-full rounded-lg border border-white/[0.12] bg-[#07111F] px-3.5 py-2 text-sm text-[#F5F7FA] placeholder:text-[#6E849C] focus:border-[#F5A623] focus:outline-none"
                />
                <SecondaryButton type="submit" disabled={reopening}>
                  {reopening ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RotateCcw className="h-4 w-4 text-[#F5A623]" />
                  )}
                  Submit Reopen Request
                </SecondaryButton>
              </form>
            </GlassPanel>
          )}
        </div>
      )}
    </div>
  );
}
