export function BrandLogo({
  size = "md",
  showTagline = false,
}: {
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
}) {
  const iconBox =
    size === "lg" ? "h-11 w-11" : size === "sm" ? "h-8 w-8" : "h-9 w-9";
  const textSize =
    size === "lg" ? "text-xl" : size === "sm" ? "text-base" : "text-lg";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`relative flex ${iconBox} shrink-0 items-center justify-center rounded-lg border border-[#14D8C5]/35 bg-[#101F33]/90 shadow-[0_0_20px_-6px_rgba(20,216,197,0.45)]`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className={size === "lg" ? "h-6 w-6" : "h-5 w-5"}
          aria-hidden="true"
        >
          <path
            d="M12 2.75L4.75 5.8v5.55c0 4.65 3.12 8.75 7.25 9.9 4.13-1.15 7.25-5.25 7.25-9.9V5.8L12 2.75Z"
            stroke="#14D8C5"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle
            cx="12"
            cy="10.75"
            r="2.6"
            stroke="#39A9FF"
            strokeWidth="1.6"
          />
          <path
            d="M12 13.35v3.15"
            stroke="#14D8C5"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className={`font-display ${textSize} font-bold tracking-tight text-[#F5F7FA]`}>
          Civic<span className="text-[#14D8C5]">Sight</span>
        </span>
        {showTagline && (
          <span className="mt-0.5 text-[10px] font-medium tracking-[0.14em] uppercase text-[#9BAEC2]">
            Civic Intelligence
          </span>
        )}
      </span>
    </span>
  );
}
