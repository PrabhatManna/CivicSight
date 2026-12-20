import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Crosshair,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SwitchCamera,
  XCircle,
} from "lucide-react";
import type { LocationSource } from "../types/issue";

export interface CapturedEvidencePayload {
  file: File;
  previewUrl: string;
  captureTimestamp: string;
  latitude: number | null;
  longitude: number | null;
  accuracyMeters: number | null;
  locationSource: LocationSource;
}

export function CameraEvidenceCapture({
  title = "Capture Civic Evidence",
  description = "Take a photograph of the actual civic issue using your device camera. Location and capture details will be recorded alongside your evidence.",
  maxAccuracyMeters = 50,
  confirmed,
  onConfirm,
  onClear,
}: {
  title?: string;
  description?: string;
  maxAccuracyMeters?: number;
  confirmed: CapturedEvidencePayload | null;
  onConfirm: (payload: CapturedEvidencePayload) => void;
  onClear: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [openingCamera, setOpeningCamera] = useState(false);

  const [draftFile, setDraftFile] = useState<File | null>(null);
  const [draftPreview, setDraftPreview] = useState<string | null>(null);
  const [captureTimestamp, setCaptureTimestamp] = useState<string | null>(null);

  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [locationSource, setLocationSource] = useState<LocationSource>("gps");

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopStream();
      if (draftPreview) URL.revokeObjectURL(draftPreview);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const acquireGps = useCallback(() => {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError(
        "Browser geolocation is unavailable on this device. You may enter coordinates manually as an accessibility fallback below."
      );
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        setAccuracyMeters(Math.round(pos.coords.accuracy));
        setLocationSource("gps");
        setLocating(false);
      },
      (err) => {
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied. Enable GPS and retry acquisition for verified location metadata."
            : "Unable to acquire GPS fix. Move to an open sky view and retry."
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }, []);

  const startCamera = useCallback(
    async (mode: "environment" | "user") => {
      setCameraError(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          "Live camera capture is unavailable in this browser or context (requires HTTPS or localhost). Gallery image uploads are disabled for verified evidence."
        );
        return;
      }

      stopStream();
      setOpeningCamera(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;
        setCameraOpen(true);
        setFacingMode(mode);
        // Attach stream on next frame once <video> mounts
        requestAnimationFrame(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            void videoRef.current.play().catch(() => {
              // ignore autoplay interrupt
            });
          }
        });
        // Automatically request GPS alongside camera opening
        acquireGps();
      } catch (err) {
        const domErr = err as { name?: string };
        if (domErr?.name === "NotAllowedError" || domErr?.name === "PermissionDeniedError") {
          setCameraError(
            "Camera permission was denied. Please allow camera access in your browser settings and try again. Ordinary gallery uploads are disabled to preserve evidence integrity."
          );
        } else if (domErr?.name === "NotFoundError" || domErr?.name === "DevicesNotFoundError") {
          setCameraError(
            "No camera device was detected on this machine. Connect a camera or open CivicSight on a mobile device to capture live civic evidence."
          );
        } else {
          setCameraError(
            "Unable to start the device camera. Ensure no other app is using the camera and retry."
          );
        }
        setCameraOpen(false);
      } finally {
        setOpeningCamera(false);
      }
    },
    [acquireGps, stopStream]
  );

  const handleSwitchCamera = async () => {
    const next = facingMode === "environment" ? "user" : "environment";
    await startCamera(next);
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const ts = new Date().toISOString();

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `civic_capture_${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        if (draftPreview) URL.revokeObjectURL(draftPreview);
        setDraftFile(file);
        setDraftPreview(URL.createObjectURL(blob));
        setCaptureTimestamp(ts);
        stopStream();
        setCameraOpen(false);
        acquireGps();
      },
      "image/jpeg",
      0.92
    );
  };

  const handleRetake = async () => {
    if (draftPreview) URL.revokeObjectURL(draftPreview);
    setDraftFile(null);
    setDraftPreview(null);
    setCaptureTimestamp(null);
    onClear();
    await startCamera(facingMode);
  };

  const handleConfirm = () => {
    if (!draftFile || !draftPreview || !captureTimestamp) return;
    onConfirm({
      file: draftFile,
      previewUrl: draftPreview,
      captureTimestamp,
      latitude,
      longitude,
      accuracyMeters,
      locationSource,
    });
  };

  const accuracyInsufficient =
    locationSource === "gps" &&
    accuracyMeters !== null &&
    accuracyMeters > maxAccuracyMeters;

  const locationStatusLabel =
    latitude === null || longitude === null
      ? "Pending GPS acquisition"
      : locationSource === "manual"
        ? "Manually Supplied · Lower Verification"
        : accuracyInsufficient
          ? `Insufficient Accuracy (> ${maxAccuracyMeters}m)`
          : "Pending Server Validation";

  const activePreview = confirmed?.previewUrl ?? draftPreview;
  const activeTimestamp = confirmed?.captureTimestamp ?? captureTimestamp;
  const activeLat = confirmed ? confirmed.latitude : latitude;
  const activeLng = confirmed ? confirmed.longitude : longitude;
  const activeAcc = confirmed ? confirmed.accuracyMeters : accuracyMeters;
  const activeSrc = confirmed ? confirmed.locationSource : locationSource;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold text-[#F5F7FA]">{title}</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-[#9BAEC2]">{description}</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[#14D8C5]/30 bg-[#14D8C5]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#5EEAD4]">
          <ShieldCheck className="h-3 w-3" />
          Camera Only
        </span>
      </div>

      {/* Camera Error */}
      {cameraError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#EF5350]/40 bg-[#EF5350]/10 p-4 text-xs leading-relaxed text-[#FFD7D6]">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF5350]" />
          <div className="space-y-1">
            <div className="font-semibold">Camera Unavailable</div>
            <p>{cameraError}</p>
          </div>
        </div>
      )}

      {/* Initial State — Open Live Camera */}
      {!cameraOpen && !activePreview && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#14D8C5]/35 bg-[#0B192B]/85 px-6 py-11 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl border border-[#14D8C5]/35 bg-[#14D8C5]/12 text-[#14D8C5] shadow-[0_0_24px_-6px_rgba(20,216,197,0.5)]">
            <Camera className="h-7 w-7" />
          </div>
          <p className="font-display text-base font-semibold text-[#F5F7FA]">
            Live Camera Evidence Capture
          </p>
          <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#9BAEC2]">
            Gallery uploads and drag-and-drop image selection are disabled. Capture the issue directly on-site so timestamp, GPS accuracy, and SHA-256 hash can be recorded.
          </p>
          <button
            type="button"
            onClick={() => void startCamera("environment")}
            disabled={openingCamera}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#14D8C5] px-5 py-2.5 text-sm font-bold text-[#07111F] transition-all hover:bg-[#3CE4D4] hover:shadow-[0_0_24px_-6px_rgba(20,216,197,0.7)] disabled:opacity-60"
          >
            {openingCamera ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Opening Camera...
              </>
            ) : (
              <>
                <Camera className="h-4 w-4" />
                Open Camera
              </>
            )}
          </button>
        </div>
      )}

      {/* Live Video Preview */}
      {cameraOpen && (
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-xl border border-[#14D8C5]/40 bg-[#050C17]">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="aspect-video w-full object-cover"
            />
            <div className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-md border border-[#14D8C5]/40 bg-[#07111F]/80 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#14D8C5] backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-[#EF5350]" />
              LIVE · {facingMode === "environment" ? "REAR" : "FRONT"}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleCapturePhoto}
              className="inline-flex items-center gap-2 rounded-lg bg-[#14D8C5] px-6 py-2.5 text-sm font-bold text-[#07111F] transition-all hover:bg-[#3CE4D4]"
            >
              <Camera className="h-4 w-4" />
              Capture Photo
            </button>
            <button
              type="button"
              onClick={() => void handleSwitchCamera()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#101F33] px-4 py-2.5 text-xs font-semibold text-[#F5F7FA] hover:border-[#14D8C5]/45"
            >
              <SwitchCamera className="h-4 w-4 text-[#39A9FF]" />
              Switch Camera
            </button>
          </div>
        </div>
      )}

      {/* Captured Photo Review & Verification Metadata */}
      {activePreview && (
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-xl border border-white/[0.12] bg-[#050C17]">
            <img
              src={activePreview}
              alt="Captured civic evidence"
              className="max-h-80 w-full object-contain"
            />
            {confirmed && (
              <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-md border border-[#14D8C5]/50 bg-[#07111F]/85 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#14D8C5] backdrop-blur">
                <CheckCircle2 className="h-3.5 w-3.5" />
                EVIDENCE CONFIRMED
              </div>
            )}
          </div>

          {/* Metadata Readout */}
          <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-white/[0.08] bg-[#0B192B]/90 p-3.5 text-xs sm:grid-cols-2">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#39A9FF]" />
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[#6E849C]">
                  Location
                </div>
                <div className="font-mono text-[#F5F7FA]">
                  {activeLat !== null && activeLng !== null
                    ? `${activeLat.toFixed(6)}, ${activeLng.toFixed(6)}`
                    : locating
                      ? "Acquiring GPS..."
                      : "Not yet detected"}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Crosshair className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14D8C5]" />
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[#6E849C]">
                  GPS Accuracy
                </div>
                <div
                  className={`font-mono font-semibold ${
                    activeAcc !== null && activeAcc > maxAccuracyMeters
                      ? "text-[#F5A623]"
                      : "text-[#5EEAD4]"
                  }`}
                >
                  {activeSrc === "manual"
                    ? "Manual fallback (not GPS-verified)"
                    : activeAcc !== null
                      ? `${activeAcc} metres`
                      : "Pending"}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9BAEC2]" />
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[#6E849C]">
                  Capture Time
                </div>
                <div className="font-mono text-[11px] text-[#C7D4E2]">
                  {activeTimestamp
                    ? new Date(activeTimestamp).toLocaleString()
                    : "Recorded by device"}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14D8C5]" />
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[#6E849C]">
                  Verification Status
                </div>
                <div className="text-[11px] font-medium text-[#C7D4E2]">
                  {locationStatusLabel}
                </div>
              </div>
            </div>
          </div>

          {accuracyInsufficient && !confirmed && (
            <div className="flex items-start gap-2 rounded-lg border border-[#F5A623]/35 bg-[#F5A623]/10 p-3 text-xs text-[#FCD48B]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F5A623]" />
              <span>
                GPS accuracy ({accuracyMeters}m) exceeds the {maxAccuracyMeters}m threshold. Retry GPS acquisition outdoors before confirming for verified location status.
              </span>
            </div>
          )}

          {gpsError && (
            <div className="text-xs text-[#FCD48B]">{gpsError}</div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleRetake()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#101F33] px-3.5 py-2 text-xs font-semibold text-[#F5F7FA] hover:border-white/30"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retake
            </button>

            {!confirmed && (
              <>
                <button
                  type="button"
                  onClick={acquireGps}
                  disabled={locating}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#39A9FF]/35 bg-[#39A9FF]/12 px-3.5 py-2 text-xs font-semibold text-[#7DC7FF] hover:bg-[#39A9FF]/20 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${locating ? "animate-spin" : ""}`} />
                  {locating ? "Acquiring GPS..." : "Retry GPS"}
                </button>

                <button
                  type="button"
                  onClick={handleConfirm}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#14D8C5] px-4 py-2 text-xs font-bold text-[#07111F] hover:bg-[#3CE4D4]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Confirm Evidence
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-[#6E849C]">
        Note: Browser geolocation and SHA-256 hashing help verify metadata and stored-byte integrity, but are not cryptographic proof against physical tampering or GPS spoofing.
      </p>
    </div>
  );
}
