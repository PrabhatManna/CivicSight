import { Link } from "react-router-dom";
import { BrandLogo } from "./BrandLogo";

export function Footer() {
  return (
    <footer className="border-t border-white/[0.08] bg-[#050C17] text-[#9BAEC2]">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-4 sm:col-span-2 lg:col-span-5">
            <Link to="/" className="inline-block" aria-label="CivicSight Home">
              <BrandLogo size="md" showTagline />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-[#9BAEC2]">
              See the Issues. Shape the City. Turning everyday citizen observations into structured, evidence-backed civic intelligence.
            </p>
          </div>

          <div className="space-y-3 lg:col-span-3">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F5F7FA]">
              Platform
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/" className="transition-colors hover:text-[#14D8C5]">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="transition-colors hover:text-[#14D8C5]">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/report" className="transition-colors hover:text-[#14D8C5]">
                  Citizen Reporting
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="transition-colors hover:text-[#14D8C5]">
                  Authority Dashboard
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 lg:col-span-4">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F5F7FA]">
              Core Technology
            </h3>
            <p className="text-sm leading-relaxed text-[#9BAEC2]">
              Built with Google Gemini API, FastAPI, React, Firebase Firestore &amp; Storage, and Google Maps JavaScript API (with OpenStreetMap fallback).
            </p>
            <div className="pt-1">
              <Link
                to="/login"
                className="inline-flex items-center text-xs font-semibold text-[#14D8C5] transition-colors hover:text-[#39A9FF]"
              >
                Access Citizen / Authority Portal →
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-white/[0.07] pt-6 text-xs text-[#6E849C] sm:flex-row sm:items-center">
          <span>CivicSight · AI-Powered Civic Intelligence</span>
          <span>Coordinates are sourced strictly from GPS or manual selection.</span>
        </div>
      </div>
    </footer>
  );
}
