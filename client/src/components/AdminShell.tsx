import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Settings,
  LayoutDashboard,
  BookOpen,
  Volume2,
  VolumeX,
  Sun,
  Moon,
  Search,
  ExternalLink,
  LogOut,
  AlertTriangle,
  Bell,
} from "lucide-react";
import { clearAuthToken, getSessionInfo, isOperatorAuthenticated } from "../lib/api";
import { useToast } from "../lib/ToastContext";
import { isAudioMuted, setAudioMuted, playTestSound } from "../lib/audioAlerts";
import {
  AppearanceMode,
  getAppearanceMode,
  toggleAppearanceMode,
} from "../lib/theme";

interface AdminShellProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  maxWidthClass?: string;
}

interface NavGroup {
  heading: string;
  items: {
    label: string;
    path: string;
    icon: React.ComponentType<{ className?: string }>;
    exact?: boolean;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: "Monitor",
    items: [
      { label: "Overview", path: "/dashboard", icon: LayoutDashboard, exact: true },
      { label: "Analytics", path: "/dashboard/analytics", icon: BarChart3 },
      { label: "Incidents", path: "/incidents", icon: AlertTriangle },
    ],
  },
  {
    heading: "System",
    items: [
      { label: "Settings", path: "/dashboard/settings", icon: Settings },
      { label: "API Docs", path: "/docs", icon: BookOpen },
    ],
  },
];

