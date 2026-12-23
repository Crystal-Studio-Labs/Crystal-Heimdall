import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import {
  ShieldCheck,
  ArrowLeft,
  AlertCircle,
  Lock,
  LayoutDashboard,
  LogOut,
  CheckCircle2,
  Copy,
  Check,
  Sun,
  Moon
} from "lucide-react";
import { setAuthToken, getSessionInfo, clearAuthToken } from "../lib/api";
import { useToast } from "../lib/ToastContext";
import { getAppearanceMode, toggleAppearanceMode, AppearanceMode } from "../lib/theme";
import SEO from "../components/SEO";

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const searchParams = new URLSearchParams(location.search);
  const isExplicitReauth = searchParams.get("reauth") === "true" || searchParams.get("switch") === "true";

  const [session, setSession] = useState(() => getSessionInfo());
  const [appearance, setAppearance] = useState<AppearanceMode>(() => getAppearanceMode());
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const totpCode = otpDigits.join("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmitDisabled = isSubmitting || totpCode.length < 6;
  const [isLocked, setIsLocked] = useState(true);
  const [qrData, setQrData] = useState<{ qrDataUrl: string; secret: string; otpauth: string } | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Check whether 2FA pairing is locked or if this is a first-time fresh installation
  useEffect(() => {
    async function checkStatus() {
      try {
        const res = await fetch("/api/v1/auth/status");
        if (res.ok) {
          const data = await res.json();
          const locked = data.isLocked !== false;
          setIsLocked(locked);
          if (!locked) {
            const setupRes = await fetch("/api/v1/auth/setup-2fa");
            if (setupRes.ok) {
              const setupData = await setupRes.json();
              setQrData({
                qrDataUrl: setupData.qrDataUrl,
                secret: setupData.secret,
                otpauth: setupData.otpauth,
              });
            }
          }
        }
      } catch {
        setIsLocked(true);
      }
    }
    checkStatus();
  }, []);

  const handleToggleAppearance = () => {
    setAppearance(toggleAppearanceMode());
  };

  const handleCopySecret = (secret: string) => {
    navigator.clipboard.writeText(secret);
    setCopiedSecret(true);
    toast.success("Secret key copied to clipboard");
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  // Auto-redirect to dashboard if operator already has an active, valid session (at least 7 days)
  useEffect(() => {
    if (session.isValid && !isExplicitReauth) {
      toast.info("Active operator session detected • Returning to Command Deck");
      navigate("/dashboard", { replace: true });
    }
  }, [session.isValid, isExplicitReauth, navigate, toast]);

  // Submit 6-digit TOTP code directly (2FA Enforced)
  const handleSubmit2Fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    const cleanedCode = totpCode.trim();
    if (!cleanedCode) return;

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: cleanedCode }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "2FA verification failed");

      setAuthToken(data.token);
      toast.success("2FA verified • Operator session authorized!");
      navigate("/dashboard");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "2FA verification failed";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOtpChange = (index: number, rawValue: string) => {
    const cleaned = rawValue.replace(/\D/g, "");
    if (!cleaned) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }

    if (cleaned.length > 1) {
      const next = [...otpDigits];
      const chars = cleaned.slice(0, 6).split("");
      chars.forEach((ch, offset) => {
        if (index + offset < 6) next[index + offset] = ch;
      });
      setOtpDigits(next);
      const nextFocus = Math.min(5, index + chars.length);
      inputRefs.current[nextFocus]?.focus();
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      if (otpDigits[index]) {
        e.preventDefault();
        setOtpDigits((prev) => {
          const next = [...prev];
          next[index] = "";
          return next;
        });
      } else if (index > 0) {
        e.preventDefault();
        setOtpDigits((prev) => {
          const next = [...prev];
          next[index - 1] = "";
          return next;
        });
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      inputRefs.current[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      inputRefs.current[5]?.focus();
    }
  };

  const handleOtpPaste = (index: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();

    const startIdx = pasted.length === 6 ? 0 : index;
    setOtpDigits((prev) => {
      const next = [...prev];
      for (let i = 0; i < pasted.length && startIdx + i < 6; i++) {
        next[startIdx + i] = pasted[i];
      }
      return next;
    });

    const targetIdx = Math.min(5, startIdx + pasted.length - (startIdx + pasted.length >= 6 ? 1 : 0));
    inputRefs.current[targetIdx]?.focus();
  };

  const handleSwitchOperator = () => {
    clearAuthToken();
    setSession(getSessionInfo());
    setOtpDigits(["", "", "", "", "", ""]);
    inputRefs.current[0]?.focus();
    toast.info("Previous session cleared. Enter 2FA code to authenticate.");
  };

  return (
    <div className="min-h-screen text-[var(--text-primary)] flex flex-col justify-between relative overflow-x-clip">
      <SEO
        title="Operator Authentication Gate // Crystal Heimdall"
        description="Direct Two-Factor Authentication (RFC 6238 TOTP) access gate for Crystal Studio Labs infrastructure operators."
        canonicalPath="/login"
        noIndex={true}
      />

      {/* Top Frosted Bar */}
      <header className="px-3 sm:px-6 pt-3">
        <div className="max-w-5xl mx-auto glass-panel rounded-full px-3.5 sm:px-5 h-12 sm:h-14 flex items-center justify-between gap-3">
          <Link
            to="/"
            className="glass-pill px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] flex items-center gap-1.5 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Status Page</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleAppearance}
              className="glass-pill p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] transition"
              title={appearance === "dark" ? "Switch to Light Frost Glass" : "Switch to Dark Liquid Glass"}
              aria-label={appearance === "dark" ? "Switch to Light Frost Glass" : "Switch to Dark Liquid Glass"}
            >
              {appearance === "dark" ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />}
            </button>

            <div className="badge-emerald rounded-full px-3 py-1 flex items-center gap-1.5 text-xs font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 inline-block animate-pulse" />
              <span className="hidden sm:inline">2FA Enforced</span>
              <span className="sm:hidden">2FA</span>
            </div>
          </div>
        </div>
      </header>

      {/* Centered Frosted Glass Auth Card */}
      <main className="flex-1 flex items-center justify-center p-4 py-4 sm:py-6">
        <div className="glass-panel rounded-3xl w-full max-w-md p-5 sm:p-7 space-y-5 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full bg-emerald-400/20 blur-3xl"
          />

          {/* Header */}
          <div className="relative space-y-2.5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center mx-auto text-emerald-700 dark:text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.22)]">
              <ShieldCheck className="w-6 h-6" />
            </div>

            <div className="flex items-center justify-center gap-2">
              <span className="badge-emerald rounded-full px-3 py-0.5 text-[11px] font-medium">
                {!isLocked ? "First-time setup" : "Direct access"}
              </span>
              <span className="glass-pill px-2.5 py-0.5 text-[11px] text-[var(--text-secondary)]">
                Crystal Studio Labs
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
              {!isLocked ? "Setup 2FA Authenticator" : "Two-Factor Authentication"}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {!isLocked
                ? "Scan this QR code with your authenticator app, then enter the 6-digit rolling code below to permanently seal and pair your credentials."
                : "Enter the rolling 6-digit TOTP code from your paired authenticator app."}
            </p>
          </div>

          {/* First-Time QR Code Display */}
          {!isLocked && qrData && (
            <div className="relative glass-card rounded-2xl p-4 space-y-3 flex flex-col items-center text-center border-emerald-500/30">
              <div className="p-2 bg-white rounded-2xl shadow-sm border border-black/5">
                <img
                  src={qrData.qrDataUrl}
                  alt="2FA Pairing QR Code"
                  className="w-36 h-36 block rounded-lg"
                />
              </div>

              <div className="space-y-1.5 w-full text-left">
                <span className="text-xs text-[var(--text-secondary)] font-medium block">
                  Manual Base32 secret key
                </span>
                <div className="glass-input rounded-xl flex items-center gap-2 px-3 py-2 text-xs font-mono">
                  <span className="text-emerald-700 dark:text-emerald-300 font-semibold tracking-wider truncate flex-1 select-all">
                    {qrData.secret}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopySecret(qrData.secret)}
                    className="glass-pill px-2.5 py-1 text-[11px] font-sans font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 shrink-0 transition"
                  >
                    {copiedSecret ? <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedSecret ? "Copied" : "Copy"}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Error Banner */}
          {errorMessage && (
            <div className="relative rounded-2xl p-3 bg-rose-500/12 border border-rose-500/35 text-rose-700 dark:text-rose-300 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span className="leading-snug">{errorMessage}</span>
            </div>
          )}

          {/* Active Session Notice Banner */}
          {session.isValid && (
            <div className="relative rounded-2xl p-4 bg-emerald-500/10 border border-emerald-500/30 space-y-3">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Active operator session</span>
                </span>
                <span className="badge-emerald rounded-full px-2.5 py-0.5 text-[11px] font-mono tabular-nums">
                  ~{session.daysRemaining}d left
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Signed in as <strong className="text-[var(--text-primary)]">{session.operator}</strong>. Your session remains valid for at least 7 days.
              </p>
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => navigate("/dashboard")}
                  className="btn-primary rounded-full flex-1 py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <span>Command Deck</span>
                </button>
                <button
                  type="button"
                  onClick={handleSwitchOperator}
                  className="btn-secondary rounded-full px-4 py-2.5 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Switch</span>
                </button>
              </div>
            </div>
          )}

          {/* Direct 2FA 6-Cell Segmented OTP Form */}
          <form onSubmit={handleSubmit2Fa} className="relative space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <label id="totp-code-label" htmlFor="totp-cell-0" className="text-[var(--text-secondary)] font-medium">
                  6-digit verification code
                </label>
                <span className="text-emerald-700 dark:text-emerald-300 flex items-center gap-1 text-[11px] font-medium">
                  <Lock className="w-3 h-3" />
                  <span>{!isLocked ? "Pairing pending" : "Sealed & active"}</span>
                </span>
              </div>

              <div
                role="group"
                aria-labelledby="totp-code-label"
                className="flex items-center justify-between gap-1.5 sm:gap-2"
              >
                {otpDigits.map((digit, idx) => (
                  <React.Fragment key={idx}>
                    {idx === 3 && (
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-0.5 rounded-full bg-[var(--text-muted)]/60 shrink-0"
                      />
                    )}
                    <input
                      id={`totp-cell-${idx}`}
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete={idx === 0 ? "one-time-code" : "off"}
                      maxLength={1}
                      value={digit}
                      autoFocus={idx === 0}
                      aria-label={`Digit ${idx + 1} of 6`}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={(e) => handleOtpPaste(idx, e)}
                      onFocus={(e) => e.currentTarget.select()}
                      className={`glass-input rounded-xl sm:rounded-2xl flex-1 min-w-0 h-12 sm:h-14 text-center font-mono tabular-nums text-xl sm:text-2xl font-semibold text-emerald-700 dark:text-emerald-300 placeholder:text-[var(--text-muted)]/60 transition-all duration-150 focus:outline-none focus:border-cyan-600/80 dark:focus:border-cyan-400/80 focus:ring-4 focus:ring-cyan-500/20 dark:focus:ring-cyan-400/20 ${
                        digit
                          ? "border-emerald-600/45 dark:border-emerald-400/45"
                          : ""
                      }`}
                    />
                  </React.Fragment>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitDisabled}
              className={
                isSubmitDisabled
                  ? "rounded-full w-full py-3 text-sm font-semibold flex items-center justify-center gap-2 cursor-not-allowed transition bg-slate-200/90 text-slate-700 border border-slate-300/90 dark:bg-slate-800/85 dark:text-slate-200 dark:border-white/15"
                  : "btn-primary rounded-full w-full py-3 text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_10px_28px_rgba(16,185,129,0.28)] transition"
              }
            >
              <span>
                {isSubmitting
                  ? "Authorizing session…"
                  : !isLocked
                  ? "Pair & Authorize Operator"
                  : "Verify & Sign In"}
              </span>
              <ShieldCheck className="w-4 h-4" />
            </button>

            <div className="pt-3.5 border-t border-[var(--glass-border)] flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{!isLocked ? "Unsealed setup mode" : "Pairing sealed"}</span>
              </span>

              <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                RFC 6238 • 30s
              </span>
            </div>
          </form>
        </div>
      </main>

      {/* Footer (Desktop Only) */}
      <footer className="hidden md:block border-t border-[var(--glass-border)] py-3.5 text-center text-xs text-[var(--text-secondary)]">
        Uptime Tracker for Crystal Studio Labs • Two-Factor Authentication Only
      </footer>
    </div>
  );
}
