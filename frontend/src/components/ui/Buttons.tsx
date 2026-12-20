import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";

interface SharedButtonProps {
  children: ReactNode;
  to?: string;
  className?: string;
  fullWidth?: boolean;
}

type ButtonProps = SharedButtonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">;

export function PrimaryButton({
  children,
  to,
  className = "",
  fullWidth = false,
  ...rest
}: ButtonProps) {
  const classes = `inline-flex items-center justify-center gap-2 rounded-lg bg-[#14D8C5] px-5 py-2.5 text-sm font-semibold text-[#07111F] transition-all hover:bg-[#3CE4D4] hover:shadow-[0_0_26px_-6px_rgba(20,216,197,0.7)] disabled:cursor-not-allowed disabled:bg-[#1E3552] disabled:text-[#6E849C] disabled:shadow-none ${
    fullWidth ? "w-full" : ""
  } ${className}`;

  if (to) {
    return (
      <Link to={to} className={classes}>
        {children}
      </Link>
    );
  }
  return (
    <button type={rest.type ?? "button"} className={classes} {...rest}>
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  to,
  className = "",
  fullWidth = false,
  ...rest
}: ButtonProps) {
  const classes = `inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#101F33]/80 px-5 py-2.5 text-sm font-semibold text-[#F5F7FA] backdrop-blur-md transition-all hover:border-[#14D8C5]/45 hover:bg-[#162B45]/90 disabled:cursor-not-allowed disabled:opacity-50 ${
    fullWidth ? "w-full" : ""
  } ${className}`;

  if (to) {
    return (
      <Link to={to} className={classes}>
        {children}
      </Link>
    );
  }
  return (
    <button type={rest.type ?? "button"} className={classes} {...rest}>
      {children}
    </button>
  );
}
