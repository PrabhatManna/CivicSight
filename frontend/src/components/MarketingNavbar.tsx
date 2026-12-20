import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LogOut, Menu, X } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { useAuth } from "../context/AuthContext";

export function MarketingNavbar({
  transparentTop = false,
}: {
  transparentTop?: boolean;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { session, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.hash]);

  const handleHashLink = (hash: string) => {
    setMenuOpen(false);
    if (location.pathname === "/") {
      const target = document.getElementById(hash);
      if (target) {
        target.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }
    navigate(`/#${hash}`);
  };

  const navBg =
    transparentTop && !scrolled && !menuOpen
      ? "bg-transparent border-b border-transparent"
      : "glass-nav";

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${navBg}`}
    >
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-5 sm:px-6 lg:px-8">
        <Link to="/" aria-label="CivicSight Home" className="shrink-0">
          <BrandLogo size="md" />
        </Link>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary">
          <Link
            to="/"
            className={`text-sm font-medium transition-colors ${
              location.pathname === "/" && !location.hash
                ? "text-[#14D8C5]"
                : "text-[#C7D4E2] hover:text-[#F5F7FA]"
            }`}
          >
            Home
          </Link>
          <Link
            to="/how-it-works"
            className={`text-sm font-medium transition-colors ${
              location.pathname === "/how-it-works"
                ? "text-[#14D8C5]"
                : "text-[#C7D4E2] hover:text-[#F5F7FA]"
            }`}
          >
            How It Works
          </Link>
          <button
            type="button"
            onClick={() => handleHashLink("features")}
            className="text-sm font-medium text-[#C7D4E2] transition-colors hover:text-[#F5F7FA]"
          >
            Features
          </button>
          <button
            type="button"
            onClick={() => handleHashLink("about")}
            className="text-sm font-medium text-[#C7D4E2] transition-colors hover:text-[#F5F7FA]"
          >
            About
          </button>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {session ? (
            <>
              <Link
                to={session.role === "authority" ? "/dashboard" : "/report"}
                className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#101F33]/80 px-3 py-1.5 text-xs font-medium text-[#F5F7FA] transition-colors hover:border-[#14D8C5]/40"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#14D8C5]" />
                {session.role === "authority" ? "Dashboard" : "Report Portal"}
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#9BAEC2] transition-colors hover:text-[#F5F7FA]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="px-3 py-2 text-sm font-medium text-[#DCE6F2] transition-colors hover:text-[#F5F7FA]"
              >
                Sign In
              </Link>
              <Link
                to="/report"
                className="inline-flex items-center justify-center rounded-lg bg-[#14D8C5] px-4 py-2 text-sm font-semibold text-[#07111F] transition-all hover:bg-[#3CE4D4] hover:shadow-[0_0_24px_-6px_rgba(20,216,197,0.65)]"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#101F33]/70 text-[#F5F7FA] md:hidden"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="border-t border-white/[0.08] bg-[#07111F]/95 px-5 py-5 backdrop-blur-xl md:hidden">
          <div className="flex flex-col gap-3">
            <Link to="/" className="py-1.5 text-sm font-medium text-[#F5F7FA]">
              Home
            </Link>
            <Link to="/how-it-works" className="py-1.5 text-sm font-medium text-[#C7D4E2]">
              How It Works
            </Link>
            <button
              type="button"
              onClick={() => handleHashLink("features")}
              className="py-1.5 text-left text-sm font-medium text-[#C7D4E2]"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => handleHashLink("about")}
              className="py-1.5 text-left text-sm font-medium text-[#C7D4E2]"
            >
              About
            </button>
            <div className="mt-2 flex flex-col gap-2.5 border-t border-white/[0.08] pt-4">
              {session ? (
                <>
                  <Link
                    to={session.role === "authority" ? "/dashboard" : "/report"}
                    className="rounded-lg bg-[#14D8C5] px-4 py-2.5 text-center text-sm font-semibold text-[#07111F]"
                  >
                    Open {session.role === "authority" ? "Dashboard" : "Reporting Portal"}
                  </Link>
                  <button
                    type="button"
                    onClick={signOut}
                    className="rounded-lg border border-white/10 px-4 py-2 text-center text-sm font-medium text-[#9BAEC2]"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="rounded-lg border border-white/12 px-4 py-2.5 text-center text-sm font-medium text-[#F5F7FA]"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/report"
                    className="rounded-lg bg-[#14D8C5] px-4 py-2.5 text-center text-sm font-semibold text-[#07111F]"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
