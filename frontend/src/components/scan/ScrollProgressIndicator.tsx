import { SCAN_SCENES } from "./types";

export function ScrollProgressIndicator({
  progress,
  onJumpToScene,
}: {
  progress: number;
  onJumpToScene: (targetProgress: number) => void;
}) {
  const clamped = Math.max(0, Math.min(1, progress));

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-white/[0.1] bg-[#07111F]/80 px-4 py-3 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        {SCAN_SCENES.map((scene) => {
          const isActive = clamped >= scene.start && (scene.end === 1 ? clamped <= 1 : clamped < scene.end);
          const isCompleted = clamped >= scene.end;
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => onJumpToScene(scene.jumpTo)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                isActive
                  ? "border border-[#14D8C5]/45 bg-[#14D8C5]/15 text-[#14D8C5] shadow-[0_0_16px_-6px_rgba(20,216,197,0.7)]"
                  : isCompleted
                    ? "border border-white/[0.08] bg-[#101F33]/80 text-[#C7D4E2] hover:border-[#14D8C5]/30"
                    : "border border-transparent text-[#6E849C] hover:text-[#C7D4E2]"
              }`}
            >
              <span className="font-mono text-[10px]">{scene.num}</span>
              <span>{scene.shortLabel}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3 sm:min-w-[150px]">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#162B45]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#14D8C5] to-[#39A9FF] transition-[width] duration-100"
            style={{ width: `${Math.round(clamped * 100)}%` }}
          />
        </div>
        <span className="w-9 text-right font-mono text-[11px] font-semibold text-[#14D8C5]">
          {Math.round(clamped * 100)}%
        </span>
      </div>
    </div>
  );
}
