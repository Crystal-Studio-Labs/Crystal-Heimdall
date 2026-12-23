import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  Globe,
  Search,
  Share2,
  ExternalLink,
  Volume2,
  VolumeX,
  Lock,
  Activity,
  LayoutDashboard,
  LogOut,
  Rss,
  ChevronDown,
  ChevronUp,
  BellRing,
  Sun,
  Moon
} from "lucide-react";
import HeartbeatBars, { HistoryBlock } from "../components/HeartbeatBars";
import SubscribeModal from "../components/SubscribeModal";
import MaintenanceBanner, { MaintenanceItem } from "../components/MaintenanceBanner";
import IncidentStepper from "../components/IncidentStepper";
import { useToast } from "../lib/ToastContext";
import { isAudioMuted, setAudioMuted, playCriticalAlarm, playTestSound } from "../lib/audioAlerts";
import { isOperatorAuthenticated, clearAuthToken, getSessionInfo } from "../lib/api";
import { getAppearanceMode, toggleAppearanceMode, AppearanceMode } from "../lib/theme";
import SEO from "../components/SEO";

interface PublicService {
  id: string;
  name: string;
  type: string;
  group_name?: string;
  status: "healthy" | "warning" | "critical" | "maintenance";
  latency_ms: number;
  uptime_pct: number;
  is_maintenance?: number;
  historyBlocks: HistoryBlock[];
}

interface IncidentUpdateItem {
  id: string;
  status: string;
  message: string;
  created_at: number;
}

interface IncidentNotice {
  id: string;
  title: string;
  message?: string;
  severity: "info" | "warning" | "critical";
  status: "active" | "acknowledged" | "resolved";
  first_seen_at: number;
  last_seen_at: number;
  occurrences_count?: number;
  updates?: IncidentUpdateItem[];
}

interface StatusPageSettings {
  page_title?: string;
  page_description?: string;
  announcement_banner?: string;
  announcement_type?: "none" | "info" | "warning" | "critical";
  show_sla?: string | boolean;
  show_incidents?: string | boolean;
  footer_text?: string;
  support_url?: string;
}

type StatusFilter = "all" | "healthy" | "warning" | "critical" | "maintenance";

