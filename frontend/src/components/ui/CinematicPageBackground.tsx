import type { ReactNode } from "react";
import { AmbientGlow, type GlowVariant } from "./AmbientGlow";

export function CinematicPageBackground({
  imageSrc,
  imageAlt = "",
  overlayClass = "bg-gradient-to-b from-[#07111F]/86 via-[#07111F]/84 to-[#07111F]/94",
  blurClass = "blur-[2px] scale-[1.03]",
  glowVariant = "subtle",
  fixed = false,
  className = "",
  children,
}: {
  imageSrc: string;
  imageAlt?: string;
  overlayClass?: string;
  blurClass?: string;
  glowVariant?: GlowVariant;
  fixed?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`relative overflow-x-clip bg-[#07111F] ${className}`}>
      <div
        aria-hidden="true"
        className={`${fixed ? "fixed" : "absolute"} inset-0 z-0 overflow-hidden pointer-events-none`}
      >
        <img
          src={imageSrc}
          alt={imageAlt}
          className={`h-full w-full object-cover object-center opacity-75 ${blurClass}`}
        />
        <div className={`absolute inset-0 ${overlayClass}`} />
        <AmbientGlow variant={glowVariant} />
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  );
}
