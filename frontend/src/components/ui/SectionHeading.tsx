import type { ReactNode } from "react";

export function SectionHeading({
  eyebrow,
  title,
  highlight,
  description,
  align = "center",
  as = "h2",
  pill = false,
  className = "",
}: {
  eyebrow?: string;
  title: string;
  highlight?: string;
  description?: ReactNode;
  align?: "left" | "center";
  as?: "h1" | "h2";
  pill?: boolean;
  className?: string;
}) {
  const alignClass =
    align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-3xl text-left";
  const TitleTag = as;
  const titleSize =
    as === "h1"
      ? "text-4xl font-extrabold leading-[1.08] tracking-[-0.025em] sm:text-5xl lg:text-[3.4rem]"
      : "text-3xl font-bold leading-[1.15] tracking-tight sm:text-4xl";

  return (
    <div className={`${alignClass} ${className}`}>
      {eyebrow &&
        (pill ? (
          <div className="inline-flex items-center gap-2 rounded-full border border-[#14D8C5]/30 bg-[#0B192B]/75 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#14D8C5] backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#14D8C5]" />
            {eyebrow}
          </div>
        ) : (
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-[#14D8C5]">
            {eyebrow}
          </div>
        ))}
      <TitleTag className={`font-display ${eyebrow ? "mt-3.5" : ""} ${titleSize} text-[#F5F7FA]`}>
        {title}
        {highlight && (
          <>
            {" "}
            <span className="text-gradient-teal">{highlight}</span>
          </>
        )}
      </TitleTag>
      {description && (
        <p className="mt-4 text-base leading-relaxed text-[#9BAEC2] sm:text-lg">
          {description}
        </p>
      )}
    </div>
  );
}
