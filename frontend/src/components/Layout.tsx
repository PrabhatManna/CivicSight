import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { Camera, Home, LayoutDashboard, LogIn, Search, Sparkles } from "lucide-react";
import { fetchHealth } from "../api/client";
import type { HealthResponse } from "../types/issue";
import { BrandLogo } from "./BrandLogo";
import { Footer } from "./Footer";
import { NotificationBell } from "./NotificationBell";
import { CinematicPageBackground } from "./ui";
import { useAuth } from "../context/AuthContext";

export function Layout({
  children,
  backgroundImage = "/images/bg-infrastructure.png",
}: {
  children: ReactNode;
  backgroundImage?: string;
}) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const { session } = useAuth();

  useEffect(() => {
    let active = true;
    fetchHealth()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {
        if (active) setHealth(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-colors ${
      isActive
        ? "bg-[#14D8C5]/15 text-[#14D8C5] ring-1 ring-inset ring-[#14D8C5]/35"
        : "text-[#9BAEC2] hover:bg-white/[0.06] hover:text-[#F5F7FA]"
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#07111F] text-[#F5F7FA]">
      <header className="glass-nav sticky top-0 z-40">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="shrink-0">
            <BrandLogo size="sm" showTagline />
          </Link>

          <nav className="flex items-center gap-1 sm:gap-1.5" aria-label="Workspace">
            <NavLink to="/" className={navClass} end>
              <Home className="h-4 w-4" />
              <span className="hidden md:inline">Home</span>
            </NavLink>
            <NavLink to="/how-it-works" className={`${navClass} hidden sm:inline-flex`}>
              <Sparkles className="h-4 w-4" />
              <span className="hidden lg:inline">How It Works</span>
            </NavLink>
            <NavLink to="/report" className={navClass}>
              <Camera className="h-4 w-4" />
              <span>Report</span>
            </NavLink>
            <NavLink to="/track" className={navClass}>
              <Search className="h-4 w-4" />
              <span>Track</span>
            </NavLink>
            <NavLink to="/dashboard" className={navClass}>
              <LayoutDashboard className="h-4 w-4" />
              <span className="hidden sm:inline">Dashboard</span>
            </NavLink>
          </nav>

          <div className="hidden items-center gap-2.5 lg:flex">
            <NotificationBell />
            {health ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#101F33]/80 px-2.5 py-1 text-[11px] font-medium text-[#C7D4E2]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    health.geminiConfigured ? "bg-[#14D8C5]" : "bg-[#F5A623]"
                  }`}
                />
                {health.geminiConfigured ? "Gemini Ready" : "Gemini Unconfigured"}
                <span className="text-[#5B728A]">·</span>
                <span className="text-[#9BAEC2]">
                  {health.storageMode === "firebase" ? "Firebase" : "Local Store"}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#101F33]/80 px-2.5 py-1 text-[11px] text-[#9BAEC2]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#6E849C]" />
                Connecting...
              </span>
            )}

            {session ? (
              <Link
                to="/login"
                className="rounded-lg border border-white/10 bg-[#101F33] px-2.5 py-1 text-[11px] font-medium text-[#C7D4E2] transition-colors hover:border-[#14D8C5]/40 hover:text-[#F5F7FA]"
              >
                {session.role === "authority" ? "Authority" : "Citizen"}
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#101F33] px-2.5 py-1.5 text-xs font-medium text-[#C7D4E2] transition-colors hover:border-[#14D8C5]/40 hover:text-[#F5F7FA]"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      <CinematicPageBackground
        imageSrc={backgroundImage}
        imageAlt=""
        overlayClass="bg-gradient-to-b from-[#07111F]/88 via-[#07111F]/86 to-[#07111F]/94"
        blurClass="blur-[2.5px] scale-[1.03]"
        glowVariant="subtle"
        fixed
        className="flex-1"
      >
        <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </main>
      </CinematicPageBackground>

      <Footer />
    </div>
  );
}