export default function StatusPage() {
  const toast = useToast();
  const [muted, setMuted] = useState(isAudioMuted());
  const [appearance, setAppearance] = useState<AppearanceMode>(() => getAppearanceMode());
  const [isAuthenticated, setIsAuthenticated] = useState(() => isOperatorAuthenticated());
  const session = getSessionInfo();

  const [data, setData] = useState<{
    overallStatus: "operational" | "degraded" | "outage";
    avgUptime: number;
    lastUpdated: string;
    services: PublicService[];
    recentIncidents: IncidentNotice[];
    settings?: StatusPageSettings;
  } | null>(() => {
    try {
      const cached = localStorage.getItem("heimdall_status_cache");
      if (cached) {
        return JSON.parse(cached);
      }
    } catch {
      // Ignore cache parse error
    }
    return null;
  });

  const [isLoading, setIsLoading] = useState(() => {
    try {
      const cached = localStorage.getItem("heimdall_status_cache");
      return !cached;
    } catch {
      return true;
    }
  });
  const [nextSyncSeconds, setNextSyncSeconds] = useState(30);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [expandedIncidents, setExpandedIncidents] = useState<Record<string, boolean>>({});
  const [isSubscribeOpen, setIsSubscribeOpen] = useState(false);
  const [maintenanceWindows, setMaintenanceWindows] = useState<MaintenanceItem[]>(() => {
    try {
      const cached = localStorage.getItem("heimdall_maintenance_cache");
      if (cached) {
        return JSON.parse(cached);
      }
    } catch {
      // Ignore
    }
    return [];
  });
  const prevStatusRef = useRef<string | null>(null);

  const fetchStatus = async (): Promise<boolean> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const [res, maintRes] = await Promise.allSettled([
        fetch("/api/v1/status", { signal: controller.signal }),
        fetch("/api/v1/maintenance", { signal: controller.signal }),
      ]);
      clearTimeout(timeoutId);

      if (maintRes.status === "fulfilled" && maintRes.value.ok) {
        const mData = await maintRes.value.json();
        const activeAndUpcoming = [...(mData.active || []), ...(mData.upcoming || [])];
        setMaintenanceWindows(activeAndUpcoming);
        try {
          localStorage.setItem("heimdall_maintenance_cache", JSON.stringify(activeAndUpcoming));
        } catch {
          // Ignore storage quota errors
        }
      }

      if (res.status === "fulfilled") {
        if (res.value.status === 429) {
          return false;
        }
        if (res.value.ok) {
          const json = await res.value.json();
          setData(json);
          try {
            localStorage.setItem("heimdall_status_cache", JSON.stringify(json));
          } catch {
            // Ignore storage quota errors
          }

          // Sound alarm detection
          if (json.overallStatus === "outage" && prevStatusRef.current && prevStatusRef.current !== "outage") {
            playCriticalAlarm();
            toast.error("Telemetry alarm: service outage detected across monitored targets.");
          }
          prevStatusRef.current = json.overallStatus;
          return true;
        }
      }
      return false;
    } catch (err) {
      clearTimeout(timeoutId);
      console.error(err);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  // Initial load & real-time SSE stream
  useEffect(() => {
    fetchStatus();

    let evtSource: EventSource | null = null;
    try {
      evtSource = new EventSource("/api/v1/status/stream");
      evtSource.addEventListener("status_update", () => {
        fetchStatus();
      });
      evtSource.onerror = () => {
        // Prevent aggressive browser reconnection storms on serverless hosts
        if (evtSource) {
          evtSource.close();
          evtSource = null;
        }
      };
    } catch {
      // EventSource not supported
    }

    return () => {
      if (evtSource) {
        evtSource.close();
      }
    };
  }, []);

  // 1-second cadence timer for background auto-sync countdown (every 30s)
  useEffect(() => {
    const timer = setInterval(() => {
      setNextSyncSeconds((prev) => {
        if (prev <= 1) {
          fetchStatus();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const handleToggleAppearance = () => {
    const next = toggleAppearanceMode();
    setAppearance(next);
  };

  const handleShareStatus = () => {
    navigator.clipboard.writeText(window.location.origin);
    toast.success("Public status URL copied to clipboard!");
  };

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

  if (isLoading && !data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-[var(--text-primary)]">
        <div className="glass-panel rounded-3xl flex flex-col items-center space-y-4 px-10 py-9">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
            <RefreshCw className="w-6 h-6 animate-spin" />
          </div>
          <span className="text-sm font-medium text-[var(--text-secondary)]">
            Syncing telemetry conduits…
          </span>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-[var(--text-primary)]">
        <div className="glass-panel rounded-3xl flex flex-col items-center space-y-4 p-8 sm:p-10 max-w-md text-center border-amber-500/30">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
              Telemetry handshake in progress
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              The telemetry API is warming up or synchronizing with database replicas.
            </p>
          </div>
          <button
            onClick={() => {
              setIsLoading(true);
              fetchStatus();
            }}
            className="btn-primary rounded-full px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry Sync</span>
          </button>
        </div>
      </div>
    );
  }

  const isAllGood = data.overallStatus === "operational";
  const isDegraded = data.overallStatus === "degraded";

  const settings = data.settings || {};
  const showSla = settings.show_sla === true || settings.show_sla === "true" || settings.show_sla === undefined;
  const showIncidents = settings.show_incidents === true || settings.show_incidents === "true" || settings.show_incidents === undefined;
  const announcementType = settings.announcement_type || "none";
  const announcementBanner = settings.announcement_banner || "";

  // Status fleet counts
  const totalCount = data.services.length;
  const healthyCount = data.services.filter((s) => s.status === "healthy" && s.is_maintenance !== 1).length;
  const warningCount = data.services.filter((s) => s.status === "warning").length;
  const criticalCount = data.services.filter((s) => s.status === "critical").length;
  const maintenanceCount = data.services.filter((s) => s.status === "maintenance" || s.is_maintenance === 1).length;

  // Filter Services by search query and status filter
  const filteredServices = data.services.filter((s) => {
    const isMaint = s.status === "maintenance" || s.is_maintenance === 1;
    if (statusFilter === "healthy" && (s.status !== "healthy" || isMaint)) return false;
    if (statusFilter === "warning" && s.status !== "warning") return false;
    if (statusFilter === "critical" && s.status !== "critical") return false;
    if (statusFilter === "maintenance" && !isMaint) return false;

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.type.toLowerCase().includes(q) ||
      (s.group_name && s.group_name.toLowerCase().includes(q))
    );
  });

  // Group services by group_name
  const groupedServices = filteredServices.reduce((acc, svc) => {
    const group = svc.group_name || "Production";
    if (!acc[group]) acc[group] = [];
    acc[group].push(svc);
    return acc;
  }, {} as Record<string, PublicService[]>);

  const activeIncidents = data.recentIncidents.filter((inc) => inc.status !== "resolved");
  const resolvedIncidents = data.recentIncidents.filter((inc) => inc.status === "resolved");

  const filterTabs: { id: StatusFilter; label: string; count: number; activeClasses: string }[] = [
    {
      id: "all",
      label: "All",
      count: totalCount,
      activeClasses: "glass-pill-active text-[var(--text-primary)] font-semibold",
    },
    {
      id: "healthy",
      label: "Operational",
      count: healthyCount,
      activeClasses:
        "glass-pill-active bg-emerald-500/15 border-emerald-600/45 dark:bg-emerald-500/20 dark:border-emerald-400/45 text-emerald-800 dark:text-emerald-200 font-semibold",
    },
    {
      id: "warning",
      label: "Degraded",
      count: warningCount,
      activeClasses:
        "glass-pill-active bg-amber-500/15 border-amber-600/45 dark:bg-amber-500/20 dark:border-amber-400/45 text-amber-900 dark:text-amber-200 font-semibold",
    },
    {
      id: "critical",
      label: "Outages",
      count: criticalCount,
      activeClasses:
        "glass-pill-active bg-rose-500/15 border-rose-600/45 dark:bg-rose-500/20 dark:border-rose-400/45 text-rose-800 dark:text-rose-200 font-semibold",
    },
    {
      id: "maintenance",
      label: "Maintenance",
      count: maintenanceCount,
      activeClasses:
        "glass-pill-active bg-sky-500/15 border-sky-600/45 dark:bg-sky-500/20 dark:border-sky-400/45 text-sky-800 dark:text-sky-200 font-semibold",
    },
  ];

  return (
    <div className="min-h-screen text-[var(--text-primary)] pb-24 md:pb-8 relative overflow-x-clip">
      <SEO
        title={settings.page_title || "Crystal Heimdall // System Status"}
        description={settings.page_description || "Continuous multi-point health monitoring across all public platforms, APIs, and microservices for Crystal Studio Labs."}
        canonicalPath="/"
        keywords={["Crystal Heimdall", "Status Page", "Uptime Robot", "Uptime Kuma", "Crystal Studio Labs", "Incident History", "System Health"]}
      />

      {/* Floating Frosted Glass Header */}
      <header className="sticky top-0 z-30 px-3 sm:px-6 pt-3">
        <div className="max-w-4xl mx-auto glass-panel rounded-full px-3.5 sm:px-5 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-8 h-8 rounded-full bg-emerald-500/15 border border-emerald-600/30 dark:border-emerald-400/30 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0 shadow-[0_0_16px_rgba(16,185,129,0.2)]">
              <Activity className="w-4 h-4" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-[var(--text-primary)] text-sm font-semibold tracking-tight truncate max-w-[140px] sm:max-w-xs leading-tight">
                {settings.page_title || "Crystal Heimdall"}
              </span>
              <span className="text-[11px] text-[var(--text-muted)] leading-tight hidden sm:block">
                System Status
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Appearance Toggle */}
            <button
              type="button"
              onClick={handleToggleAppearance}
              className="glass-pill p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] transition flex items-center justify-center"
              title={appearance === "dark" ? "Switch to Light Frost Glass" : "Switch to Dark Liquid Glass"}
              aria-label={appearance === "dark" ? "Switch to Light Frost Glass" : "Switch to Dark Liquid Glass"}
            >
              {appearance === "dark" ? (
                <Sun className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-300" />
              )}
            </button>

            {/* Audio Siren Toggle */}
            <button
              type="button"
              onClick={handleToggleSound}
              className={`rounded-full px-2.5 py-1.5 border flex items-center gap-1.5 text-xs font-medium transition ${
                muted
                  ? "glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  : "bg-rose-500/15 border-rose-600/40 dark:border-rose-400/40 text-rose-700 dark:text-rose-300 shadow-[0_0_16px_rgba(244,63,94,0.2)]"
              }`}
              title={muted ? "Unmute Siren Alerts" : "Siren Alerts Armed (Audio Alert on downtime)"}
            >
              {muted ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-rose-700 dark:text-rose-300 animate-pulse" />
              )}
              <span className="hidden md:inline">{muted ? "Muted" : "Alarm"}</span>
            </button>

            {/* Live Auto-Sync Ticker */}
            <div
              className="hidden sm:flex glass-pill items-center gap-1.5 px-3 py-1.5 text-[11px] text-[var(--text-secondary)]"
              title="Continuous background telemetry auto-sync cadence"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 inline-block animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.7)]" />
              <span className="font-medium">Auto-Sync</span>
              <span className="font-mono tabular-nums text-[var(--text-muted)]">{nextSyncSeconds}s</span>
            </div>

            {/* Public Subscribe to Updates Button */}
            <button
              type="button"
              onClick={() => setIsSubscribeOpen(true)}
              className="rounded-full px-3 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-600/35 dark:border-emerald-400/35 text-emerald-700 dark:text-emerald-300 font-medium transition flex items-center gap-1.5 text-xs"
              title="Subscribe to instant email and webhook outage alerts"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Subscribe</span>
            </button>

            {/* Operator Session Pill */}
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="btn-primary rounded-full px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5"
                title={`Active session (~${session.daysRemaining}d left). Return to Command Deck`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Deck</span>
              </Link>
            ) : (
              <Link
                to="/login"
                className="hidden sm:flex glass-pill px-3 py-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] text-xs font-medium transition items-center gap-1.5"
                title="Operator Login"
              >
                <Lock className="w-3 h-3 text-cyan-700 dark:text-cyan-300" />
                <span>Login</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        {/* Scheduled & Active Maintenance Banners */}
        <MaintenanceBanner maintenanceWindows={maintenanceWindows} />

        {/* Luminous Frosted Hero Status Banner */}
        <section
          className={`glass-panel rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 relative overflow-hidden transition-all ${
            isAllGood
              ? "border-emerald-500/30"
              : isDegraded
              ? "border-amber-500/35"
              : "border-rose-500/40"
          }`}
        >
          {/* Ambient internal tint glow */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -top-24 -left-16 w-72 h-72 rounded-full blur-3xl opacity-25 ${
              isAllGood ? "bg-emerald-400" : isDegraded ? "bg-amber-400" : "bg-rose-500"
            }`}
          />

          <div className="relative flex items-center gap-4 min-w-0">
            <div
              className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0 border ${
                isAllGood
                  ? "bg-emerald-500/15 border-emerald-600/35 dark:border-emerald-400/35 text-emerald-700 dark:text-emerald-300 shadow-[0_0_28px_rgba(16,185,129,0.28)]"
                  : isDegraded
                  ? "bg-amber-500/15 border-amber-600/35 dark:border-amber-400/35 text-amber-700 dark:text-amber-300 shadow-[0_0_28px_rgba(245,158,11,0.28)]"
                  : "bg-rose-500/15 border-rose-600/40 dark:border-rose-400/40 text-rose-700 dark:text-rose-300 shadow-[0_0_28px_rgba(244,63,94,0.32)]"
              }`}
            >
              {isAllGood ? (
                <CheckCircle2 className="w-6 h-6 sm:w-7 sm:h-7" />
              ) : isDegraded ? (
                <AlertTriangle className="w-6 h-6 sm:w-7 sm:h-7" />
              ) : (
                <AlertCircle className="w-6 h-6 sm:w-7 sm:h-7 animate-pulse" />
              )}
            </div>

            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                  {isAllGood
                    ? "All Systems Operational"
                    : isDegraded
                    ? "Partial Service Disruption"
                    : "Active Service Outage"}
                </h1>
              </div>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-md sm:max-w-lg text-balance">
                {settings.page_description || "Continuous multi-point health monitoring across all public services."}
              </p>
            </div>
          </div>

          {(showSla || data.services.length > 0) && (
            <div className="relative w-full sm:w-auto flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1.5 sm:gap-1 pt-3 sm:pt-0 border-t sm:border-t-0 border-[var(--glass-border)] shrink-0">
              <div className="glass-pill px-4 py-2 flex items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5">
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-60 ${
                      isAllGood ? "bg-emerald-400" : isDegraded ? "bg-amber-400" : "bg-rose-400"
                    }`}
                  />
                  <span
                    className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                      isAllGood ? "bg-emerald-600 dark:bg-emerald-400" : isDegraded ? "bg-amber-500 dark:bg-amber-400" : "bg-rose-600 dark:bg-rose-400"
                    }`}
                  />
                </span>
                <span className="font-mono tabular-nums text-base sm:text-lg font-bold text-emerald-700 dark:text-emerald-300">
                  {data.avgUptime ?? 100}%
                </span>
                <span className="text-xs text-[var(--text-secondary)] font-medium">Uptime</span>
              </div>
              <span className="text-[11px] text-[var(--text-muted)] pr-1 sm:pr-2">
                30-day rolling window
              </span>
            </div>
          )}
        </section>

        {/* Broadcast Announcement Banner */}
        {announcementType !== "none" && announcementBanner && (
          <div
            className={`rounded-2xl p-4 flex items-start gap-3 ${
              announcementType === "critical"
                ? "glass-notice-critical text-rose-900 dark:text-rose-100"
                : announcementType === "warning"
                ? "glass-notice-warning text-amber-900 dark:text-amber-100"
                : "glass-notice-info text-cyan-900 dark:text-cyan-100"
            }`}
          >
            <AlertTriangle
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                announcementType === "critical"
                  ? "text-rose-700 dark:text-rose-300"
                  : announcementType === "warning"
                  ? "text-amber-700 dark:text-amber-300"
                  : "text-cyan-700 dark:text-cyan-300"
              }`}
            />
            <div className="space-y-0.5 text-sm">
              <span className="font-semibold block text-xs">Notice</span>
              <p className="leading-relaxed">{announcementBanner}</p>
            </div>
          </div>
        )}

        {/* Filter Bar & Frosted Search Pill */}
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none z-10" />
              <input
                type="text"
                placeholder="Search services, groups, protocols…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="glass-input rounded-full w-full py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>

            <div
              className="glass-pill px-3 py-2 text-xs text-[var(--text-secondary)] shrink-0 inline-flex items-center gap-1.5 whitespace-nowrap"
              title={`Showing ${filteredServices.length} of ${totalCount} monitored targets`}
            >
              <span className="hidden sm:inline text-[var(--text-muted)]">Showing</span>
              <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                {filteredServices.length}
              </span>
              <span className="text-[var(--text-muted)]">/</span>
              <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                {totalCount}
              </span>
            </div>
          </div>

          {/* Segmented Frosted Status Filter Track */}
          <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-2xl sm:rounded-full bg-[var(--glass-pill-bg)] border border-[var(--glass-border)] w-full sm:w-auto">
            {filterTabs.map((tab) => {
              const isActive = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`rounded-full px-3 py-1.5 text-xs border transition inline-flex items-center gap-1.5 ${
                    isActive
                      ? tab.activeClasses
                      : "border-transparent font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded-full ${
                      isActive
                        ? "bg-black/10 dark:bg-white/15"
                        : "bg-black/5 dark:bg-white/10"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Grouped Frosted Service Rows */}
        <div className="space-y-6">
          {Object.keys(groupedServices).length === 0 ? (
            <div className="glass-panel rounded-3xl p-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-[var(--glass-surface-elevated)] border border-[var(--glass-border)] flex items-center justify-center mx-auto text-[var(--text-muted)]">
                <Globe className="w-6 h-6" />
              </div>
              <h3 className="font-semibold text-[var(--text-primary)] text-sm">
                No public services found
              </h3>
              <p className="text-sm text-[var(--text-secondary)]">
                {searchQuery ? "No services match your search query." : "No services are currently flagged as public."}
              </p>
            </div>
          ) : (
            Object.entries(groupedServices).map(([group, svcs]) => {
              const gOk = svcs.filter((s) => s.status === "healthy" && s.is_maintenance !== 1).length;
              const gWarn = svcs.filter((s) => s.status === "warning").length;
              const gCrit = svcs.filter((s) => s.status === "critical").length;
              const gMaint = svcs.filter((s) => s.status === "maintenance" || s.is_maintenance === 1).length;

              return (
                <section key={group} className="space-y-2.5">
                  <div className="flex items-center justify-between px-2">
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="w-2 h-2 rounded-full bg-cyan-500 dark:bg-cyan-400 inline-block shadow-[0_0_8px_rgba(34,211,238,0.6)]" />
                      <h2 className="text-sm font-semibold text-[var(--text-primary)] tracking-tight">
                        {group}
                      </h2>
                      <span className="font-mono tabular-nums text-xs text-[var(--text-muted)]">
                        {svcs.length}
                      </span>
                      <div className="flex items-center gap-2 text-xs">
                        {gOk > 0 && (
                          <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                            <span className="font-mono tabular-nums">{gOk}</span> ok
                          </span>
                        )}
                        {gWarn > 0 && (
                          <span className="text-amber-800 dark:text-amber-300 font-medium">
                            <span className="font-mono tabular-nums">{gWarn}</span> warn
                          </span>
                        )}
                        {gCrit > 0 && (
                          <span className="text-rose-700 dark:text-rose-300 font-medium">
                            <span className="font-mono tabular-nums">{gCrit}</span> down
                          </span>
                        )}
                        {gMaint > 0 && (
                          <span className="text-sky-700 dark:text-sky-300 font-medium">
                            <span className="font-mono tabular-nums">{gMaint}</span> maint
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="text-xs text-[var(--text-muted)] hidden sm:inline">
                      30-day availability
                    </span>
                  </div>

                  <div className="glass-panel rounded-3xl overflow-hidden divide-y divide-[var(--glass-border)]">
                    {svcs.map((svc) => {
                      const isUp = svc.status === "healthy";
                      const isWarn = svc.status === "warning";
                      const isMaint = svc.status === "maintenance" || svc.is_maintenance === 1;

                      return (
                        <Link
                          key={svc.id}
                          to={`/service/${svc.id}`}
                          className="block p-4 sm:p-5 hover:bg-[var(--glass-surface-hover)] transition space-y-3 group cursor-pointer"
                          title={`Click to view ${svc.name} diagnostics, response time graph & incidents`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-2.5 h-2.5 rounded-full inline-block shrink-0 ${
                                  isMaint
                                    ? "bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.65)]"
                                    : isUp
                                    ? "bg-emerald-500 dark:bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.65)]"
                                    : isWarn
                                    ? "bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.65)]"
                                    : "bg-rose-500 animate-pulse shadow-[0_0_10px_rgba(244,63,94,0.8)]"
                                }`}
                              />
                              <div className="flex items-center gap-2 min-w-0 flex-wrap sm:flex-nowrap">
                                <h3 className="font-semibold text-[var(--text-primary)] text-sm sm:text-[15px] tracking-tight truncate group-hover:text-cyan-700 dark:group-hover:text-cyan-300 transition">
                                  {svc.name}
                                </h3>
                                <span className="glass-pill px-2 py-0.5 text-[10px] sm:text-[11px] font-medium text-[var(--text-secondary)] shrink-0 leading-none">
                                  {svc.type}
                                </span>
                                <span className="hidden sm:inline-flex text-xs font-medium text-cyan-700 dark:text-cyan-300 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                                  Details &rarr;
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-3 text-xs shrink-0">
                              <span className="text-[var(--text-secondary)] font-mono tabular-nums">
                                {svc.latency_ms > 0 ? `${svc.latency_ms}ms` : "Cron"}
                              </span>
                              <span className="text-emerald-700 dark:text-emerald-300 font-semibold font-mono tabular-nums">
                                {svc.uptime_pct || 100}%
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                                  isMaint
                                    ? "bg-sky-500/15 border-sky-600/35 dark:border-sky-400/35 text-sky-700 dark:text-sky-300"
                                    : isUp
                                    ? "bg-emerald-500/15 border-emerald-600/35 dark:border-emerald-400/35 text-emerald-700 dark:text-emerald-300"
                                    : isWarn
                                    ? "bg-amber-500/15 border-amber-600/35 dark:border-amber-400/35 text-amber-800 dark:text-amber-300"
                                    : "bg-rose-500/15 border-rose-600/35 dark:border-rose-400/35 text-rose-700 dark:text-rose-300"
                                }`}
                              >
                                {isMaint ? "Maintenance" : isUp ? "Operational" : isWarn ? "Degraded" : "Outage"}
                              </span>
                            </div>
                          </div>

                          <HeartbeatBars blocks={svc.historyBlocks} compact={true} />
                        </Link>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </div>

        {/* Active Incidents */}
        {activeIncidents.length > 0 && (
          <section className="glass-panel rounded-3xl p-5 sm:p-6 border-rose-500/35 bg-rose-500/10 space-y-4">
            <div className="flex items-center gap-2.5 text-rose-700 dark:text-rose-300 font-semibold text-sm">
              <AlertCircle className="w-4 h-4 animate-pulse shrink-0" />
              <span>
                Active incident in progress (
                <span className="font-mono tabular-nums">{activeIncidents.length}</span>)
              </span>
            </div>
            <div className="space-y-3">
              {activeIncidents.map((inc) => (
                <div
                  key={inc.id}
                  className="glass-card rounded-2xl p-4 space-y-2 border-rose-500/25"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold text-[var(--text-primary)] text-sm">
                      {inc.title}
                    </span>
                    <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums shrink-0">
                      {new Date(inc.last_seen_at).toLocaleTimeString()}
                    </span>
                  </div>
                  {inc.message && (
                    <p className="text-[var(--text-secondary)] text-sm leading-relaxed">
                      {inc.message}
                    </p>
                  )}
                  <IncidentStepper currentStatus={inc.status} firstSeenAt={inc.first_seen_at} compact={true} />
                  <div className="pt-1">
                    <Link
                      to={`/incidents/${inc.id}`}
                      className="text-xs text-cyan-700 dark:text-cyan-300 hover:underline font-medium inline-flex items-center gap-1"
                    >
                      <span>View timeline &amp; diagnostics &rarr;</span>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Past 30-Day Incident History */}
        {showIncidents && (
          <section className="space-y-3 pt-2">
            <div className="flex items-center justify-between px-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2 tracking-tight">
                <span className="w-2 h-2 rounded-full bg-amber-400 inline-block shadow-[0_0_8px_rgba(251,191,36,0.55)]" />
                <span>Incident History</span>
                <span className="text-xs font-normal text-[var(--text-muted)]">Past 30 days</span>
              </h2>
              <Link
                to="/incidents"
                className="glass-pill px-3 py-1 text-xs font-medium text-cyan-700 dark:text-cyan-300 hover:bg-[var(--glass-surface-hover)] transition"
              >
                Archive &rarr;
              </Link>
            </div>

            {resolvedIncidents.length === 0 && activeIncidents.length === 0 ? (
              <div className="glass-card rounded-2xl p-6 text-center space-y-1.5">
                <p className="text-sm text-emerald-700 dark:text-emerald-300 font-medium flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>No incidents reported in the past 30 days</span>
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  All monitored systems operated with nominal availability.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {resolvedIncidents.slice(0, 5).map((inc) => {
                  const isExpanded = !!expandedIncidents[inc.id];
                  const updatesCount = inc.updates?.length || 0;

                  return (
                    <div
                      key={inc.id}
                      className="glass-card rounded-2xl p-4 space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="badge-emerald rounded-full px-2.5 py-0.5 text-[11px] font-medium shrink-0">
                              Resolved
                            </span>
                            <span className="font-semibold text-[var(--text-primary)] text-sm truncate">
                              {inc.title}
                            </span>
                          </div>
                          {inc.message && (
                            <p className="text-[var(--text-secondary)] text-xs truncate max-w-lg">
                              {inc.message}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-auto">
                          <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
                            {new Date(inc.last_seen_at).toLocaleDateString()}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedIncidents((prev) => ({ ...prev, [inc.id]: !prev[inc.id] }))
                            }
                            className="glass-pill px-2.5 py-1 text-xs font-medium text-cyan-700 dark:text-cyan-300 hover:bg-[var(--glass-surface-hover)] flex items-center gap-1 transition"
                            title={isExpanded ? "Collapse timeline updates" : "Expand timeline updates inline"}
                          >
                            <span>
                              {isExpanded ? (
                                "Hide"
                              ) : (
                                <>
                                  Updates (<span className="font-mono tabular-nums">{updatesCount}</span>)
                                </>
                              )}
                            </span>
                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                          <Link
                            to={`/incidents/${inc.id}`}
                            className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium transition"
                          >
                            Postmortem &rarr;
                          </Link>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="pt-3 mt-2 border-t border-[var(--glass-border)] space-y-2.5">
                          <span className="text-xs text-[var(--text-muted)] font-medium block">
                            Chronological Updates
                          </span>
                          {inc.updates && inc.updates.length > 0 ? (
                            <div className="pl-3.5 border-l border-[var(--glass-border)] space-y-2.5">
                              {inc.updates.map((u) => (
                                <div key={u.id} className="space-y-0.5">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs text-cyan-700 dark:text-cyan-300 font-medium capitalize">
                                      {u.status}
                                    </span>
                                    <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                                      {new Date(u.created_at).toLocaleTimeString()}
                                    </span>
                                  </div>
                                  <p className="text-[var(--text-secondary)] text-xs leading-relaxed">
                                    {u.message}
                                  </p>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-[var(--text-muted)] italic">
                              Incident resolved nominally. Detailed postmortem available on dedicated incident page.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Responsive Footer (Mobile + Desktop) */}
        <footer className="mt-8 md:mt-12 border-t border-[var(--glass-border)] pt-5 pb-2 md:pt-6 md:pb-4 text-xs text-[var(--text-muted)]">
          <div className="flex flex-col md:flex-row items-center justify-between gap-3 md:gap-4">
            <div className="flex items-center gap-2 text-center md:text-left">
              <span className="text-[var(--text-primary)] font-medium">
                {settings.footer_text || "Crystal Studio Labs • Autonomous Sentinel"}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-end gap-2">
              <a
                href="/api/v1/rss"
                target="_blank"
                rel="noreferrer"
                className="glass-pill px-3 py-1.5 text-amber-700 dark:text-amber-300 hover:bg-[var(--glass-surface-hover)] inline-flex items-center gap-1.5 font-medium transition"
                title="Subscribe to RSS Outage Feed"
              >
                <Rss className="w-3.5 h-3.5" />
                <span>RSS Feed</span>
              </a>

              <button
                type="button"
                onClick={handleShareStatus}
                className="glass-pill px-3 py-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] inline-flex items-center gap-1.5 font-medium transition"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>

              <a
                href={settings.support_url || "https://github.com/Crystal-Studio-Labs"}
                target="_blank"
                rel="noreferrer"
                className="glass-pill px-3 py-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] inline-flex items-center gap-1.5 font-medium transition"
              >
                <span>GitHub</span>
                <ExternalLink className="w-3 h-3" />
              </a>

              {isAuthenticated && (
                <button
                  type="button"
                  onClick={() => {
                    clearAuthToken();
                    setIsAuthenticated(false);
                    toast.info("Signed out of Operator Console");
                  }}
                  className="glass-pill px-3 py-1.5 text-rose-700 dark:text-rose-300 hover:bg-rose-500/10 font-medium transition inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
              )}
            </div>
          </div>
        </footer>
      </main>

      <SubscribeModal
        isOpen={isSubscribeOpen}
        onClose={() => setIsSubscribeOpen(false)}
      />
    </div>
  );
}