export default function AdminShell({
  title,
  subtitle,
  actions,
  children,
  maxWidthClass = "max-w-[1280px]",
}: AdminShellProps) {
  const location = useLocation();
  const navigate = useNavigate();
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

  const handleOpenCommandPalette = () => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true })
    );
  };

  const handleToggleSound = () => {
    const next = !muted;
    setAudioMuted(next);
    setMuted(next);
    if (!next) {
      toast.success("Alarm siren audio armed");
      playTestSound();
    } else {
      toast.info("Alarm siren audio muted");
    }
  };

  const handleToggleAppearance = () => {
    const next = toggleAppearanceMode();
    setAppearance(next);
    toast.info(
      next === "light" ? "Switched to Light Frost Glass" : "Switched to Dark Liquid Glass"
    );
  };

  const handleSignOut = () => {
    clearAuthToken();
    toast.info("Signed out of Operator Console");
    navigate("/");
  };

  const isRouteActive = (path: string, exact?: boolean) => {
    if (exact) return location.pathname === path;
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  return (
    <div className="min-h-screen text-[var(--text-primary)] flex relative pb-24 md:pb-8">
      {/* Desktop Frosted Left Sidebar */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 p-3 pr-0 sticky top-0 h-screen z-30">
        <div className="glass-panel rounded-3xl flex flex-col justify-between h-full p-3.5 overflow-hidden">
          <div className="space-y-6">
            {/* Brand */}
            <Link
              to="/dashboard"
              className="flex items-center gap-2.5 px-2 pt-1 pb-2 group"
            >
              <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-600/30 dark:border-emerald-400/30 flex items-center justify-center text-[var(--accent-emerald)] shadow-[0_0_16px_rgba(16,185,129,0.2)] group-hover:scale-105 transition-transform shrink-0">
                <Activity className="w-4 h-4" />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-sm tracking-tight text-[var(--text-primary)] truncate">
                    Crystal Heimdall
                  </span>
                </div>
                <span className="text-[11px] text-[var(--text-muted)] block truncate">
                  Admin Console
                </span>
              </div>
            </Link>

            {/* Quick Command Search */}
            <button
              type="button"
              onClick={handleOpenCommandPalette}
              className="w-full glass-input rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--glass-border-strong)] transition"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span>Quick jump…</span>
              </span>
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded-md bg-slate-900/5 dark:bg-white/10 border border-[var(--glass-border)] text-[var(--text-muted)] shrink-0">
                ⌘K
              </kbd>
            </button>

            {/* Grouped Navigation */}
            <nav aria-label="Admin Navigation" className="space-y-5">
              {NAV_GROUPS.map((group) => (
                <div key={group.heading} className="space-y-1">
                  <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {group.heading}
                  </div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isRouteActive(item.path, item.exact);
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-all ${
                          active
                            ? "glass-pill-active text-[var(--text-primary)] rounded-xl"
                            : "text-[var(--text-secondary)] border border-transparent hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)]"
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active
                              ? "text-[var(--accent-cyan)]"
                              : "text-[var(--text-muted)]"
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>

          {/* Sidebar Footer */}
          <div className="space-y-2 pt-3 border-t border-[var(--glass-border)]">
            <Link
              to="/"
              className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] transition"
            >
              <span className="inline-flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                <span>Public Status Page</span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            </Link>

            {isAuthenticated && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--glass-input-bg)] border border-[var(--glass-border)]">
                <div className="min-w-0 leading-tight">
                  <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    Operator
                  </div>
                  <div className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                    2FA · ~{session.daysRemaining || 30}d left
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-500/12 transition shrink-0"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Right Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Slim Sticky Utility Topbar */}
        <header className="sticky top-0 z-20 px-3 sm:px-6 pt-3 pb-1">
          <div className={`${maxWidthClass} mx-auto glass-panel rounded-2xl lg:rounded-full px-3 sm:px-4 h-13 sm:h-14 flex items-center justify-between gap-3`}>
            {/* Left: Mobile Brand or Desktop Breadcrumb Title */}
            <div className="flex items-center gap-2.5 min-w-0">
              <Link
                to="/dashboard"
                className="lg:hidden w-8 h-8 rounded-full bg-emerald-500/15 border border-emerald-600/30 dark:border-emerald-400/30 flex items-center justify-center text-[var(--accent-emerald)] shrink-0"
                aria-label="Crystal Heimdall Dashboard"
              >
                <Activity className="w-4 h-4" />
              </Link>
              <div className="min-w-0 flex items-center gap-2">
                <span className="text-sm font-semibold tracking-tight text-[var(--text-primary)] truncate">
                  {title}
                </span>
                {subtitle && (
                  <span className="hidden xl:inline text-xs text-[var(--text-muted)] truncate">
                    / {subtitle}
                  </span>
                )}
              </div>
            </div>

            {/* Right: Lean Utility Controls (Max 3-4) */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleOpenCommandPalette}
                className="lg:hidden glass-pill w-8 h-8 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
                title="Search commands"
                aria-label="Search commands"
              >
                <Search className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleToggleSound}
                className={`h-8 px-2.5 rounded-full border inline-flex items-center gap-1.5 text-[11px] font-medium transition ${
                  muted
                    ? "glass-pill text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    : "bg-emerald-500/12 border-emerald-600/35 dark:border-emerald-400/35 text-emerald-700 dark:text-emerald-300"
                }`}
                title={muted ? "Siren muted — click to arm" : "Siren armed — click to mute"}
                aria-label={muted ? "Arm alarm sound" : "Mute alarm sound"}
              >
                {muted ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Bell className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">{muted ? "Muted" : "Armed"}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleAppearance}
                className="glass-pill w-8 h-8 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
                title={
                  appearance === "dark"
                    ? "Switch to Light Frost Glass"
                    : "Switch to Dark Liquid Glass"
                }
                aria-label={
                  appearance === "dark"
                    ? "Switch to Light Frost Glass"
                    : "Switch to Dark Liquid Glass"
                }
              >
                {appearance === "dark" ? (
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-sky-700" />
                )}
              </button>

              <Link
                to="/"
                className="lg:hidden glass-pill w-8 h-8 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
                title="View public status page"
                aria-label="View public status page"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className={`flex-1 ${maxWidthClass} w-full mx-auto px-3 sm:px-6 py-5 sm:py-6 space-y-5`}>
          {actions && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)] truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                    {subtitle}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
