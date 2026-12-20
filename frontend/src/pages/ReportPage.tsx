import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  ExternalLink,
  Film,
  Loader2,
  Lock,
  Radio,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { analyzeIssueEvidence, fetchHealth, submitIssue } from "../api/client";
import type { AnalyzeResponse, IssueRecord, LocationSource } from "../types/issue";
import { CategoryBadge, SeverityBadge, VerificationBadge } from "../components/Badges";
import { LocationPicker, type LocationValue } from "../components/LocationPicker";
import { VoiceInput } from "../components/VoiceInput";
import { IssuesMap } from "../components/IssuesMap";
import {
  CameraEvidenceCapture,
  type CapturedEvidencePayload,
} from "../components/CameraEvidenceCapture";
import { LiveCivicAssistant } from "../components/LiveCivicAssistant";
import { GlassPanel, PrimaryButton, SecondaryButton } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import type { ToastMessage } from "../components/Toast";

const MAX_VIDEO_BYTES = 25 * 1024 * 1024;

export function ReportPage({
  onNotify,
}: {
  onNotify: (type: ToastMessage["type"], text: string) => void;
}) {
  const { user, loading: authLoading } = useAuth();
  const [maxAccuracyMeters, setMaxAccuracyMeters] = useState(50);
  const [captureMode, setCaptureMode] = useState<"camera" | "live">("camera");

  const [confirmedEvidence, setConfirmedEvidence] =
    useState<CapturedEvidencePayload | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [voiceDescription, setVoiceDescription] = useState("");
  const [location, setLocation] = useState<LocationValue>({
    latitude: "",
    longitude: "",
    areaName: "",
  });
  const [locationSource, setLocationSource] = useState<LocationSource>("gps");
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submittedIssue, setSubmittedIssue] = useState<IssueRecord | null>(null);
  const [copied, setCopied] = useState(false);

  const videoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchHealth()
      .then((h) => {
        if (h.maxGpsAccuracyMeters) setMaxAccuracyMeters(h.maxGpsAccuracyMeters);
      })
      .catch(() => {
        // default 50m
      });
  }, []);

  const handleEvidenceConfirmed = (payload: CapturedEvidencePayload) => {
    setConfirmedEvidence(payload);
    setCaptureMode("camera");
    setAnalysis(null);
    setAnalysisError(null);
    setSubmittedIssue(null);
    if (payload.latitude !== null && payload.longitude !== null) {
      setLocation((prev) => ({
        ...prev,
        latitude: payload.latitude!.toFixed(6),
        longitude: payload.longitude!.toFixed(6),
      }));
      setLocationSource(payload.locationSource);
      setAccuracyMeters(payload.accuracyMeters);
    }
    onNotify("success", "Live camera evidence confirmed. Ready for structured AI analysis.");
  };

  const handleEvidenceCleared = () => {
    setConfirmedEvidence(null);
    setAnalysis(null);
    setAnalysisError(null);
  };

  const handleLocationChange = (next: LocationValue) => {
    // Any manual edit to coordinates marks locationSource as manual fallback
    if (next.latitude !== location.latitude || next.longitude !== location.longitude) {
      setLocationSource("manual");
      setAccuracyMeters(null);
    }
    setLocation(next);
  };

  const handleVideoInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["video/mp4", "video/webm", "video/quicktime"].includes(file.type)) {
      onNotify("error", "Please select an MP4, WebM, or MOV video.");
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      onNotify("error", "Video must be 25 MB or smaller.");
      return;
    }
    setVideoFile(file);
  };

  const handleAnalyze = async () => {
    if (!confirmedEvidence) {
      onNotify("error", "Please capture and confirm a live camera photograph first.");
      return;
    }
    setAnalyzing(true);
    setAnalysis(null);
    setAnalysisError(null);
    try {
      const result = await analyzeIssueEvidence({
        image: confirmedEvidence.file,
        video: videoFile,
        voiceDescription,
      });
      setAnalysis(result);
      if (result.isCivicIssue) {
        onNotify(
          "success",
          `Issue classified as ${result.category} (${result.severity} severity).`
        );
      } else {
        onNotify(
          "error",
          "Image rejected: no recognizable civic infrastructure issue detected."
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "AI analysis failed.";
      setAnalysisError(message);
      onNotify("error", message);
    } finally {
      setAnalyzing(false);
    }
  };

  const parsedLat = Number.parseFloat(location.latitude);
  const parsedLng = Number.parseFloat(location.longitude);
  const hasValidCoords =
    location.latitude.trim() !== "" &&
    location.longitude.trim() !== "" &&
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180;

  const canSubmit = Boolean(
    confirmedEvidence && analysis?.isCivicIssue && hasValidCoords && !submitting
  );

  const handleSubmit = async () => {
    if (!confirmedEvidence || !analysis || !analysis.isCivicIssue) return;
    if (!hasValidCoords) {
      onNotify(
        "error",
        "GPS or manually supplied coordinates are required before submitting."
      );
      return;
    }
    setSubmitting(true);
    try {
      const record = await submitIssue({
        image: confirmedEvidence.file,
        video: videoFile,
        analysis,
        latitude: parsedLat,
        longitude: parsedLng,
        accuracyMeters,
        locationSource,
        clientCaptureTimestamp: confirmedEvidence.captureTimestamp,
        areaName: location.areaName,
        voiceDescription,
      });
      setSubmittedIssue(record);
      onNotify("success", `Complaint ${record.issueId} registered successfully.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to submit complaint.";
      onNotify("error", message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setConfirmedEvidence(null);
    setVideoFile(null);
    setVoiceDescription("");
    setLocation({ latitude: "", longitude: "", areaName: "" });
    setLocationSource("gps");
    setAccuracyMeters(null);
    setAnalysis(null);
    setAnalysisError(null);
    setSubmittedIssue(null);
    setCopied(false);
  };

  const copyComplaintId = async () => {
    if (!submittedIssue) return;
    try {
      await navigator.clipboard.writeText(submittedIssue.issueId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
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
          Sign In Required for Verified Reporting
        </h1>
        <p className="mt-2 text-sm text-[#9BAEC2]">
          CivicSight records the authenticated reporter ID, capture timestamp, GPS accuracy, and SHA-256 evidence hash on every complaint.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <PrimaryButton to="/login">Sign In / Register</PrimaryButton>
          <SecondaryButton to="/">Back to Home</SecondaryButton>
        </div>
      </GlassPanel>
    );
  }

  if (submittedIssue) {
    return (
      <div className="mx-auto max-w-2xl py-6 animate-fade-up">
        <GlassPanel accentLine="teal" className="shadow-2xl">
          <div className="relative overflow-hidden border-b border-white/[0.08] bg-gradient-to-br from-[#0B192B]/90 via-[#101F33]/85 to-[#0B192B]/90 px-6 py-10 text-center">
            <div className="hero-radial-glow pointer-events-none absolute inset-0" />
            <div className="relative z-10">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[#14D8C5]/45 bg-[#14D8C5]/15">
                <CheckCircle2 className="h-8 w-8 text-[#14D8C5]" />
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#F5F7FA] sm:text-3xl">
                Verified Complaint Registered
              </h1>
              <p className="mt-1.5 text-sm text-[#9BAEC2]">
                Evidence integrity hash recorded and routed for municipal review.
              </p>
            </div>
          </div>

          <div className="space-y-5 p-6 sm:p-7">
            <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-[#14D8C5]/30 bg-[#14D8C5]/8 p-4 sm:flex-row">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#14D8C5]">
                  Unique Complaint ID
                </div>
                <div className="mt-1 font-mono text-2xl font-bold text-[#F5F7FA]">
                  {submittedIssue.issueId}
                </div>
              </div>
              <button
                type="button"
                onClick={copyComplaintId}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0B192B] px-3.5 py-2 text-xs font-semibold text-[#F5F7FA] hover:border-[#14D8C5]/45"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#14D8C5]" /> : <ClipboardCopy className="h-3.5 w-3.5 text-[#9BAEC2]" />}
                {copied ? "Copied" : "Copy ID"}
              </button>
            </div>

            {submittedIssue.duplicateOf && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#F5A623]/35 bg-[#F5A623]/10 p-3.5 text-sm text-[#FCD48B]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F5A623]" />
                <div>
                  <span className="font-semibold">Possible duplicate detected:</span> Nearby open complaint{" "}
                  <Link to={`/track?id=${submittedIssue.duplicateOf}`} className="font-mono font-semibold underline">
                    {submittedIssue.duplicateOf}
                  </Link>
                  .
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div className="rounded-xl border border-white/[0.08] bg-[#0B192B]/85 p-3">
                <div className="text-[10px] text-[#6E849C]">Category</div>
                <div className="mt-1.5"><CategoryBadge category={submittedIssue.category} /></div>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#0B192B]/85 p-3">
                <div className="text-[10px] text-[#6E849C]">Severity</div>
                <div className="mt-1.5"><SeverityBadge severity={submittedIssue.severity} /></div>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#0B192B]/85 p-3">
                <div className="text-[10px] text-[#6E849C]">Verification</div>
                <div className="mt-1.5"><VerificationBadge state={submittedIssue.verificationState} /></div>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#0B192B]/85 p-3">
                <div className="text-[10px] text-[#6E849C]">Evidence ID</div>
                <div className="mt-1.5 font-mono text-[11px] text-[#14D8C5]">
                  {submittedIssue.originalEvidence?.evidenceId ?? "—"}
                </div>
              </div>
            </div>

            {submittedIssue.originalEvidence?.sha256 && (
              <div className="rounded-xl border border-white/[0.08] bg-[#07111F]/90 p-3.5 text-[11px]">
                <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#14D8C5]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  SHA-256 Image Integrity Hash (Stored Bytes)
                </div>
                <div className="break-all font-mono text-[10px] text-[#9BAEC2]">
                  {submittedIssue.originalEvidence.sha256}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <PrimaryButton to={`/track?id=${submittedIssue.issueId}`} className="flex-1 py-3">
                Track Complaint
                <ExternalLink className="h-4 w-4" />
              </PrimaryButton>
              <SecondaryButton to={`/issues/${submittedIssue.issueId}`} className="flex-1 py-3">
                Full Details
              </SecondaryButton>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 px-4 py-3 text-sm font-medium text-[#9BAEC2] hover:border-white/25 hover:text-[#F5F7FA]"
              >
                <RotateCcw className="h-4 w-4" />
                Report Another
              </button>
            </div>
          </div>
        </GlassPanel>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <GlassPanel accentLine="teal" className="px-6 py-6 sm:px-8">
        <div className="hero-radial-glow pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#14D8C5]/30 bg-[#14D8C5]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#14D8C5]">
              <Sparkles className="h-3.5 w-3.5" />
              Verified Citizen Reporting
            </div>
            <h1 className="font-display mt-3 text-2xl font-bold tracking-tight text-[#F5F7FA] sm:text-3xl">
              Capture &amp; Verify a Civic Issue
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[#9BAEC2]">
              Live camera capture only — ordinary gallery uploads are disabled to record capture timestamp, GPS accuracy, and backend SHA-256 hash.
            </p>
          </div>
        </div>
      </GlassPanel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left column: Camera Capture, Optional Video, Voice & Location */}
        <div className="space-y-6 lg:col-span-7">
          <GlassPanel className="p-5 sm:p-6">
            {/* Capture Mode Switcher */}
            <div className="mb-5 grid grid-cols-1 gap-2 rounded-lg border border-white/[0.1] bg-[#07111F]/80 p-1 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setCaptureMode("camera")}
                className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                  captureMode === "camera"
                    ? "bg-[#14D8C5]/18 text-[#14D8C5] ring-1 ring-inset ring-[#14D8C5]/35"
                    : "text-[#9BAEC2] hover:text-[#F5F7FA]"
                }`}
              >
                Standard Verified Camera
              </button>
              <button
                type="button"
                onClick={() => setCaptureMode("live")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                  captureMode === "live"
                    ? "bg-[#39A9FF]/20 text-[#7DC7FF] ring-1 ring-inset ring-[#39A9FF]/35"
                    : "text-[#9BAEC2] hover:text-[#F5F7FA]"
                }`}
              >
                <Radio className="h-3.5 w-3.5" />
                Live Civic Assistant (Gemini Live)
              </button>
            </div>

            {captureMode === "live" ? (
              <LiveCivicAssistant
                maxAccuracyMeters={maxAccuracyMeters}
                onCaptureForOfficialAnalysis={handleEvidenceConfirmed}
                onNotify={onNotify}
              />
            ) : (
              <CameraEvidenceCapture
                title="1. Capture Civic Evidence"
                maxAccuracyMeters={maxAccuracyMeters}
                confirmed={confirmedEvidence}
                onConfirm={handleEvidenceConfirmed}
                onClear={handleEvidenceCleared}
              />
            )}

            {/* Supplementary Video Evidence */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0B192B]/80 px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#101F33] text-[#39A9FF]">
                  <Film className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#F5F7FA]">
                    Supplementary Video Context (optional)
                  </div>
                  <div className="font-mono text-[11px] text-[#6E849C]">
                    {videoFile
                      ? `${videoFile.name} (${(videoFile.size / (1024 * 1024)).toFixed(1)} MB)`
                      : "MP4, WebM, or MOV up to 25 MB"}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {videoFile && (
                  <button
                    type="button"
                    onClick={() => setVideoFile(null)}
                    className="text-xs font-medium text-[#FF8A88] hover:underline"
                  >
                    Remove
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="rounded-lg border border-white/15 bg-[#101F33] px-3 py-1.5 text-xs font-semibold text-[#F5F7FA] hover:border-[#14D8C5]/40"
                >
                  {videoFile ? "Change Video" : "Add Video"}
                </button>
              </div>
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                className="hidden"
                onChange={handleVideoInput}
              />
            </div>
          </GlassPanel>

          <GlassPanel className="space-y-6 p-5 sm:p-6">
            <div>
              <h2 className="font-display mb-3 text-base font-bold text-[#F5F7FA]">
                2. Voice Description
              </h2>
              <VoiceInput value={voiceDescription} onChange={setVoiceDescription} />
            </div>

            <div className="border-t border-white/[0.08] pt-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[#F5F7FA]">
                  3. Location Verification
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                    locationSource === "manual"
                      ? "bg-[#39A9FF]/15 text-[#7DC7FF] ring-1 ring-inset ring-[#39A9FF]/35"
                      : accuracyMeters !== null && accuracyMeters <= maxAccuracyMeters
                        ? "bg-[#14D8C5]/15 text-[#5EEAD4] ring-1 ring-inset ring-[#14D8C5]/35"
                        : "bg-[#F5A623]/15 text-[#FCD48B] ring-1 ring-inset ring-[#F5A623]/35"
                  }`}
                >
                  {locationSource === "manual"
                    ? "Manually Supplied"
                    : accuracyMeters !== null
                      ? `GPS ±${accuracyMeters}m`
                      : "Pending GPS"}
                </span>
              </div>

              <LocationPicker
                value={location}
                onChange={handleLocationChange}
                mapSlot={
                  <div className="space-y-1.5 pt-1">
                    <div className="text-xs font-medium text-[#9BAEC2]">
                      Accessibility fallback — clicking the map marks coordinates as manually supplied:
                    </div>
                    <IssuesMap
                      mode="picker"
                      pickedLocation={
                        hasValidCoords ? { lat: parsedLat, lng: parsedLng } : null
                      }
                      onPickLocation={(lat, lng) => {
                        setLocationSource("manual");
                        setAccuracyMeters(null);
                        setLocation((prev) => ({
                          ...prev,
                          latitude: lat.toFixed(6),
                          longitude: lng.toFixed(6),
                        }));
                      }}
                      heightClass="h-56"
                    />
                  </div>
                }
              />
            </div>
          </GlassPanel>
        </div>

        {/* Right column: Gemini Verification & Submit */}
        <div className="lg:col-span-5">
          <GlassPanel accentLine="blue" className="sticky top-24 space-y-5 p-5 sm:p-6">
            <div>
              <h2 className="font-display text-base font-bold text-[#F5F7FA]">
                4. Gemini AI Verification &amp; Submit
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#9BAEC2]">
                Confirm live camera evidence first, then analyze with Gemini before filing.
              </p>
            </div>

            <button
              type="button"
              onClick={handleAnalyze}
              disabled={!confirmedEvidence || analyzing}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#14D8C5] px-4 py-3.5 text-sm font-bold text-[#07111F] transition-all hover:bg-[#3CE4D4] disabled:cursor-not-allowed disabled:bg-[#1E3552] disabled:text-[#6E849C]"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing Issue with Gemini...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Analyze Issue
                </>
              )}
            </button>

            {analysisError && !analyzing && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#EF5350]/40 bg-[#EF5350]/10 p-4 text-sm text-[#FFD7D6]">
                <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#EF5350]" />
                <div>
                  <div className="font-semibold">Analysis Error</div>
                  <p className="mt-0.5 text-xs text-[#FFB3B2]">{analysisError}</p>
                </div>
              </div>
            )}

            {analysis && !analysis.isCivicIssue && (
              <div className="space-y-2 rounded-xl border border-[#EF5350]/40 bg-[#EF5350]/10 p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-[#FF8A88]">
                  <XCircle className="h-5 w-5 text-[#EF5350]" />
                  Not a Recognizable Civic Issue
                </div>
                <p className="text-xs leading-relaxed text-[#FFD7D6]">
                  {analysis.rejectionReason ||
                    "The captured image does not depict a genuine public infrastructure issue."}
                </p>
              </div>
            )}

            {analysis && analysis.isCivicIssue && (
              <div className="space-y-4 rounded-xl border border-[#14D8C5]/30 bg-[#0B192B]/90 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CategoryBadge category={analysis.category} />
                    <SeverityBadge severity={analysis.severity} size="md" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#14D8C5]">
                    {Math.round(analysis.confidence * 100)}% conf.
                  </span>
                </div>

                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6E849C]">
                    Factual Description
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-[#F5F7FA]">
                    {analysis.description}
                  </p>
                </div>

                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6E849C]">
                    Severity Reasoning
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#C7D4E2]">
                    {analysis.severityReasoning}
                  </p>
                </div>

                {analysis.safetyReasoning &&
                  analysis.safetyReasoning.trim() !== analysis.severityReasoning.trim() && (
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6E849C]">
                        Safety Assessment
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#C7D4E2]">
                        {analysis.safetyReasoning}
                      </p>
                    </div>
                  )}

                {analysis.recommendedAction && (
                  <div className="rounded-lg border border-[#39A9FF]/25 bg-[#39A9FF]/8 p-2.5">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7DC7FF]">
                      Recommended Action
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#DCEBFF]">
                      {analysis.recommendedAction}
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 font-mono text-[10px] text-[#6E849C]">
                  <div className="flex items-center gap-1.5">
                    <span>Model:</span>
                    <span className="text-[#14D8C5]">{analysis.aiModel}</span>
                    {analysis.fallbackUsed && (
                      <span className="rounded border border-[#F5A623]/35 bg-[#F5A623]/10 px-1.5 py-0.5 text-[9px] text-[#FCD48B]">
                        fallback
                      </span>
                    )}
                  </div>
                  {analysis.latencyMs !== null && analysis.latencyMs !== undefined && (
                    <span>{analysis.latencyMs} ms</span>
                  )}
                </div>

                {analysis.visibleEvidence.length > 0 && (
                  <ul className="flex flex-wrap gap-1.5">
                    {analysis.visibleEvidence.map((item, idx) => (
                      <li
                        key={idx}
                        className="rounded-md border border-white/[0.1] bg-[#101F33] px-2.5 py-1 text-[11px] font-medium text-[#C7D4E2]"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="space-y-2.5 border-t border-white/[0.08] pt-4">
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!canSubmit}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#39A9FF]/40 bg-[#39A9FF]/15 px-4 py-3.5 text-sm font-bold text-[#F5F7FA] transition-all hover:bg-[#39A9FF]/25 disabled:cursor-not-allowed disabled:border-white/[0.06] disabled:bg-[#101F33] disabled:text-[#5B728A]"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Submitting Complaint...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 text-[#39A9FF]" />
                    Submit Official Complaint
                  </>
                )}
              </button>
            </div>
          </GlassPanel>
        </div>
      </div>
    </div>
  );
}
