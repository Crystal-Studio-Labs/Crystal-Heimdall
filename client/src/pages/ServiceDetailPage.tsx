import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Copy,
  Check,
  Clock,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Radio,
  Volume2,
  VolumeX,
  LayoutDashboard,
  Lock,
  Sun,
  Moon,
  FileJson
} from "lucide-react";
import HeartbeatBars, { HistoryBlock } from "../components/HeartbeatBars";
import LatencyHeatmap from "../components/LatencyHeatmap";
import { useToast } from "../lib/ToastContext";
import { isOperatorAuthenticated, getSessionInfo } from "../lib/api";
import { isAudioMuted, setAudioMuted, playTestSound } from "../lib/audioAlerts";
import { getAppearanceMode, toggleAppearanceMode, AppearanceMode } from "../lib/theme";
import SEO from "../components/SEO";

interface TelemetryPoint {
  timestamp: number;
  latency_ms: number;
  status_code: number;
}

interface IncidentUpdate {
  id: string;
  incident_id: string;
  status: string;
  message: string;
  created_at: number;
}

interface IncidentItem {
  id: string;
  service_id: string;
  severity: "info" | "warning" | "critical";
  title: string;
  message?: string;
  status: "active" | "acknowledged" | "resolved";
  first_seen_at: number;
  last_seen_at: number;
  resolved_at?: number;
  updates?: IncidentUpdate[];
}

interface ServiceData {
  service: {
    id: string;
    name: string;
    type: string;
    endpoint?: string;
    group_name: string;
    status: "healthy" | "warning" | "critical" | "maintenance";
    latency_ms: number;
    uptime_pct: number;
    created_at: number;
    last_ping_at?: number;
    is_maintenance?: number;
    port?: number;
    keyword?: string;
    health_check_mode?: "standard" | "signed";
    last_verified_at?: number | null;
    last_health_payload?: string | null;
    historyBlocks: HistoryBlock[];
    stats: {
      uptime_24h: number;
      uptime_7d: number;
      uptime_30d: number;
      avg_latency: number;
      min_latency: number;
      max_latency: number;
      p95_latency: number;
      total_checks_30d: number;
    };
  };
  latencyHistory: TelemetryPoint[];
  incidents: IncidentItem[];
}

