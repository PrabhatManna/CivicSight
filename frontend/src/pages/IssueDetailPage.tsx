import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Cpu,
  Loader2,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Volume2,
  XCircle,
} from "lucide-react";
import {
  fetchIssueById,
  reopenComplaint,
  verifyResolution,
} from "../api/client";
import type { IssueRecord } from "../types/issue";
import {
  CategoryBadge,
  SeverityBadge,
  StatusBadge,
  VerificationBadge,
} from "../components/Badges";
import { IssuesMap } from "../components/IssuesMap";
import { StatusTimeline } from "../components/StatusTimeline";
import { BeforeAfterComparison } from "../components/BeforeAfterComparison";
import { GlassPanel, PrimaryButton, SecondaryButton } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import type { ToastMessage } from "../components/Toast";

export function IssueDetailPage({
  onNotify,
}: {
  onNotify: (type: ToastMessage["type"], text: string) => void;
}) {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [issue, setIssue] = useState<IssueRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [verifyRemarks, setVerifyRemarks] = useState("");
  const [verifying, setVerifying] = useState(false);

  const [reopenReason, setReopenReason] = useState("");
  const [reopening, setReopening] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetchIssueById(id)
      .then((data) => {
        if (active) setIssue(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load issue.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleVerify = async (decision: "APPROVE" | "REJECT") => {
    if (!issue) return;
    if (decision === "REJECT" && verifyRemarks.trim().length < 5) {
      onNotify("error", "Please enter a rejection reason (at least 5 characters).");
      return;
    }
    setVerifying(true);
    try {
      const updated = await verifyResolution(issue.issueId, decision, verifyRemarks.trim());
      setIssue(updated);
      setVerifyRemarks("");
      onNotify("success", decision === "APPROVE" ? "Complaint approved & resolved." : "Resolution rejected.");
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setVerifying(false);
    }
  };

  const handleReopen = async (e: FormEvent) => {
    e.preventDefault();
    if (!issue) return;
    setReopening(true);
    try {
      const updated = await reopenComplaint(issue.issueId, reopenReason.trim());
      setIssue(updated);
      setReopenReason("");
      onNotify("success", "Reopen request submitted.");
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Reopen failed.");
    } finally {
      setReopening(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#14D8C5]" />
      </div>
    );
  }

  if (error || !issue) {
    return (
      <GlassPanel accentLine="high" className="mx-auto max-w-lg p-8 text-center">
        <h1 className="font-display text-lg font-bold text-[#F5F7FA]">
          Unable to Load Complaint
        </h1>
        <p className="mt-2 text-sm text-[#9BAEC2]">
          {error || "Complaint not found or sign-in required."}
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <PrimaryButton to="/login">Sign In</PrimaryButton>
          <SecondaryButton to="/track">Track Portal</SecondaryButton>
        </div>
      </GlassPanel>
    );
  }

  const isAuthority = user?.role === "authority";
  const canCitizenReopen =
    user?.role === "citizen" &&
    (issue.status === "Resolved" || issue.status === "Resolution Submitted");

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Link
            to={isAuthority ? "/dashboard" : "/track"}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14D8C5] hover:text-[#39A9FF]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isAuthority ? "Back to Authority Dashboard" : "Back to Complaint Tracking"}
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-2xl font-bold text-[#F5F7FA] sm:text-3xl">
              {issue.issueId}
            </h1>
            <CategoryBadge category={issue.category} />
            <SeverityBadge severity={issue.severity} size="md" />
            <StatusBadge status={issue.status} />
            <VerificationBadge state={issue.verificationState} />
          </div>
        </div>
      </div>

      {issue.duplicateOf && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#F5A623]/35 bg-[#F5A623]/10 p-4 text-sm text-[#FCD48B]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F5A623]" />
          <div>
            Flagged as a nearby duplicate of{" "}
            <Link to={`/issues/${issue.duplicateOf}`} className="font-mono font-semibold underline">
              {issue.duplicateOf}
            </Link>
            .
          </div>
        </div>
      )}

      {/* Before & After Comparison */}
      <GlassPanel accentLine="teal" className="p-6">
        <h2 className="font-display mb-4 text-base font-bold text-[#F5F7FA]">
          Evidence Record {issue.resolutionEvidence ? "— Before & After Repair" : ""}
        </h2>
        <BeforeAfterComparison issue={issue} />
      </GlassPanel>

      {/* Authority Resolution Approval Controls */}
      {isAuthority && issue.status === "Resolution Submitted" && issue.resolutionEvidence && (
        <GlassPanel accentLine="blue" className="space-y-4 p-6">
          <div className="flex items-center gap-2 text-base font-bold text-[#F5F7FA]">
            <ShieldCheck className="h-5 w-5 text-[#39A9FF]" />
            Verify Submitted Resolution Evidence
          </div>
          <input
            type="text"
            value={verifyRemarks}
            onChange={(e) => setVerifyRemarks(e.target.value)}
            placeholder="Reviewer notes (mandatory if rejecting resolution)..."
            className="w-full rounded-lg border border-white/[0.14] bg-[#07111F] px-3.5 py-2.5 text-sm text-[#F5F7FA]"
          />
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void handleVerify("APPROVE")}
              disabled={verifying}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-5 py-2.5 text-xs font-bold text-[#07111F] hover:bg-emerald-400"
            >
              <CheckCircle2 className="h-4 w-4" />
              APPROVE RESOLUTION
            </button>
            <button
              type="button"
              onClick={() => void handleVerify("REJECT")}
              disabled={verifying}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#EF5350] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#f26865]"
            >
              <XCircle className="h-4 w-4" />
              REJECT RESOLUTION
            </button>
          </div>
        </GlassPanel>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <GlassPanel className="space-y-4 p-6 lg:col-span-7">
          <h2 className="font-display text-base font-bold text-[#F5F7FA]">
            Gemini AI Analysis &amp; Location
          </h2>
          <p className="text-sm leading-relaxed text-[#F5F7FA]">{issue.description}</p>
          <p className="text-xs leading-relaxed text-[#C7D4E2]">{issue.severityReasoning}</p>

          {issue.visibleEvidence.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {issue.visibleEvidence.map((cue, i) => (
                <li key={i} className="rounded-md border border-[#14D8C5]/25 bg-[#14D8C5]/10 px-2.5 py-1 text-xs text-[#5EEAD4]">
                  {cue}
                </li>
              ))}
            </ul>
          )}

          <div className="pt-2">
            <div className="mb-2 flex items-center justify-between text-xs text-[#9BAEC2]">
              <span className="flex items-center gap-1.5 text-[#F5F7FA] font-semibold">
                <MapPin className="h-4 w-4 text-[#14D8C5]" />
                {issue.areaName}
              </span>
              <span className="font-mono">
                {issue.latitude.toFixed(6)}, {issue.longitude.toFixed(6)}
                {issue.locationAccuracy !== null ? ` (±${issue.locationAccuracy}m)` : ""}
              </span>
            </div>
            <IssuesMap
              mode="single"
              issues={[issue]}
              selectedIssueId={issue.issueId}
              heightClass="h-64"
            />
          </div>
        </GlassPanel>

        <GlassPanel className="space-y-4 p-6 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-[#F5F7FA]">
            Integrity &amp; Metadata
          </h2>
          <div className="space-y-2 text-xs text-[#9BAEC2]">
            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 text-[#6E849C]" />
              <span>Submitted: {new Date(issue.createdAt).toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-2 font-mono">
              <Cpu className="h-3.5 w-3.5 text-[#6E849C]" />
              <span>Model: {issue.aiModel} ({Math.round(issue.confidence * 100)}%)</span>
            </div>
            <div>
              Department:{" "}
              <span className="text-[#F5F7FA]">
                {issue.assignedDepartment || "Pending assignment"}
              </span>
            </div>
            <div>
              Location Source:{" "}
              <span className="font-mono text-[#14D8C5]">
                {issue.locationSource === "manual" ? "Manual Fallback" : "Browser GPS"}
              </span>
            </div>
            {issue.originalEvidence?.sha256 && (
              <div className="rounded-lg border border-white/[0.08] bg-[#07111F] p-3">
                <div className="text-[10px] font-semibold uppercase text-[#14D8C5]">
                  Original Evidence SHA-256
                </div>
                <div className="mt-1 break-all font-mono text-[10px] text-[#9BAEC2]">
                  {issue.originalEvidence.sha256}
                </div>
              </div>
            )}
          </div>

          {issue.voiceDescription && (
            <div className="border-t border-white/[0.08] pt-4">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6E849C]">
                <Volume2 className="h-3.5 w-3.5 text-[#14D8C5]" />
                Citizen Voice / Text Note
              </div>
              <p className="mt-1.5 rounded-lg border border-white/[0.07] bg-[#0B192B] p-3 text-xs italic text-[#C7D4E2]">
                "{issue.voiceDescription}"
              </p>
            </div>
          )}
        </GlassPanel>
      </div>

      {/* Status Timeline & Audit Trail */}
      <GlassPanel className="p-6">
        <h2 className="font-display mb-5 text-base font-bold text-[#F5F7FA]">
          Status Lifecycle &amp; Audit History
        </h2>
        <StatusTimeline
          currentStatus={issue.status}
          history={issue.statusHistory}
          showInternalRemarks={isAuthority}
        />
      </GlassPanel>

      {/* Citizen Reopen Request */}
      {canCitizenReopen && (
        <GlassPanel accentLine="medium" className="p-6">
          <h2 className="font-display flex items-center gap-2 text-base font-bold text-[#F5F7FA]">
            <RotateCcw className="h-4 w-4 text-[#F5A623]" />
            Request Complaint Reopening
          </h2>
          <form onSubmit={handleReopen} className="mt-3 space-y-3">
            <textarea
              rows={2}
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              placeholder="Explain why the issue remains unresolved..."
              className="w-full rounded-lg border border-white/[0.12] bg-[#07111F] px-3 py-2 text-sm text-[#F5F7FA]"
            />
            <SecondaryButton type="submit" disabled={reopening}>
              Submit Reopen Request
            </SecondaryButton>
          </form>
        </GlassPanel>
      )}
    </div>
  );
}
