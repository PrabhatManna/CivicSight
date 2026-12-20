import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import {
  CinematicPageBackground,
  GlassPanel,
  PrimaryButton,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import type { ToastMessage } from "../components/Toast";

type AuthTab = "signin" | "register" | "authority";

const TAB_INDEX: Record<AuthTab, number> = {
  signin: 0,
  register: 1,
  authority: 2,
};

export function LoginPage({
  onNotify,
}: {
  onNotify: (type: ToastMessage["type"], text: string) => void;
}) {
  const [tab, setTab] = useState<AuthTab>("signin");
  const [displayName, setDisplayName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showForgotInfo, setShowForgotInfo] = useState(false);
  const [showDemoInfo, setShowDemoInfo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { login, register } = useAuth();
  const navigate = useNavigate();

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setErrorMsg(null);
    setShowForgotInfo(false);
  };

  const validateForm = (): string | null => {
    const cleanId = identifier.trim();
    if (tab === "authority") {
      if (!cleanId) {
        return "Please enter your official email address or Authority ID.";
      }
      if (cleanId.includes("@") && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanId)) {
        return "Please enter a valid official email address.";
      }
      if (!password) {
        return "Please enter your password.";
      }
      return null;
    }

    if (!cleanId || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanId)) {
      return "Please enter a valid email address.";
    }

    if (tab === "register") {
      if (displayName.trim().length < 2) {
        return "Full name must be at least 2 characters.";
      }
      if (password.length < 8) {
        return "Password must be at least 8 characters long.";
      }
      if (password !== confirmPassword) {
        return "Passwords do not match.";
      }
      return null;
    }

    if (!password) {
      return "Please enter your password.";
    }
    return null;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const validationError = validateForm();
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const user =
        tab === "register"
          ? await register(identifier.trim(), password, displayName.trim())
          : await login(
              identifier.trim(),
              password,
              tab === "authority" ? "authority" : undefined
            );

      onNotify(
        "success",
        `Welcome, ${user.displayName}! Signed in as ${
          user.role === "authority" ? "Municipal Authority" : "Citizen"
        }.`
      );
      navigate(user.role === "authority" ? "/dashboard" : "/report");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Authentication failed. Please try again.";
      setErrorMsg(message);
    } finally {
      setSubmitting(false);
    }
  };

  const accentLine =
    tab === "authority" ? "blue" : tab === "register" ? "blue" : "teal";

  return (
    <CinematicPageBackground
      imageSrc="/images/bg-urban-aerial.png"
      imageAlt="Illuminated metropolitan city grid at twilight"
      overlayClass="bg-gradient-to-br from-[#07111F]/84 via-[#07111F]/78 to-[#0B192B]/88"
      blurClass="blur-[3px] scale-[1.03]"
      glowVariant="hero"
      className="min-h-screen"
    >
      <div className="mx-auto grid min-h-screen max-w-6xl grid-cols-1 items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-12 lg:gap-12">
        {/* Left Branding Column */}
        <div className="space-y-6 lg:col-span-6">
          <Link to="/" className="inline-block">
            <BrandLogo size="lg" showTagline />
          </Link>

          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#14D8C5]/30 bg-[#0B192B]/70 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#14D8C5] backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-[#14D8C5]" />
              Role-Based Access Control
            </div>

            <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-[#F5F7FA] sm:text-5xl">
              See the Issues.
              <br />
              <span className="text-gradient-teal">Shape the City.</span>
            </h1>

            <p className="max-w-md text-sm leading-relaxed text-[#C7D4E2] sm:text-base">
              Backend-verified authentication separates Citizen reporting &amp; tracking from Municipal Authority resolution &amp; verification workflows.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 text-xs text-[#C7D4E2]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0B192B]/70 px-3.5 py-1.5 backdrop-blur-md">
              <ShieldCheck className="h-3.5 w-3.5 text-[#14D8C5]" />
              Signed JWT Sessions
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0B192B]/70 px-3.5 py-1.5 backdrop-blur-md">
              <LayoutDashboard className="h-3.5 w-3.5 text-[#39A9FF]" />
              Server-Enforced RBAC
            </span>
          </div>
        </div>

        {/* Right Frosted Glass Authentication Card */}
        <div className="flex justify-center lg:col-span-6 lg:justify-end">
          <GlassPanel
            accentLine={accentLine}
            className="w-full max-w-md bg-[#0B192B]/80 p-7 backdrop-blur-2xl sm:p-8"
          >
            <div className="mb-5">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#F5F7FA]">
                {tab === "signin"
                  ? "Welcome to CivicSight"
                  : tab === "register"
                    ? "Citizen Registration"
                    : "Authority Sign In"}
              </h2>
              <p className="mt-1 text-sm text-[#9BAEC2]">
                {tab === "signin"
                  ? "Sign in to access reporting, tracking, or municipal tools."
                  : tab === "register"
                    ? "Create a citizen account to capture and track civic complaints."
                    : "Authorized municipal personnel sign in with official email or ID."}
              </p>
            </div>

            {/* 3-Tab Top-Level Selector with Animated Active Indicator */}
            <div
              role="tablist"
              aria-label="Authentication options"
              className="relative mb-5 grid grid-cols-3 rounded-lg border border-white/[0.1] bg-[#07111F]/85 p-1"
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-md transition-transform duration-200 ease-out motion-reduce:transition-none ${
                  tab === "authority"
                    ? "bg-[#39A9FF]/20 ring-1 ring-inset ring-[#39A9FF]/40"
                    : tab === "register"
                      ? "bg-[#39A9FF]/18 ring-1 ring-inset ring-[#39A9FF]/35"
                      : "bg-[#14D8C5]/18 ring-1 ring-inset ring-[#14D8C5]/40"
                }`}
                style={{
                  transform: `translateX(${TAB_INDEX[tab] * 100}%)`,
                }}
              />
              {(
                [
                  { id: "signin", label: "Sign In" },
                  { id: "register", label: "Citizen Register" },
                  { id: "authority", label: "Authority Login" },
                ] as const
              ).map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => switchTab(item.id)}
                    className={`relative z-10 rounded-md px-1 py-2 text-[11px] font-semibold transition-colors sm:text-xs ${
                      active
                        ? item.id === "signin"
                          ? "text-[#14D8C5]"
                          : "text-[#7DC7FF]"
                        : "text-[#9BAEC2] hover:text-[#F5F7FA]"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {tab === "register" && (
              <div className="mb-4 flex items-start gap-2 rounded-lg border border-[#39A9FF]/30 bg-[#39A9FF]/10 p-3 text-[11px] leading-relaxed text-[#BCE0FF]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#39A9FF]" />
                <span>
                  Self-registration creates <strong>Citizen</strong> accounts only. Municipal authority roles are provisioned administratively and enforced on the backend.
                </span>
              </div>
            )}

            {tab === "authority" && (
              <div className="mb-4 flex items-start gap-2 rounded-lg border border-[#39A9FF]/30 bg-[#39A9FF]/10 p-3 text-[11px] leading-relaxed text-[#BCE0FF]">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#39A9FF]" />
                <span>
                  Credentials and municipal authority role are strictly verified by the backend. Citizen accounts cannot sign in through this portal.
                </span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-[#EF5350]/40 bg-[#EF5350]/12 px-3.5 py-2.5 text-xs font-medium text-[#FFD7D6]"
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {tab === "register" && (
                <div>
                  <label
                    htmlFor="login-name"
                    className="mb-1.5 block text-xs font-medium text-[#C7D4E2]"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E849C]" />
                    <input
                      id="login-name"
                      type="text"
                      autoComplete="name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full rounded-lg border border-white/[0.12] bg-[#07111F]/80 py-2.5 pl-9 pr-3 text-sm text-[#F5F7FA] placeholder:text-[#6E849C] focus:border-[#14D8C5] focus:outline-none focus:ring-2 focus:ring-[#14D8C5]/20"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor={tab === "authority" ? "authority-identifier" : "login-email"}
                  className="mb-1.5 block text-xs font-medium text-[#C7D4E2]"
                >
                  {tab === "authority" ? "Official Email or Authority ID" : "Email Address"}
                </label>
                <div className="relative">
                  {tab === "authority" ? (
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E849C]" />
                  ) : (
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E849C]" />
                  )}
                  <input
                    id={tab === "authority" ? "authority-identifier" : "login-email"}
                    type={tab === "authority" ? "text" : "email"}
                    autoComplete={tab === "authority" ? "username" : "email"}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={
                      tab === "authority"
                        ? "official@municipality.gov or USR-AUTH-01"
                        : "you@example.com"
                    }
                    className="w-full rounded-lg border border-white/[0.12] bg-[#07111F]/80 py-2.5 pl-9 pr-3 text-sm text-[#F5F7FA] placeholder:text-[#6E849C] focus:border-[#14D8C5] focus:outline-none focus:ring-2 focus:ring-[#14D8C5]/20"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="text-xs font-medium text-[#C7D4E2]"
                  >
                    Password
                  </label>
                  {tab === "signin" && (
                    <button
                      type="button"
                      onClick={() => setShowForgotInfo((prev) => !prev)}
                      className="text-[11px] font-medium text-[#14D8C5] hover:underline"
                    >
                      Forgot Password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E849C]" />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={tab === "register" ? "new-password" : "current-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      tab === "register"
                        ? "Minimum 8 characters"
                        : "Enter your password"
                    }
                    className="w-full rounded-lg border border-white/[0.12] bg-[#07111F]/80 py-2.5 pl-9 pr-11 text-sm text-[#F5F7FA] placeholder:text-[#6E849C] focus:border-[#14D8C5] focus:outline-none focus:ring-2 focus:ring-[#14D8C5]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#9BAEC2] transition-colors hover:bg-white/[0.08] hover:text-[#14D8C5] focus:outline-none focus:ring-2 focus:ring-[#14D8C5]/40"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {tab === "signin" && showForgotInfo && (
                <div className="rounded-lg border border-white/[0.1] bg-[#07111F]/90 p-3 text-[11px] leading-relaxed text-[#9BAEC2]">
                  Password reset emails are not configured in this deployment. Contact your municipal or system administrator to reset credentials, or update the configured account in the backend environment.
                </div>
              )}

              {tab === "register" && (
                <div>
                  <label
                    htmlFor="login-confirm-password"
                    className="mb-1.5 block text-xs font-medium text-[#C7D4E2]"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E849C]" />
                    <input
                      id="login-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="w-full rounded-lg border border-white/[0.12] bg-[#07111F]/80 py-2.5 pl-9 pr-11 text-sm text-[#F5F7FA] placeholder:text-[#6E849C] focus:border-[#14D8C5] focus:outline-none focus:ring-2 focus:ring-[#14D8C5]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                      aria-pressed={showConfirmPassword}
                      className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#9BAEC2] transition-colors hover:bg-white/[0.08] hover:text-[#14D8C5] focus:outline-none focus:ring-2 focus:ring-[#14D8C5]/40"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              <PrimaryButton type="submit" fullWidth disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {tab === "register"
                      ? "Creating Account..."
                      : tab === "authority"
                        ? "Verifying Authority..."
                        : "Signing In..."}
                  </>
                ) : (
                  <>
                    {tab === "register"
                      ? "Create Account"
                      : tab === "authority"
                        ? "Authority Sign In"
                        : "Sign In"}
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </PrimaryButton>
            </form>

            {/* Dev-only expandable Demo Access Information (no pre-fill or auto-populate buttons) */}
            {import.meta.env.DEV && (
              <div className="mt-6 border-t border-white/[0.08] pt-4">
                <button
                  type="button"
                  onClick={() => setShowDemoInfo((prev) => !prev)}
                  aria-expanded={showDemoInfo}
                  className="flex w-full items-center justify-between rounded-lg border border-white/[0.08] bg-[#07111F]/60 px-3 py-2 text-[11px] font-semibold text-[#9BAEC2] transition-colors hover:border-white/20 hover:text-[#F5F7FA]"
                >
                  <span>Demo Access Information (Local Development)</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      showDemoInfo ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {showDemoInfo && (
                  <div className="mt-2.5 space-y-2 rounded-lg border border-white/[0.08] bg-[#07111F]/90 p-3 font-mono text-[10px] leading-relaxed text-[#9BAEC2]">
                    <div>
                      <div className="font-sans text-[10px] font-semibold uppercase tracking-wider text-[#14D8C5]">
                        Citizen Account
                      </div>
                      <div>Email: citizen@civicsight.city</div>
                      <div>Pass: Citizen#2026</div>
                    </div>
                    <div className="border-t border-white/[0.06] pt-2">
                      <div className="font-sans text-[10px] font-semibold uppercase tracking-wider text-[#39A9FF]">
                        Authority Account (Field Officer)
                      </div>
                      <div>Email: authority@civicsight.city · ID: USR-AUTH-01</div>
                      <div>Pass: Authority#2026</div>
                    </div>
                    <div className="border-t border-white/[0.06] pt-2">
                      <div className="font-sans text-[10px] font-semibold uppercase tracking-wider text-[#39A9FF]">
                        Authority Account (Verification Lead)
                      </div>
                      <div>Email: reviewer@civicsight.city · ID: USR-AUTH-02</div>
                      <div>Pass: Reviewer#2026</div>
                    </div>
                    <div className="border-t border-white/[0.06] pt-2 font-sans text-[10px] text-[#6E849C]">
                      Shown in local development builds only. Enter credentials manually; authentication is verified server-side.
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="mt-5 text-center">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9BAEC2] transition-colors hover:text-[#14D8C5]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Home
              </Link>
            </div>
          </GlassPanel>
        </div>
      </div>
    </CinematicPageBackground>
  );
}