function formatHealthPayload(raw?: string | null): string | null {
  if (!raw || !raw.trim()) return null;
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

function getLatencyTextClass(ms: number): string {
  if (ms > 350) return "text-rose-700 dark:text-rose-300";
  if (ms >= 150) return "text-amber-700 dark:text-amber-300";
  return "text-emerald-700 dark:text-emerald-300";
}

function getAvailabilityTextClass(pct: number): string {
  if (pct >= 99) return "text-emerald-700 dark:text-emerald-300";
  if (pct >= 95) return "text-amber-700 dark:text-amber-300";
  return "text-rose-700 dark:text-rose-300";
}

function downsampleTelemetry(points: TelemetryPoint[], maxBuckets = 100): TelemetryPoint[] {
  if (points.length <= 120) return points;
  const bucketSize = points.length / maxBuckets;
  const buckets: TelemetryPoint[] = [];

  for (let i = 0; i < maxBuckets; i++) {
    const start = Math.floor(i * bucketSize);
    const end = Math.min(points.length, Math.floor((i + 1) * bucketSize));
    if (start >= end) continue;

    const slice = points.slice(start, end);
    let sum = 0;
    let peak = slice[0];
    let failed: TelemetryPoint | null = null;

    for (const pt of slice) {
      sum += pt.latency_ms;
      if (pt.latency_ms > peak.latency_ms) peak = pt;
      if (!failed && (pt.status_code >= 400 || pt.status_code === 0)) {
        failed = pt;
      }
    }

    const avg = Math.round(sum / slice.length);
    const mid = slice[Math.floor(slice.length / 2)];
    // Preserve notable latency spikes and error statuses while smoothing normal variance
    const isNotableSpike = peak.latency_ms > avg * 1.45 && peak.latency_ms - avg > 40;

    if (failed) {
      buckets.push({
        timestamp: failed.timestamp,
        latency_ms: Math.max(avg, peak.latency_ms),
        status_code: failed.status_code,
      });
    } else if (isNotableSpike) {
      buckets.push({
        timestamp: peak.timestamp,
        latency_ms: peak.latency_ms,
        status_code: peak.status_code,
      });
    } else {
      buckets.push({
        timestamp: mid.timestamp,
        latency_ms: avg,
        status_code: mid.status_code,
      });
    }
  }

  return buckets;
}

function buildSmoothPath(
  pts: Array<{ x: number; y: number }>,
  minY: number,
  maxY: number
): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  if (pts.length === 2) return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`;

  const clampY = (y: number) => Math.max(minY, Math.min(maxY, y));
  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  const tension = 0.2;

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;

    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = clampY(p1.y + (p2.y - p0.y) * tension);
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = clampY(p2.y - (p3.y - p1.y) * tension);

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }

  return d;
}

export default function ServiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const [data, setData] = useState<ServiceData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [hoveredPoint, setHoveredPoint] = useState<TelemetryPoint | null>(null);
  const [muted, setMuted] = useState(isAudioMuted());
  const [appearance, setAppearance] = useState<AppearanceMode>(() => getAppearanceMode());
  const [nextSync, setNextSync] = useState(30);
  const [latencyRange, setLatencyRange] = useState<"6h" | "12h" | "24h">("24h");

  const isAuthenticated = isOperatorAuthenticated();
  const session = getSessionInfo();

  const fetchServiceData = async () => {
    if (!id) return;
    try {
      const res = await fetch(`/api/v1/services/${id}`);
      if (!res.ok) {
        if (res.status === 404) {
          setError("Target service or monitor not found.");
        } else {
          setError(`Failed to retrieve telemetry conduit (HTTP ${res.status})`);
        }
        return;
      }
      const json = await res.json();
      setData(json);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Network error loading service telemetry");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchServiceData();
  }, [id]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNextSync((prev) => {
        if (prev <= 1) {
          fetchServiceData();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [id]);

  const handleToggleAppearance = () => {
    setAppearance(toggleAppearanceMode());
  };

  const handleCopy = (key: string, text: string, label = "Copied to clipboard!") => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success(label);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleToggleSound = () => {
    const newMuted = !muted;
    setMuted(newMuted);
    setAudioMuted(newMuted);
    if (!newMuted) {
      playTestSound();
      toast.info("Audio siren alarms enabled");
    } else {
      toast.info("Audio siren alarms muted");
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-[var(--text-primary)]">
        <div className="glass-panel rounded-3xl flex flex-col items-center space-y-3 px-10 py-8">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Activity className="w-6 h-6 animate-spin" />
          </div>
          <span className="text-sm font-medium text-[var(--text-secondary)]">
            Connecting to target telemetry…
          </span>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen p-6 sm:p-12 flex items-center justify-center text-[var(--text-primary)]">
        <div className="glass-panel rounded-3xl max-w-lg w-full p-8 border-rose-500/35 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <h1 className="text-lg font-semibold text-[var(--text-primary)]">
              Telemetry target error
            </h1>
          </div>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            {error || "The requested service does not exist or has been marked private by the operator."}
          </p>
          <div className="pt-2">
            <Link
              to="/"
              className="btn-secondary rounded-full inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Status Page</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { service, latencyHistory, incidents } = data;
  const isUp = service.status === "healthy";
  const isWarn = service.status === "warning";
  const isMaint = service.status === "maintenance" || service.is_maintenance === 1;
  const isSignedMode = service.health_check_mode === "signed";
  const isHmacVerified = Boolean(service.last_verified_at && Number(service.last_verified_at) > 0);
  const formattedPayload = formatHealthPayload(service.last_health_payload);

  // SVG Response Time Graph calculations
  const svgWidth = 800;
  const svgHeight = 220;
  const padLeft = 56;
  const padRight = 20;
  const padTop = 24;
  const padBottom = 32;
  const graphW = svgWidth - padLeft - padRight;
  const graphH = svgHeight - padTop - padBottom;

  const now = Date.now();
  const rangeMs =
    latencyRange === "6h"
      ? 6 * 3600 * 1000
      : latencyRange === "12h"
      ? 12 * 3600 * 1000
      : 24 * 3600 * 1000;
  const filteredLatencyHistory = latencyHistory.filter((p) => p.timestamp >= now - rangeMs);
  const activeLatencyHistory =
    filteredLatencyHistory.length >= 2 ? filteredLatencyHistory : latencyHistory;

  const currentMinLatency =
    activeLatencyHistory.length > 0
      ? Math.min(...activeLatencyHistory.map((p) => p.latency_ms))
      : service.stats.min_latency;
  const currentAvgLatency =
    activeLatencyHistory.length > 0
      ? Math.round(
          activeLatencyHistory.reduce((acc, p) => acc + p.latency_ms, 0) /
            activeLatencyHistory.length
        )
      : service.stats.avg_latency;
  const currentPeakLatency =
    activeLatencyHistory.length > 0
      ? Math.max(...activeLatencyHistory.map((p) => p.latency_ms))
      : service.stats.max_latency;
  const sortedLatencies = [...activeLatencyHistory.map((p) => p.latency_ms)].sort((a, b) => a - b);
  const p95Idx = Math.floor(sortedLatencies.length * 0.95);
  const currentP95Latency =
    sortedLatencies.length > 0
      ? sortedLatencies[Math.min(p95Idx, sortedLatencies.length - 1)]
      : service.stats.p95_latency;

  const maxLatencyVal = Math.max(
    ...activeLatencyHistory.map((p) => p.latency_ms),
    currentPeakLatency || 200,
    100
  );
  const yCeil = Math.ceil(maxLatencyVal / 50) * 50;

  const chartPoints = downsampleTelemetry(activeLatencyHistory, 100);
  const isDownsampled = chartPoints.length < activeLatencyHistory.length;
  const hidePointStrokes = chartPoints.length > 60;
  const pointsCount = chartPoints.length;
  const coordinates = chartPoints.map((p, i) => {
    const x =
      pointsCount <= 1
        ? padLeft + graphW / 2
        : padLeft + (i / (pointsCount - 1)) * graphW;
    const yRatio = Math.min(1, Math.max(0, p.latency_ms / yCeil));
    const y = padTop + graphH - yRatio * graphH;
    return { ...p, x, y };
  });

  const linePathD = buildSmoothPath(coordinates, padTop, padTop + graphH);

  const areaPathD =
    coordinates.length > 0
      ? `${linePathD} L ${coordinates[coordinates.length - 1].x.toFixed(2)} ${padTop + graphH} L ${coordinates[0].x.toFixed(2)} ${padTop + graphH} Z`
      : "";

  const activeIncidents = incidents.filter((inc) => inc.status !== "resolved");
  const resolvedIncidents = incidents.filter((inc) => inc.status === "resolved");

  const canonicalOrigin =
    typeof window !== "undefined" &&
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1"
      ? window.location.origin
      : "https://crystal-heimdall.vercel.app";
  const badgeUrl = `${canonicalOrigin}/api/v1/badges/service/${service.id}/status.svg`;
  const markdownEmbed = `[![${service.name} Status](${badgeUrl})](${canonicalOrigin}/service/${service.id})`;

  const gridLineColor = appearance === "dark" ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.1)";
  const axisTextColor = appearance === "dark" ? "#94a3b8" : "#475569";
  const pointStroke = appearance === "dark" ? "#0b1220" : "#ffffff";
  const hoveredCoord = hoveredPoint
    ? coordinates.find((c) => c.timestamp === hoveredPoint.timestamp) || null
    : null;

  return (
    <div className="min-h-screen text-[var(--text-primary)] pb-28 relative overflow-x-clip">
      <SEO
        title={`${service.name} // Status & Telemetry Diagnostics`}
        description={`Real-time health telemetry, response time graph, SLAs, and incident history for ${service.name}.`}
        canonicalPath={`/service/${service.id}`}
        keywords={[service.name, "Telemetry", "API Response Time", "Status Page", "Uptime SLA", service.group_name]}
      />

      {/* Sticky Frosted Glass Header */}
      <header className="sticky top-0 z-30 px-3 sm:px-6 pt-3">
        <div className="max-w-5xl mx-auto glass-panel rounded-full px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium transition shrink-0 group"
              title="Return to System Status"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 group-hover:-translate-x-0.5 transition-transform" />
              <span className="hidden sm:inline">System Status</span>
            </Link>
            <span className="text-[var(--text-muted)] shrink-0">/</span>
            <span className="text-emerald-700 dark:text-emerald-300 font-medium truncate hidden sm:inline">
              {service.group_name}
            </span>
            <span className="text-[var(--text-muted)] shrink-0 hidden sm:inline">/</span>
            <span className="text-[var(--text-primary)] font-semibold truncate max-w-[150px] sm:max-w-xs">
              {service.name}
            </span>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleAppearance}
              className="glass-pill p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] transition"
              title={appearance === "dark" ? "Switch to Light Frost Glass" : "Switch to Dark Liquid Glass"}
              aria-label={appearance === "dark" ? "Switch to Light Frost Glass" : "Switch to Dark Liquid Glass"}
            >
              {appearance === "dark" ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />}
            </button>

            <button
              type="button"
              onClick={handleToggleSound}
              className={`rounded-full px-2.5 py-1.5 border flex items-center gap-1.5 text-xs font-medium transition ${
                muted
                  ? "glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  : "bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300"
              }`}
              title={muted ? "Unmute Siren Alerts" : "Siren Armed"}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 animate-pulse" />}
              <span className="hidden sm:inline">{muted ? "Muted" : "Alarm"}</span>
            </button>

            <div
              className="glass-pill px-3 py-1.5 flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]"
              title="Automatic 30-second background telemetry refresh"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 inline-block animate-pulse" />
              <span className="hidden sm:inline font-medium">Live</span>
              <span className="font-mono tabular-nums text-[var(--text-muted)]">{nextSync}s</span>
            </div>

            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="btn-primary rounded-full px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                title={`Operator Session (~${session.daysRemaining}d left)`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Deck</span>
              </Link>
            ) : (
              <Link
                to="/login"
                className="glass-pill p-2 sm:px-3 sm:py-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium transition inline-flex items-center gap-1.5"
                title="Operator Access"
              >
                <Lock className="w-3 h-3" />
                <span className="hidden sm:inline">Login</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        {/* Service Hero Diagnostics Banner */}
        <section
          className={`glass-panel rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden ${
            isMaint
              ? "border-sky-500/35"
              : isUp
              ? "border-emerald-500/30"
              : isWarn
              ? "border-amber-500/35"
              : "border-rose-500/40"
          }`}
        >
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -top-24 -left-16 w-72 h-72 rounded-full blur-3xl opacity-20 ${
              isMaint ? "bg-sky-400" : isUp ? "bg-emerald-400" : isWarn ? "bg-amber-400" : "bg-rose-500"
            }`}
          />

          <div className="relative flex items-start sm:items-center gap-4 min-w-0">
            <div
              className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0 border ${
                isMaint
                  ? "bg-sky-500/15 border-sky-500/35 text-sky-700 dark:text-sky-300"
                  : isUp
                  ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.22)]"
                  : isWarn
                  ? "bg-amber-500/15 border-amber-500/35 text-amber-700 dark:text-amber-300"
                  : "bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300"
              }`}
            >
              {isMaint ? (
                <Radio className="w-6 h-6 animate-pulse" />
              ) : isUp ? (
                <CheckCircle2 className="w-6 h-6" />
              ) : isWarn ? (
                <AlertTriangle className="w-6 h-6" />
              ) : (
                <AlertCircle className="w-6 h-6 animate-pulse" />
              )}
            </div>

            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)] truncate">
                  {service.name}
                </h1>
                <span className="glass-pill px-2.5 py-0.5 text-xs text-[var(--text-secondary)] font-medium">
                  {service.group_name}
                </span>
                <span className="badge-emerald rounded-full px-2.5 py-0.5 text-xs font-medium">
                  {service.type}
                </span>

                {/* Explicit Probe Verification Pill */}
                {isHmacVerified ? (
                  <span
                    className="badge-emerald rounded-full px-2.5 py-0.5 text-xs font-medium inline-flex items-center gap-1 cursor-help"
                    title={`Cryptographically verified via HMAC-SHA256 signature. Last verified ${new Date(Number(service.last_verified_at)).toLocaleString()}.`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>HMAC-Verified</span>
                  </span>
                ) : isSignedMode ? (
                  <span
                    className="badge-amber rounded-full px-2.5 py-0.5 text-xs font-medium inline-flex items-center gap-1 cursor-help"
                    title="Signed health checks are enabled for this target, awaiting first valid HMAC-SHA256 verified payload."
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>HMAC Pending</span>
                  </span>
                ) : (
                  <span
                    className="glass-pill px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)] inline-flex items-center gap-1 cursor-help"
                    title="Standard HTTP/TCP reachability probe (no HMAC signature required)."
                  >
                    <Shield className="w-3 h-3 text-cyan-700 dark:text-cyan-300" />
                    <span>Standard Probe</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
                {service.endpoint && (
                  <span className="truncate max-w-sm sm:max-w-md font-mono">
                    {service.endpoint}
                  </span>
                )}
                {service.port && (
                  <span>
                    Port <span className="font-mono tabular-nums text-[var(--text-primary)]">{service.port}</span>
                  </span>
                )}
                {service.created_at > 0 && (
                  <span className="text-[var(--text-muted)]">
                    Enrolled{" "}
                    <span className="font-mono tabular-nums">
                      {new Date(Number(service.created_at)).toLocaleDateString()}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="relative flex items-center shrink-0 self-start md:self-center">
            <span
              className={`rounded-full px-4 py-1.5 text-xs font-semibold border ${
                isMaint
                  ? "bg-sky-500/15 border-sky-500/35 text-sky-700 dark:text-sky-300"
                  : isUp
                  ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300 shadow-[0_0_18px_rgba(16,185,129,0.2)]"
                  : isWarn
                  ? "bg-amber-500/15 border-amber-500/35 text-amber-700 dark:text-amber-300"
                  : "bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300"
              }`}
            >
              {isMaint ? "Maintenance" : isUp ? "Operational" : isWarn ? "Degraded" : "Outage"}
            </span>
          </div>
        </section>

        {/* 4-Column Multi-Window SLA & Metrics Grid */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)] font-medium block">24-hour SLA</span>
            <div className={`text-2xl sm:text-3xl font-semibold font-mono tabular-nums tracking-tight ${getAvailabilityTextClass(service.stats.uptime_24h)}`}>
              {service.stats.uptime_24h}%
            </div>
            <span className="text-xs text-[var(--text-muted)] block">Past 24h checks</span>
          </div>

          <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)] font-medium block">7-day SLA</span>
            <div className={`text-2xl sm:text-3xl font-semibold font-mono tabular-nums tracking-tight ${getAvailabilityTextClass(service.stats.uptime_7d)}`}>
              {service.stats.uptime_7d}%
            </div>
            <span className="text-xs text-[var(--text-muted)] block">Rolling weekly window</span>
          </div>

          <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)] font-medium block">30-day availability</span>
            <div className={`text-2xl sm:text-3xl font-semibold font-mono tabular-nums tracking-tight ${getAvailabilityTextClass(service.stats.uptime_30d)}`}>
              {service.stats.uptime_30d}%
            </div>
            <span className="text-xs text-[var(--text-muted)] block">30-day telemetry ledger</span>
          </div>

          <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)] font-medium block">Response time (avg)</span>
            <div className={`text-2xl sm:text-3xl font-semibold font-mono tabular-nums tracking-tight ${getLatencyTextClass(service.latency_ms)}`}>
              {service.latency_ms > 0 ? `${service.latency_ms}ms` : "0ms"}
            </div>
            <span className="text-xs text-[var(--text-muted)] block">
              P95{" "}
              <span className={`font-mono tabular-nums font-semibold ${getLatencyTextClass(service.stats.p95_latency)}`}>
                {service.stats.p95_latency}ms
              </span>
            </span>
          </div>
        </section>

        {/* 30-Day Heartbeat Strip Card */}
        <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>30-day heartbeat availability</span>
            </h2>
            <span className="glass-pill px-2.5 py-0.5 text-xs text-[var(--text-secondary)]">
              <span className="font-mono tabular-nums text-[var(--text-primary)] font-medium">
                {service.stats.total_checks_30d}
              </span>{" "}
              probes
            </span>
          </div>

          <HeartbeatBars blocks={service.historyBlocks} compact={false} />
        </section>

        {/* API Response Time Graph Card */}
        <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--glass-border)] pb-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                API response time telemetry
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="glass-pill p-0.5 flex items-center text-xs">
                {(["6h", "12h", "24h"] as const).map((range) => (
                  <button
                    key={range}
                    type="button"
                    onClick={() => setLatencyRange(range)}
                    className={`rounded-full px-3 py-1 font-mono tabular-nums text-xs font-medium transition ${
                      latencyRange === range
                        ? "bg-cyan-700 dark:bg-cyan-400 text-white dark:text-slate-950 font-semibold shadow-sm"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {range}
                  </button>
                ))}
              </div>

              {/* Rounded Latency Pills */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="glass-pill px-2.5 py-1 text-[var(--text-secondary)]">
                  Min <strong className="font-mono tabular-nums text-[var(--text-primary)] ml-1">{currentMinLatency}ms</strong>
                </span>
                <span className="glass-pill px-2.5 py-1 text-[var(--text-secondary)]">
                  Avg <strong className={`font-mono tabular-nums ml-1 ${getLatencyTextClass(currentAvgLatency)}`}>{currentAvgLatency}ms</strong>
                </span>
                <span className="glass-pill px-2.5 py-1 text-[var(--text-secondary)]">
                  P95 <strong className={`font-mono tabular-nums ml-1 ${getLatencyTextClass(currentP95Latency)}`}>{currentP95Latency}ms</strong>
                </span>
                <span className="glass-pill px-2.5 py-1 text-[var(--text-secondary)]">
                  Peak <strong className={`font-mono tabular-nums ml-1 ${getLatencyTextClass(currentPeakLatency)}`}>{currentPeakLatency}ms</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="relative rounded-2xl bg-[var(--glass-input-bg)] border border-[var(--glass-border)] p-3 sm:p-4 overflow-hidden">
            {hoveredPoint && (
              <div className="glass-panel rounded-full absolute top-3 right-3 px-3.5 py-1.5 text-xs flex items-center gap-3 pointer-events-none z-10">
                <span className="text-[var(--text-secondary)] font-mono tabular-nums">
                  {new Date(hoveredPoint.timestamp).toLocaleTimeString()}
                </span>
                <span className={`font-semibold font-mono tabular-nums ${getLatencyTextClass(hoveredPoint.latency_ms)}`}>
                  {hoveredPoint.latency_ms}ms
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-mono tabular-nums font-medium ${
                    hoveredPoint.status_code >= 400 || hoveredPoint.status_code === 0
                      ? "bg-rose-500/20 text-rose-700 dark:text-rose-300"
                      : "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                  }`}
                >
                  HTTP {hoveredPoint.status_code}
                </span>
              </div>
            )}

            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-48 sm:h-64 overflow-visible"
            >
              <defs>
                <linearGradient id="latencyAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                const y = padTop + graphH - ratio * graphH;
                const val = Math.round(ratio * yCeil);
                return (
                  <g key={idx}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={svgWidth - padRight}
                      y2={y}
                      stroke={gridLineColor}
                      strokeDasharray="3 4"
                    />
                    <text
                      x={padLeft - 10}
                      y={y + 3}
                      fill={axisTextColor}
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                      textAnchor="end"
                    >
                      {val}ms
                    </text>
                  </g>
                );
              })}

              {areaPathD && <path d={areaPathD} fill="url(#latencyAreaGrad)" />}

              {linePathD && (
                <path
                  d={linePathD}
                  fill="none"
                  stroke={appearance === "dark" ? "#22d3ee" : "#0891b2"}
                  strokeWidth="2.25"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}

              {hoveredCoord && (
                <line
                  x1={hoveredCoord.x}
                  y1={padTop}
                  x2={hoveredCoord.x}
                  y2={padTop + graphH}
                  stroke={appearance === "dark" ? "rgba(56,189,248,0.45)" : "rgba(8,145,178,0.4)"}
                  strokeDasharray="3 3"
                  strokeWidth="1.25"
                  pointerEvents="none"
                />
              )}

              {coordinates.map((pt, idx) => {
                const isFail = pt.status_code >= 400 || pt.status_code === 0;
                const isHovered = hoveredPoint?.timestamp === pt.timestamp;
                const hitRadius = hidePointStrokes ? 7 : 6;
                return (
                  <g key={idx}>
                    {(!hidePointStrokes || isFail || isHovered) && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 5 : isFail ? 3.5 : 3}
                        fill={isFail ? "#f43f5e" : appearance === "dark" ? "#22d3ee" : "#0891b2"}
                        stroke={pointStroke}
                        strokeWidth={isHovered || !hidePointStrokes ? "1.6" : "1"}
                        pointerEvents="none"
                        className="transition-all duration-150"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={hitRadius}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredPoint(pt)}
                      onMouseLeave={() => setHoveredPoint(null)}
                    />
                  </g>
                );
              })}
            </svg>

            <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-3 text-xs text-[var(--text-secondary)] border-t border-[var(--glass-border)]">
              <span>{latencyRange === "6h" ? "6 hours ago" : latencyRange === "12h" ? "12 hours ago" : "24 hours ago"}</span>
              <span>
                Live latency probes (<span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">{activeLatencyHistory.length}</span>
                {isDownsampled ? ` · ${chartPoints.length} smoothed buckets` : ""})
              </span>
              <span>Now</span>
            </div>
          </div>
        </section>

        {/* Hourly Latency Percentile Matrix & 24h Heatmap */}
        <LatencyHeatmap telemetry={latencyHistory} serviceName={service.name} />

        {/* Signed Health Payload JSON Container */}
        {formattedPayload && (
          <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--glass-border)] pb-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <FileJson className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Last verified health payload
                </h2>
                {isHmacVerified ? (
                  <span className="badge-emerald rounded-full px-2.5 py-0.5 text-[11px] font-medium inline-flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" />
                    <span>HMAC-SHA256 verified</span>
                  </span>
                ) : (
                  <span className="glass-pill px-2.5 py-0.5 text-[11px] text-[var(--text-muted)]">
                    Unsigned payload
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {service.last_verified_at ? (
                  <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
                    {new Date(Number(service.last_verified_at)).toLocaleString()}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => handleCopy("payload", formattedPayload, "Health payload JSON copied!")}
                  className="glass-pill px-3 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 transition"
                >
                  {copiedKey === "payload" ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <pre className="rounded-2xl bg-[var(--glass-input-bg)] border border-[var(--glass-border)] p-4 overflow-x-auto text-xs font-mono leading-relaxed text-[var(--text-primary)]">
              <code>{formattedPayload}</code>
            </pre>
          </section>
        )}

        {/* Project Incident History Card */}
        <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--glass-border)] pb-3">
            <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>Incident history &amp; postmortems</span>
            </h2>
            <span className="glass-pill px-2.5 py-0.5 text-xs text-[var(--text-muted)]">
              <span className="font-mono tabular-nums text-[var(--text-primary)] font-medium">
                {incidents.length}
              </span>{" "}
              recorded
            </span>
          </div>

          {activeIncidents.length > 0 && (
            <div className="rounded-2xl p-4 bg-rose-500/10 border border-rose-500/35 space-y-3">
              <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-semibold text-sm">
                <AlertCircle className="w-4 h-4 animate-pulse shrink-0" />
                <span>Active outage in progress for this target</span>
              </div>
              {activeIncidents.map((inc) => (
                <div key={inc.id} className="glass-card rounded-2xl p-3.5 space-y-2 border-rose-500/25">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)] text-sm">{inc.title}</span>
                    <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
                      {new Date(inc.first_seen_at).toLocaleTimeString()}
                    </span>
                  </div>
                  {inc.message && <p className="text-[var(--text-secondary)] text-sm">{inc.message}</p>}
                  <Link
                    to={`/incidents/${inc.id}`}
                    className="inline-block text-xs text-cyan-700 dark:text-cyan-300 hover:underline font-medium"
                  >
                    View live incident timeline &rarr;
                  </Link>
                </div>
              ))}
            </div>
          )}

          {resolvedIncidents.length === 0 && activeIncidents.length === 0 ? (
            <div className="rounded-2xl p-6 bg-[var(--glass-input-bg)] border border-[var(--glass-border)] text-center space-y-1.5">
              <p className="text-sm text-emerald-700 dark:text-emerald-300 font-medium flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>No incidents reported for this target in the past 30 days</span>
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Continuous synthetic health checks operated with 100% nominal availability.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {resolvedIncidents.map((inc) => (
                <div key={inc.id} className="glass-card rounded-2xl p-4 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="badge-emerald rounded-full px-2.5 py-0.5 text-[11px] font-medium shrink-0">
                        Resolved
                      </span>
                      <h3 className="font-semibold text-[var(--text-primary)] text-sm truncate">
                        {inc.title}
                      </h3>
                    </div>
                    <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums shrink-0">
                      {new Date(inc.last_seen_at).toLocaleDateString()} •{" "}
                      {new Date(inc.last_seen_at).toLocaleTimeString()}
                    </span>
                  </div>

                  {inc.message && (
                    <p className="text-[var(--text-secondary)] text-sm leading-relaxed">
                      {inc.message}
                    </p>
                  )}

                  {inc.updates && inc.updates.length > 0 && (
                    <div className="pt-2 pl-3.5 border-l border-[var(--glass-border)] space-y-2">
                      <span className="text-xs text-[var(--text-muted)] font-medium block">
                        Chronological updates
                      </span>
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
                  )}

                  <div className="pt-1">
                    <Link
                      to={`/incidents/${inc.id}`}
                      className="text-xs text-cyan-700 dark:text-cyan-300 hover:underline font-medium"
                    >
                      Inspect postmortem report &rarr;
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Project Dynamic SVG Badge & Markdown Embed */}
        <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Dynamic status badge</span>
            </h2>
            <span className="glass-pill px-2.5 py-0.5 text-xs text-[var(--text-muted)]">
              Shields.io compatible
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 py-1">
            <img
              src={badgeUrl}
              alt={`${service.name} Status`}
              className="h-5 w-auto block max-w-full rounded-md"
              onError={(e) => {
                const target = e.currentTarget as HTMLImageElement;
                const fallbackUrl = `https://crystal-heimdall.vercel.app/api/v1/badges/service/${service.id}/status.svg`;
                if (target.src !== fallbackUrl) {
                  target.src = fallbackUrl;
                }
              }}
            />
            <span className="text-xs text-[var(--text-muted)]">
              Renders live operational state and links to this page.
            </span>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)] font-medium block">
              README Markdown embed
            </span>
            <div className="flex flex-col sm:flex-row sm:items-start gap-2.5">
              <div className="flex-1 rounded-2xl bg-[var(--glass-input-bg)] border border-[var(--glass-border)] px-4 py-3 backdrop-blur-md">
                <code className="block text-xs text-cyan-700 dark:text-cyan-300 font-mono leading-relaxed break-all select-all">
                  {markdownEmbed}
                </code>
              </div>
              <button
                type="button"
                onClick={() => handleCopy("badge", markdownEmbed, "Markdown embed snippet copied!")}
                className="btn-secondary rounded-full px-4 py-2.5 text-xs font-medium shrink-0 inline-flex items-center justify-center gap-1.5 self-start"
              >
                {copiedKey === "badge" ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Desktop Footer */}
        <footer className="hidden md:flex mt-12 border-t border-[var(--glass-border)] pt-6 pb-4 text-xs text-[var(--text-muted)] flex-col sm:flex-row items-center justify-between gap-4">
          <span className="text-[var(--text-primary)] font-medium">
            Crystal Studio Labs • Autonomous Sentinel
          </span>
          <Link
            to="/"
            className="glass-pill px-3.5 py-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition font-medium"
          >
            Status Page
          </Link>
        </footer>
      </main>
    </div>
  );
}
