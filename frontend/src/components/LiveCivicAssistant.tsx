import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  Camera,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Send,
  ShieldAlert,
  Sparkles,
  SwitchCamera,
  UserCheck,
  Volume2,
} from "lucide-react";
import { getLiveWebSocketUrl } from "../api/client";
import type { CapturedEvidencePayload } from "./CameraEvidenceCapture";
import type { ToastMessage } from "./Toast";

interface TranscriptItem {
  id: string;
  source: "user" | "model";
  text: string;
}

const SUGGESTED_QUESTIONS = [
  "What is wrong with this road?",
  "Is this an open manhole?",
  "How should I frame this evidence photo?",
];

function floatToInt16Pcm(input: Float32Array, sourceRate: number, targetRate = 16000): Int16Array {
  const ratio = sourceRate / targetRate;
  const outLength = Math.max(1, Math.floor(input.length / ratio));
  const output = new Int16Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += input[j];
      count++;
    }
    const sample = count > 0 ? sum / count : input[start] ?? 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    output[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return output;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToInt16(b64: string): Int16Array {
  const bin = atob(b64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
}

export function LiveCivicAssistant({
  maxAccuracyMeters,
  onCaptureForOfficialAnalysis,
  onNotify,
}: {
  maxAccuracyMeters: number;
  onCaptureForOfficialAnalysis: (payload: CapturedEvidencePayload) => void;
  onNotify: (type: ToastMessage["type"], text: string) => void;
}) {
  const [consented, setConsented] = useState(false);
  const [status, setStatus] = useState<"idle" | "connecting" | "connected" | "error">("idle");
  const [activeModel, setActiveModel] = useState<string | null>(null);
  const [avatarNote, setAvatarNote] = useState<string | null>(null);
  const [showAvatar, setShowAvatar] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [micEnabled, setMicEnabled] = useState(true);
  const [hasMicTrack, setHasMicTrack] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [speaking, setSpeaking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [transcripts, setTranscripts] = useState<TranscriptItem[]>([]);
  const [question, setQuestion] = useState("");
  const [capturing, setCapturing] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const nextPlayTimeRef = useRef<number>(0);
  const frameIntervalRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const micEnabledRef = useRef(true);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    micEnabledRef.current = micEnabled;
  }, [micEnabled]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcripts]);

  const stopScheduledAudio = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    activeSourcesRef.current = [];
    if (outputCtxRef.current) {
      nextPlayTimeRef.current = outputCtxRef.current.currentTime;
    }
    setSpeaking(false);
  }, []);

  const cleanupSession = useCallback(() => {
    if (frameIntervalRef.current !== null) {
      window.clearInterval(frameIntervalRef.current);
      frameIntervalRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    stopScheduledAudio();

    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: "stop" }));
        }
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    if (inputCtxRef.current) {
      void inputCtxRef.current.close().catch(() => undefined);
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      void outputCtxRef.current.close().catch(() => undefined);
      outputCtxRef.current = null;
    }
    analyserRef.current = null;

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setAudioLevel(0);
    setSpeaking(false);
  }, [stopScheduledAudio]);

  useEffect(() => {
    return () => {
      cleanupSession();
    };
  }, [cleanupSession]);

  const appendTranscript = useCallback((source: "user" | "model", chunk: string) => {
    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.source === source && last.text.length < 400) {
        const updated = [...prev];
        updated[updated.length - 1] = { ...last, text: `${last.text}${chunk}` };
        return updated;
      }
      return [
        ...prev.slice(-19),
        { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, source, text: chunk },
      ];
    });
  }, []);

  const schedulePcm24k = useCallback((b64: string) => {
    let ctx = outputCtxRef.current;
    if (!ctx) {
      ctx = new AudioContext({ sampleRate: 24000 });
      outputCtxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.connect(ctx.destination);
      analyserRef.current = analyser;
      nextPlayTimeRef.current = ctx.currentTime;
    }
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }

    const pcm = base64ToInt16(b64);
    if (pcm.length === 0) return;

    const buffer = ctx.createBuffer(1, pcm.length, 24000);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) {
      channel[i] = pcm[i] / 0x8000;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    if (analyserRef.current) {
      source.connect(analyserRef.current);
    } else {
      source.connect(ctx.destination);
    }

    const now = ctx.currentTime;
    if (nextPlayTimeRef.current < now) {
      nextPlayTimeRef.current = now + 0.04;
    }
    source.start(nextPlayTimeRef.current);
    nextPlayTimeRef.current += buffer.duration;
    activeSourcesRef.current.push(source);
    setSpeaking(true);

    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
      if (activeSourcesRef.current.length === 0) {
        setSpeaking(false);
      }
    };
  }, []);

  const startMeterLoop = useCallback(() => {
    const data = new Uint8Array(64);
    const tick = () => {
      const analyser = analyserRef.current;
      if (analyser) {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        setAudioLevel(Math.min(1, sum / (data.length * 128)));
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);
  }, []);

  const startSession = useCallback(
    async (desiredFacing: "environment" | "user" = facingMode) => {
      cleanupSession();
      setErrorMsg(null);
      setStatus("connecting");
      setTranscripts([]);

      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus("error");
        setErrorMsg("This browser does not support camera/microphone streaming (MediaDevices API).");
        return;
      }

      let stream: MediaStream;
      let micAvailable = true;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: desiredFacing, width: { ideal: 640 }, height: { ideal: 360 } },
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
      } catch {
        // Fallback: allow camera-only + text question if microphone denied/missing
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: desiredFacing, width: { ideal: 640 }, height: { ideal: 360 } },
            audio: false,
          });
          micAvailable = false;
          onNotify("error", "Microphone unavailable. Live session started in camera + text mode.");
        } catch (camErr) {
          setStatus("error");
          setErrorMsg(
            camErr instanceof Error
              ? `Camera permission denied or unavailable: ${camErr.message}`
              : "Camera permission denied or unavailable."
          );
          return;
        }
      }

      streamRef.current = stream;
      setHasMicTrack(micAvailable);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }

      const ws = new WebSocket(getLiveWebSocketUrl());
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type: string;
            model?: string;
            data?: string;
            source?: "user" | "model";
            text?: string;
            message?: string;
            reason?: string;
            avatarNote?: string;
          };
          if (msg.type === "ready") {
            setActiveModel(msg.model ?? "gemini-3.8-live");
            setAvatarNote(msg.avatarNote ?? null);
            setStatus("connected");
            startMeterLoop();

            // Stream 1 FPS compressed JPEG frames
            frameIntervalRef.current = window.setInterval(() => {
              const video = videoRef.current;
              const canvas = canvasRef.current;
              if (!video || !canvas || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
                return;
              }
              if (video.videoWidth === 0 || video.videoHeight === 0) return;
              canvas.width = 640;
              canvas.height = Math.max(180, Math.round((video.videoHeight / video.videoWidth) * 640));
              const ctx2d = canvas.getContext("2d");
              if (!ctx2d) return;
              ctx2d.drawImage(video, 0, 0, canvas.width, canvas.height);
              const dataUrl = canvas.toDataURL("image/jpeg", 0.65);
              const base64 = dataUrl.split(",")[1];
              if (base64) {
                wsRef.current.send(JSON.stringify({ type: "video", data: base64 }));
              }
            }, 1000);

            // Start 16 kHz PCM mic uplink if mic track is available
            if (micAvailable && stream.getAudioTracks().length > 0) {
              const inputCtx = new AudioContext();
              inputCtxRef.current = inputCtx;
              const source = inputCtx.createMediaStreamSource(stream);
              const processor = inputCtx.createScriptProcessor(4096, 1, 1);
              processorRef.current = processor;

              processor.onaudioprocess = (e) => {
                if (!micEnabledRef.current || ws.readyState !== WebSocket.OPEN) return;
                const channelData = e.inputBuffer.getChannelData(0);
                const pcm16 = floatToInt16Pcm(channelData, inputCtx.sampleRate, 16000);
                const bytes = new Uint8Array(pcm16.buffer);
                ws.send(JSON.stringify({ type: "audio", data: bytesToBase64(bytes) }));
              };

              source.connect(processor);
              processor.connect(inputCtx.destination);
            }
          } else if (msg.type === "audio" && msg.data) {
            schedulePcm24k(msg.data);
          } else if (msg.type === "transcript" && msg.source && msg.text) {
            appendTranscript(msg.source, msg.text);
          } else if (msg.type === "interrupted") {
            stopScheduledAudio();
          } else if (msg.type === "error") {
            setErrorMsg(msg.message || "Live Civic Assistant encountered an error.");
            setStatus("error");
          } else if (msg.type === "ended") {
            onNotify("success", msg.reason || "Live session ended.");
            cleanupSession();
            setStatus("idle");
          }
        } catch {
          // ignore malformed event
        }
      };

      ws.onerror = () => {
        setErrorMsg("WebSocket connection to CivicSight Live service failed.");
        setStatus("error");
      };

      ws.onclose = (ev) => {
        if (ev.code === 4401) {
          setErrorMsg("Authentication expired. Please sign in again.");
          setStatus("error");
        } else if (status === "connected") {
          setStatus("idle");
        }
      };
    },
    [
      appendTranscript,
      cleanupSession,
      facingMode,
      onNotify,
      schedulePcm24k,
      startMeterLoop,
      status,
      stopScheduledAudio,
    ]
  );

  const sendTextQuestion = (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: "text", text: clean }));
    appendTranscript("user", clean);
    setQuestion("");
  };

  const handleQuestionSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendTextQuestion(question);
  };

  const handleSwitchCamera = async () => {
    const next = facingMode === "environment" ? "user" : "environment";
    setFacingMode(next);
    if (status === "connected") {
      await startSession(next);
    }
  };

  const handleCaptureForOfficial = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    setCapturing(true);

    try {
      const capCanvas = document.createElement("canvas");
      capCanvas.width = video.videoWidth;
      capCanvas.height = video.videoHeight;
      const ctx = capCanvas.getContext("2d");
      if (!ctx) throw new Error("Unable to capture frame from live camera.");
      ctx.drawImage(video, 0, 0, capCanvas.width, capCanvas.height);

      const blob = await new Promise<Blob | null>((resolve) =>
        capCanvas.toBlob(resolve, "image/jpeg", 0.92)
      );
      if (!blob) throw new Error("Failed to encode captured photograph.");

      const file = new File([blob], `live_evidence_${Date.now()}.jpg`, {
        type: "image/jpeg",
      });
      const previewUrl = URL.createObjectURL(blob);
      const captureTimestamp = new Date().toISOString();

      let latitude: number | null = null;
      let longitude: number | null = null;
      let accuracyMeters: number | null = null;

      if (navigator.geolocation) {
        try {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 8000,
              maximumAge: 0,
            });
          });
          latitude = pos.coords.latitude;
          longitude = pos.coords.longitude;
          accuracyMeters = Math.round(pos.coords.accuracy);
        } catch {
          // Leave null so citizen can acquire or use manual fallback on ReportPage
        }
      }

      cleanupSession();
      setStatus("idle");
      onCaptureForOfficialAnalysis({
        file,
        previewUrl,
        captureTimestamp,
        latitude,
        longitude,
        accuracyMeters,
        locationSource: "gps",
      });
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to capture evidence.");
    } finally {
      setCapturing(false);
    }
  };

  const avatarScale = 1 + audioLevel * 0.24;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display flex items-center gap-2 text-base font-bold text-[#F5F7FA]">
            <Radio className="h-4 w-4 text-[#14D8C5]" />
            Live Civic Assistant
          </h2>
          <p className="mt-0.5 text-xs text-[#9BAEC2]">
            Stream your camera &amp; ask questions live for preliminary guidance. Official complaints still pass through structured AI analysis.
          </p>
        </div>
        {activeModel && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#14D8C5]/35 bg-[#14D8C5]/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#5EEAD4]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#14D8C5]" />
            {activeModel}
          </span>
        )}
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-[#F5A623]/30 bg-[#F5A623]/10 p-3 text-[11px] leading-relaxed text-[#FCD48B]">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F5A623]" />
        <span>
          Preliminary guidance only — live conversations do not automatically submit complaints or record audio/video on the server. Stay safe and away from traffic or open manholes.
        </span>
      </div>

      {status === "idle" || status === "error" ? (
        <div className="space-y-4 rounded-xl border border-white/[0.1] bg-[#0B192B]/85 p-5">
          {errorMsg && (
            <div className="rounded-lg border border-[#EF5350]/40 bg-[#EF5350]/12 p-3 text-xs text-[#FFD7D6]">
              {errorMsg}
            </div>
          )}

          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#C7D4E2]">
            <input
              type="checkbox"
              checked={consented}
              onChange={(e) => setConsented(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#07111F] accent-[#14D8C5]"
            />
            <span>
              I consent to stream my camera and microphone to the authenticated CivicSight backend for real-time Gemini Live guidance. No Live session recordings are saved.
            </span>
          </label>

          <button
            type="button"
            disabled={!consented}
            onClick={() => void startSession(facingMode)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#14D8C5] px-4 py-3 text-sm font-bold text-[#07111F] transition-colors hover:bg-[#3CE4D4] disabled:cursor-not-allowed disabled:bg-[#1E3552] disabled:text-[#6E849C]"
          >
            <Radio className="h-4 w-4" />
            Start Live Camera Session
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Video viewport + optional audio-reactive assistant */}
          <div className="relative overflow-hidden rounded-xl border border-[#14D8C5]/35 bg-[#07111F]">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="aspect-video w-full object-cover"
            />
            <canvas ref={canvasRef} className="hidden" />

            {status === "connecting" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#07111F]/80 backdrop-blur-sm">
                <Loader2 className="h-7 w-7 animate-spin text-[#14D8C5]" />
                <span className="font-mono text-xs text-[#C7D4E2]">
                  Connecting to Gemini Live...
                </span>
              </div>
            )}

            {/* Status & Controls Overlay */}
            <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full border border-white/15 bg-[#07111F]/80 px-3 py-1 font-mono text-[10px] font-semibold text-[#F5F7FA] backdrop-blur-md">
              <span
                className={`h-2 w-2 rounded-full ${
                  speaking ? "animate-pulse bg-[#39A9FF]" : "bg-[#14D8C5]"
                }`}
              />
              {speaking ? "Assistant Speaking" : status === "connected" ? "Live · Listening" : "Connecting"}
            </div>

            <button
              type="button"
              onClick={() => setShowAvatar((prev) => !prev)}
              className={`absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold backdrop-blur-md transition-colors ${
                showAvatar
                  ? "border-[#14D8C5]/60 bg-[#14D8C5]/20 text-[#5EEAD4]"
                  : "border-white/15 bg-[#07111F]/80 text-[#C7D4E2] hover:border-[#14D8C5]/40"
              }`}
            >
              <UserCheck className="h-3 w-3" />
              {showAvatar ? "Hide Assistant Visual" : "Assistant Visual"}
            </button>

            {/* Optional Client-Side Audio-Reactive Visual Assistant */}
            {showAvatar && (
              <div className="absolute bottom-3 right-3 flex w-44 flex-col items-center rounded-xl border border-[#14D8C5]/35 bg-[#07111F]/88 p-3 text-center backdrop-blur-md">
                <div className="relative flex h-16 w-16 items-center justify-center">
                  <span
                    className="absolute h-14 w-14 rounded-full bg-gradient-to-tr from-[#14D8C5]/35 to-[#39A9FF]/35 transition-transform duration-75"
                    style={{ transform: `scale(${avatarScale})` }}
                  />
                  <svg viewBox="0 0 64 64" className="relative h-12 w-12" aria-hidden="true">
                    <circle cx="32" cy="32" r="28" fill="#0B192B" stroke="#14D8C5" strokeWidth="1.5" />
                    <path
                      d="M32 18a7 7 0 1 1 0 14 7 7 0 0 1 0-14Zm-13 28c0-6.5 5.8-11 13-11s13 4.5 13 11"
                      fill="none"
                      stroke="#5EEAD4"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <div className="mt-1.5 flex items-center gap-1 text-[10px] font-semibold text-[#F5F7FA]">
                  <Volume2 className="h-3 w-3 text-[#14D8C5]" />
                  CivicSight Assistant
                </div>
                <div className="mt-0.5 text-[9px] leading-tight text-[#6E849C]">
                  Audio-reactive visual · {avatarNote ? "voice + transcript mode" : "live"}
                </div>
              </div>
            )}
          </div>

          {/* Live Action Bar */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!hasMicTrack}
              onClick={() => setMicEnabled((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
                micEnabled && hasMicTrack
                  ? "border-[#14D8C5]/40 bg-[#14D8C5]/12 text-[#5EEAD4]"
                  : "border-white/15 bg-[#101F33] text-[#9BAEC2]"
              }`}
            >
              {micEnabled && hasMicTrack ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
              {hasMicTrack ? (micEnabled ? "Mute Mic" : "Unmute Mic") : "No Mic"}
            </button>

            <button
              type="button"
              onClick={() => void handleSwitchCamera()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#101F33] px-3 py-2 text-xs font-semibold text-[#C7D4E2] hover:border-[#14D8C5]/40"
            >
              <SwitchCamera className="h-3.5 w-3.5" />
              Switch Camera
            </button>

            <button
              type="button"
              onClick={() => {
                cleanupSession();
                setStatus("idle");
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#EF5350]/40 bg-[#EF5350]/12 px-3 py-2 text-xs font-semibold text-[#FF8A88] hover:bg-[#EF5350]/20"
            >
              <PhoneOff className="h-3.5 w-3.5" />
              End Session
            </button>

            <button
              type="button"
              disabled={capturing}
              onClick={() => void handleCaptureForOfficial()}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-[#14D8C5] px-4 py-2 text-xs font-bold text-[#07111F] hover:bg-[#3CE4D4] disabled:opacity-60"
            >
              {capturing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
              Capture Evidence for Official Analysis
            </button>
          </div>

          <p className="text-[10px] text-[#6E849C]">
            Tip: GPS accuracy threshold is ±{maxAccuracyMeters}m. Capturing evidence ends the Live session and loads the photo for explicit structured AI verification.
          </p>

          {/* Suggested Prompts + Text Input */}
          <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#0B192B]/85 p-3.5">
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendTextQuestion(q)}
                  className="rounded-full border border-white/[0.1] bg-[#101F33] px-2.5 py-1 text-[10px] font-medium text-[#C7D4E2] hover:border-[#14D8C5]/45 hover:text-[#14D8C5]"
                >
                  {q}
                </button>
              ))}
            </div>

            <form onSubmit={handleQuestionSubmit} className="flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask the Live Civic Assistant (or just speak)..."
                className="flex-1 rounded-lg border border-white/[0.12] bg-[#07111F] px-3 py-2 text-xs text-[#F5F7FA] placeholder:text-[#6E849C] focus:border-[#14D8C5] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!question.trim() || status !== "connected"}
                className="inline-flex items-center justify-center rounded-lg bg-[#39A9FF]/20 px-3 text-[#7DC7FF] ring-1 ring-inset ring-[#39A9FF]/35 hover:bg-[#39A9FF]/30 disabled:opacity-50"
                aria-label="Send question"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>

            {/* Rolling Transcript */}
            <div className="max-h-40 space-y-2 overflow-y-auto rounded-lg border border-white/[0.06] bg-[#07111F]/90 p-3 text-xs">
              {transcripts.length === 0 ? (
                <div className="flex items-center gap-1.5 text-[#6E849C]">
                  <Sparkles className="h-3.5 w-3.5 text-[#14D8C5]" />
                  Point your camera at a civic issue and speak or tap a question above.
                </div>
              ) : (
                transcripts.map((t) => (
                  <div
                    key={t.id}
                    className={t.source === "user" ? "text-[#C7D4E2]" : "text-[#5EEAD4]"}
                  >
                    <span className="mr-1.5 font-mono text-[10px] font-bold uppercase text-[#6E849C]">
                      {t.source === "user" ? "You:" : "Gemini:"}
                    </span>
                    {t.text}
                  </div>
                ))
              )}
              <div ref={transcriptEndRef} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
