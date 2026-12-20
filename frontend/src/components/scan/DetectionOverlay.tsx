import { DEFECT_SEVERITY_HEX, SCAN_DEFECTS } from "./types";

export function DetectionOverlay({
  progress,
  revealAll = false,
  reducedMotion = false,
}: {
  progress: number;
  revealAll?: boolean;
  reducedMotion?: boolean;
}) {
  // Clean computer-vision annotation stage ONLY — zero scanning beam, zero grid, zero scan text.
  //   0.16 – 0.22 : clean unannotated street photograph (0/5)
  //   0.22        : 1. OPEN MANHOLE | HIGH SEVERITY | 97%
  //   0.265       : 2. ROAD POTHOLE | HIGH SEVERITY | 95%
  //   0.31        : 3. GARBAGE ACCUMULATION | MEDIUM SEVERITY | 93%
  //   0.355       : 4. WATERLOGGING | MEDIUM SEVERITY | 94%
  //   0.40        : 5. DAMAGED ROAD | LOW SEVERITY | 91%
  const detectedCount = revealAll
    ? SCAN_DEFECTS.length
    : SCAN_DEFECTS.reduce((acc, d) => acc + (progress >= d.revealAt ? 1 : 0), 0);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-white/[0.1] bg-[#07111F]">
      {/* Locked 16:9 image stage so % bounding boxes align pixel-perfectly on every viewport */}
      <div className="relative aspect-video max-h-full w-full overflow-hidden">
        <img
          src="/images/city-defects-scene.png"
          alt="Indian urban street photograph showing progressive civic defect annotations"
          className="h-full w-full object-cover"
        />

        {/* Minimal annotation counter pill */}
        <div className="absolute left-3 top-3 z-20 flex items-center gap-2 rounded-lg border border-white/[0.14] bg-[#07111F]/80 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#F5F7FA] backdrop-blur-md sm:left-4 sm:top-4 sm:px-3 sm:py-1.5 sm:text-[11px]">
          <span
            className={`h-1.5 w-1.5 rounded-full transition-colors ${
              detectedCount > 0 ? "bg-[#14D8C5]" : "bg-[#9BAEC2]"
            }`}
          />
          <span>DEFECT ANNOTATIONS</span>
          <span className="text-[#14D8C5]">
            {detectedCount}/{SCAN_DEFECTS.length}
          </span>
        </div>

        {/* Progressive Bounding Boxes — strictly gated by each defect's revealAt */}
        {SCAN_DEFECTS.map((defect) => {
          const shown = revealAll || progress >= defect.revealAt;
          const color = DEFECT_SEVERITY_HEX[defect.severity];
          const isBottomLabel = defect.labelPosition === "bottom";
          const isRightLabel = defect.labelAlign === "right";

          return (
            <div
              key={defect.id}
              style={{
                left: `${defect.box.x}%`,
                top: `${defect.box.y}%`,
                width: `${defect.box.width}%`,
                height: `${defect.box.height}%`,
                borderColor: color,
                backgroundColor: `${color}1A`,
              }}
              aria-hidden={!shown}
              className={`absolute rounded-[3px] border-[1.5px] transition-all duration-500 ${
                shown
                  ? "scale-100 opacity-100"
                  : "pointer-events-none scale-95 opacity-0"
              }`}
            >
              {/* Animated corner brackets */}
              <span
                aria-hidden="true"
                className="absolute -left-[2px] -top-[2px] h-2.5 w-2.5 border-l-[3px] border-t-[3px] sm:h-3 sm:w-3"
                style={{ borderColor: color }}
              />
              <span
                aria-hidden="true"
                className="absolute -right-[2px] -top-[2px] h-2.5 w-2.5 border-r-[3px] border-t-[3px] sm:h-3 sm:w-3"
                style={{ borderColor: color }}
              />
              <span
                aria-hidden="true"
                className="absolute -bottom-[2px] -left-[2px] h-2.5 w-2.5 border-b-[3px] border-l-[3px] sm:h-3 sm:w-3"
                style={{ borderColor: color }}
              />
              <span
                aria-hidden="true"
                className="absolute -bottom-[2px] -right-[2px] h-2.5 w-2.5 border-b-[3px] border-r-[3px] sm:h-3 sm:w-3"
                style={{ borderColor: color }}
              />

              {/* Subtle confidence pulse indicator */}
              <span
                className="absolute left-1.5 top-1.5 flex h-2 w-2 items-center justify-center"
                aria-hidden="true"
              >
                {!reducedMotion && shown && (
                  <span
                    className="animate-cv-dot-pulse absolute inline-flex h-full w-full rounded-full"
                    style={{ backgroundColor: color }}
                  />
                )}
                <span
                  className="relative inline-flex h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: color }}
                />
              </span>

              {/* Floating classification tag */}
              <div
                className={`absolute z-10 flex items-center gap-1.5 whitespace-nowrap rounded-sm px-1.5 py-0.5 font-mono text-[8px] font-bold tracking-wide text-[#07111F] shadow-lg sm:px-2 sm:py-0.5 sm:text-[10px] ${
                  isBottomLabel ? "top-[calc(100%+4px)]" : "bottom-[calc(100%+4px)]"
                } ${isRightLabel ? "right-0" : "left-0"}`}
                style={{ backgroundColor: color }}
              >
                <span>{defect.label}</span>
                <span className="hidden opacity-65 sm:inline">|</span>
                <span className="hidden sm:inline">
                  {defect.severity.toUpperCase()} SEVERITY
                </span>
                <span className="hidden opacity-65 md:inline">|</span>
                <span className="rounded bg-[#07111F]/20 px-1 text-[8px] sm:text-[9px]">
                  {Math.round(defect.confidence * 100)}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
