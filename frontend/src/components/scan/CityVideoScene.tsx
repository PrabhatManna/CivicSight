import { useState } from "react";
import { Radar } from "lucide-react";

export function CityVideoScene({
  progress,
  reducedMotion = false,
}: {
  progress: number;
  reducedMotion?: boolean;
}) {
  const [videoFailed, setVideoFailed] = useState(false);

  const statusText =
    progress < 0.07
      ? "Initializing urban infrastructure scan..."
      : "Scanning city infrastructure...";

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl border border-white/[0.12] bg-[#07111F]">
      {/* Golden-hour sunset Indian urban highway video with poster fallback */}
      {!videoFailed ? (
        <video
          src="/videos/city-scan-sunset.mp4"
          poster="/images/city-scan-sunset.png"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          onError={() => setVideoFailed(true)}
          className={`h-full w-full object-cover object-center ${
            reducedMotion ? "" : "scale-[1.01]"
          }`}
        />
      ) : (
        <img
          src="/images/city-scan-sunset.png"
          alt="Golden-hour sunset over a major Indian urban highway scanned by CivicSight AI"
          className={`h-full w-full object-cover object-center ${
            reducedMotion ? "" : "animate-ken-burns"
          }`}
        />
      )}

      {/* Lighter calibrated dark overlay so golden-hour sunset sky stays vivid & rich */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#07111F]/44 via-[#07111F]/16 to-[#07111F]/64"
      />

      {/* Subtle warm-meets-teal edge vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(65% 55% at 50% 45%, transparent 45%, rgba(7,17,31,0.5) 100%)",
        }}
      />

      {/* Faint computer-vision scanning grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-22"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(20,216,197,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(20,216,197,0.22) 1px, transparent 1px)",
          backgroundSize: "58px 58px",
        }}
      />

      {/* Corner detection viewfinder brackets */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-4 sm:inset-6">
        <span className="absolute left-0 top-0 h-7 w-7 border-l-2 border-t-2 border-[#14D8C5]/80" />
        <span className="absolute right-0 top-0 h-7 w-7 border-r-2 border-t-2 border-[#14D8C5]/80" />
        <span className="absolute bottom-0 left-0 h-7 w-7 border-b-2 border-l-2 border-[#14D8C5]/80" />
        <span className="absolute bottom-0 right-0 h-7 w-7 border-b-2 border-r-2 border-[#14D8C5]/80" />
      </div>

      {/* Animated horizontal teal scanning beam */}
      {!reducedMotion && (
        <div
          aria-hidden="true"
          className="animate-cv-sweep pointer-events-none absolute inset-x-0 h-20 bg-gradient-to-b from-transparent via-[#14D8C5]/30 to-transparent"
        >
          <div className="absolute inset-x-0 bottom-0 h-[2px] bg-[#14D8C5] shadow-[0_0_18px_2px_rgba(20,216,197,0.85)]" />
        </div>
      )}

      {/* Floating top-left HUD */}
      <div className="absolute left-5 top-5 z-10 flex flex-col gap-2 sm:left-8 sm:top-8">
        <div className="inline-flex items-center gap-2 rounded-lg border border-[#14D8C5]/40 bg-[#07111F]/72 px-3 py-1.5 backdrop-blur-md">
          <span className="relative flex h-2 w-2">
            {!reducedMotion && (
              <span className="animate-cv-dot-pulse absolute inline-flex h-full w-full rounded-full bg-[#14D8C5]" />
            )}
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#14D8C5]" />
          </span>
          <span className="font-mono text-[11px] font-semibold tracking-[0.16em] text-[#14D8C5]">
            CIVICSIGHT AI VISION
          </span>
        </div>

        <div className="inline-flex w-fit items-center gap-2 rounded-lg border border-white/[0.14] bg-[#0B192B]/72 px-3.5 py-2 text-xs font-medium text-[#F5F7FA] backdrop-blur-md sm:text-sm">
          <Radar className="h-4 w-4 text-[#39A9FF]" />
          <span>{statusText}</span>
        </div>
      </div>

      {/* Bottom-right telemetry pill */}
      <div className="absolute bottom-5 right-5 z-10 hidden items-center gap-3 rounded-lg border border-white/[0.14] bg-[#07111F]/72 px-3.5 py-2 font-mono text-[10px] text-[#E2EAF2] backdrop-blur-md sm:flex sm:bottom-8 sm:right-8">
        <span className="text-[#F5A623]">GOLDEN HOUR</span>
        <span className="text-white/25">|</span>
        <span className="text-[#14D8C5]">16:9</span>
        <span className="text-white/25">|</span>
        <span className="text-[#7DC7FF]">
          {videoFailed ? "POSTER STREAM" : "DEMO STREAM"}
        </span>
      </div>
    </div>
  );
}
