export type GlowVariant = "hero" | "split" | "center" | "subtle";

const GLOW_STYLES: Record<GlowVariant, string> = {
  hero: "radial-gradient(58% 48% at 50% 38%, rgba(20, 216, 197, 0.15) 0%, rgba(57, 169, 255, 0.06) 45%, transparent 78%), radial-gradient(40% 35% at 86% 18%, rgba(57, 169, 255, 0.11) 0%, transparent 70%)",
  split:
    "radial-gradient(48% 52% at 12% 24%, rgba(20, 216, 197, 0.13) 0%, transparent 68%), radial-gradient(46% 48% at 88% 76%, rgba(57, 169, 255, 0.12) 0%, transparent 68%)",
  center:
    "radial-gradient(55% 45% at 50% 50%, rgba(20, 216, 197, 0.12) 0%, rgba(57, 169, 255, 0.05) 50%, transparent 78%)",
  subtle:
    "radial-gradient(45% 40% at 20% 10%, rgba(20, 216, 197, 0.08) 0%, transparent 70%), radial-gradient(40% 38% at 85% 90%, rgba(57, 169, 255, 0.07) 0%, transparent 70%)",
};

export function AmbientGlow({
  variant = "subtle",
  className = "",
}: {
  variant?: GlowVariant;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 ${className}`}
      style={{ background: GLOW_STYLES[variant] }}
    />
  );
}
