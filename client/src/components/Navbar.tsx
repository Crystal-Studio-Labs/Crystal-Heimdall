import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Settings,
  LayoutDashboard,
  Volume2,
  VolumeX,
  Lock,
  BookOpen,
  Sun,
  Moon,
} from "lucide-react";
import { isOperatorAuthenticated, getSessionInfo } from "../lib/api";
import { useToast } from "../lib/ToastContext";
import { isAudioMuted, setAudioMuted, playTestSound } from "../lib/audioAlerts";
import {
  AppearanceMode,
  getAppearanceMode,
  toggleAppearanceMode,
} from "../lib/theme";

export default function Navbar() {
  const location = useLocation();
  const toast = useToast();
  const isAuthenticated = isOperatorAuthenticated();
  const session = getSessionInfo();
  const [muted, setMuted] = useState(isAudioMuted());
  const [appearance, setAppearance] = useState<AppearanceMode>(() => getAppearanceMode());

  useEffect(() => {
    const syncAppearance = () => setAppearance(getAppearanceMode());
    const observer = new MutationObserver(syncAppearance);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"],
    });
    window.addEventListener("storage", syncAppearance);
    return () => {
      observer.disconnect();
      window.removeEventListener("storage", syncAppearance);
    };
  }, []);

  const handleToggleSound = () => {
    const next = !muted;
    setAudioMuted(next);
    setMuted(next);
    if (!next) {
      toast.success("Siren alert audio armed");
      playTestSound();
    } else {
      toast.info("Siren alert audio muted");
    }
  };

  const handleTestSiren = () => {
    if (muted) {
      setAudioMuted(false);
      setMuted(false);
    }
    toast.info("Testing siren alarm tone…");
    playTestSound();
  };

  const handleToggleAppearance = () => {
    const next = toggleAppearanceMode();
    setAppearance(next);
    toast.info(
      next === "light" ? "Switched to Light Frost Glass" : "Switched to Dark Liquid Glass"
    );
  };

  const operatorNavItems = [
    { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { label: "Analytics", path: "/dashboard/analytics", icon: BarChart3 },
    { label: "Settings", path: "/dashboard/settings", icon: Settings },
    { label: "Incidents", path: "/incidents", icon: Activity },
    { label: "Docs", path: "/docs", icon: BookOpen },
  ];

  return (
    <header className="sticky top-0 z-40 w-full px-3 sm:px-6 pt-3 pb-1 pointer-events-none">
      <div
        className="pointer-events-auto max-w-7xl mx-auto glass-panel rounded-full px-3 sm:px-4 h-14 flex items-center justify-between gap-2 transition-all"
        style={{
          backdropFilter: "blur(24px) saturate(180%)",
          WebkitBackdropFilter: "blur(24px) saturate(180%)",
        }}
      >
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 group shrink-0 pl-1">
          <div className="w-8 h-8 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-[var(--accent-emerald)] shadow-[0_0_16px_rgba(16,185,129,0.22)] group-hover:scale-105 group-hover:bg-emerald-500/25 transition-all shrink-0">
            <Activity className="w-4 h-4" />
          </div>
          <div className="flex flex-col leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-sm tracking-tight text-[var(--text-primary)] whitespace-nowrap">
                Crystal Heimdall
              </span>
              <span className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium badge-emerald">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live
              </span>
            </div>
            <span className="hidden sm:block text-[10px] text-[var(--text-muted)] tracking-wide">
              Crystal Studio Labs
            </span>
          </div>
        </Link>

        {/* Center Nav: Role-Based Glass Pills (Desktop) */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-1 p-1 rounded-full bg-[var(--glass-input-bg)] border border-[var(--glass-border)]"
        >
          {isAuthenticated ? (
            operatorNavItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.path === "/dashboard"
                  ? location.pathname === "/dashboard"
                  : location.pathname === item.path ||
                    (item.path !== "/" && location.pathname.startsWith(item.path));
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    isActive
                      ? "bg-[var(--glass-surface-elevated)] text-[var(--text-primary)] border border-[var(--glass-border)] shadow-[var(--glass-shadow-sm)]"
                      : "text-[var(--text-secondary)] border border-transparent hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)]"
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      isActive ? "text-[var(--accent-cyan)]" : "text-[var(--text-muted)]"
                    }`}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })
          ) : (
            <Link
              to="/"
              className={`px-4 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-all ${
                location.pathname === "/" || location.pathname === "/status"
                  ? "bg-[var(--glass-surface-elevated)] text-[var(--text-primary)] border border-[var(--glass-border)] shadow-[var(--glass-shadow-sm)]"
                  : "text-[var(--text-secondary)] border border-transparent hover:text-[var(--text-primary)]"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Status</span>
            </Link>
          )}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 pr-0.5">
          {/* Audio Alarm Pills */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleToggleSound}
              className={`glass-pill h-8 px-2.5 flex items-center gap-1.5 text-[11px] font-medium transition-all ${
                muted
                  ? "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  : "border-rose-500/35 bg-rose-500/15 text-[var(--accent-rose)]"
              }`}
              title={muted ? "Unmute alarm sound" : "Mute alarm sound"}
              aria-label={muted ? "Unmute alarm sound" : "Mute alarm sound"}
            >
              {muted ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 animate-pulse" />
              )}
              <span className="hidden md:inline">{muted ? "Muted" : "Armed"}</span>
            </button>

            <button
              type="button"
              onClick={handleTestSiren}
              className="hidden sm:inline-flex glass-pill h-8 px-2.5 items-center text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] transition-all"
              title="Trigger test alarm tone"
            >
              Test
            </button>
          </div>

          {/* Dark / Light Frost Glass Toggle */}
          <button
            type="button"
            onClick={handleToggleAppearance}
            className="glass-pill w-8 h-8 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] transition-all"
            title={
              appearance === "dark" ? "Switch to Light Frost Glass" : "Switch to Dark Liquid Glass"
            }
            aria-label={
              appearance === "dark" ? "Switch to Light Frost Glass" : "Switch to Dark Liquid Glass"
            }
          >
            {appearance === "dark" ? (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-sky-500" />
            )}
          </button>

          {isAuthenticated ? (
            <div className="flex items-center gap-1.5">
              <Link
                to="/"
                className="hidden sm:inline-flex glass-pill h-8 px-3 items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] transition-all whitespace-nowrap"
                title="View public status page"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span>Status</span>
              </Link>

              <Link
                to="/dashboard/settings"
                className="badge-emerald h-8 px-3 rounded-full inline-flex items-center gap-1.5 text-[11px] font-medium transition-all hover:brightness-110 whitespace-nowrap"
                title={`Active 2FA session valid for ~${session.daysRemaining || 30} days. Manage in Settings.`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="hidden sm:inline">
                  Operator
                  {session.daysRemaining ? (
                    <span className="font-mono tabular-nums opacity-80 ml-1">
                      ~{session.daysRemaining}d
                    </span>
                  ) : null}
                </span>
                <span className="sm:hidden">Op</span>
              </Link>
            </div>
          ) : (
            <Link
              to="/login"
              className="btn-secondary h-8 px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-medium transition-all whitespace-nowrap"
              title="Operator 2FA Access"
            >
              <Lock className="w-3.5 h-3.5 text-[var(--accent-cyan)]" />
              <span className="hidden sm:inline">Login</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
