import type { ReactNode } from "react";

export type AccentLine = "teal" | "blue" | "high" | "medium" | "low" | "none";

const ACCENT_CLASSES: Record<AccentLine, string> = {
  teal: "bg-gradient-to-r from-[#14D8C5] via-[#39A9FF]/70 to-transparent",
  blue: "bg-gradient-to-r from-[#39A9FF] via-[#14D8C5]/60 to-transparent",
  high: "bg-[#EF5350]",
  medium: "bg-[#F5A623]",
  low: "bg-[#14B8A6]",
  none: "",
};

export function GlassPanel({
  children,
  accentLine = "none",
  hover = false,
  edgeHighlight = true,
  className = "",
}: {
  children: ReactNode;
  accentLine?: AccentLine;
  hover?: boolean;
  edgeHighlight?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-white/[0.09] bg-[#101F33]/76 backdrop-blur-xl shadow-[0_18px_48px_-24px_rgba(0,0,0,0.65)] ${
        edgeHighlight && accentLine === "none" ? "glass-panel-edge" : ""
      } ${hover ? "glass-card-hover" : ""} ${className}`}
    >
      {accentLine !== "none" && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${ACCENT_CLASSES[accentLine]}`}
        />
      )}
      {children}
    </div>
  );
}
