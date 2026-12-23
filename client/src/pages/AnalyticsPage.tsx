import React, { useEffect, useState } from "react";
import Navbar from "../components/Navbar";
import SEO from "../components/SEO";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  ReferenceLine,
} from "recharts";
import {
  BarChart3,
  Zap,
  AlertTriangle,
  RefreshCw,
  Info,
  Layers,
  Server,
  Filter,
} from "lucide-react";
import { useToast } from "../lib/ToastContext";
import { AppearanceMode, getAppearanceMode } from "../lib/theme";

interface MonitorBreakdown {
  id: string;
  name: string;
  type: string;
  endpoint?: string;
  status: "healthy" | "warning" | "critical" | "maintenance";
  is_maintenance?: number;
  uptime24h: number;
  uptime7d: number;
  uptime30d: number;
  currentLatency: number;
  avgLatency: number;
  checksCount24h: number;
}

interface AnalyticsData {
  selectedServiceId: string | null;
  allServices: { id: string; name: string; type: string }[];
  monitorsBreakdown: MonitorBreakdown[];
  latencyTrend: { hour: string; latency: number; errors: number }[];
  percentiles: { p50: number; p95: number; p99: number };
  mttrMinutes: number;
  totalChecks24h: number;
}

export default function AnalyticsPage() {
  const toast = useToast();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [theme, setTheme] = useState<AppearanceMode>(() => getAppearanceMode());

  useEffect(() => {
    const syncTheme = () => {
      const next = document.documentElement.dataset.theme === "light" ? "light" : "dark";
      setTheme(next);
    };
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"],
    });
    return () => observer.disconnect();
  }, []);

  const isDark = theme === "dark";
  const axisTickColor = isDark ? "rgba(203, 213, 225, 0.85)" : "#334155";
  const gridStroke = isDark ? "rgba(255, 255, 255, 0.1)" : "rgba(15, 23, 42, 0.12)";
  const slaLineColor = isDark ? "#fbbf24" : "#b45309";
  const latencyStroke = isDark ? "#34d399" : "#047857";
  const latencyFillStart = isDark ? "#34d399" : "#059669";
  const errorBarFill = isDark ? "#fb7185" : "#be123c";
  const cursorFill = isDark ? "rgba(255, 255, 255, 0.06)" : "rgba(15, 23, 42, 0.05)";

  const fetchAnalytics = async (serviceId?: string | null) => {
    try {
      const url = serviceId
        ? `/api/v1/analytics?service_id=${encodeURIComponent(serviceId)}`
        : "/api/v1/analytics";
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (err) {
      console.error("Failed to load analytics:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics(selectedServiceId);
  }, [selectedServiceId]);

  const handleRecalculate = () => {
    setIsLoading(true);
    fetchAnalytics(selectedServiceId).then(() =>
      toast.info("Performance percentiles and curves recalculated")
    );
  };

  const handleSelectMonitor = (id: string | null) => {
    setIsLoading(true);
    setSelectedServiceId(id);
    const monitorName = id
      ? data?.allServices.find((s) => s.id === id)?.name
      : "All Monitors";
    toast.info(`Filtered telemetry curve to: ${monitorName}`);
  };

  const activeMonitorName = selectedServiceId
    ? data?.allServices.find((s) => s.id === selectedServiceId)?.name || "Selected Target"
    : "Aggregated Fleet Monitors";

  const tooltipStyle: React.CSSProperties = {
    backgroundColor: isDark ? "rgba(15, 23, 42, 0.88)" : "rgba(255, 255, 255, 0.94)",
    borderColor: isDark ? "rgba(255, 255, 255, 0.16)" : "rgba(15, 23, 42, 0.14)",
    borderWidth: "1px",
    borderStyle: "solid",
    borderRadius: "16px",
    backdropFilter: "blur(20px)",
    WebkitBackdropFilter: "blur(20px)",
    color: isDark ? "#f8fafc" : "#0f172a",
    fontSize: "12px",
    padding: "10px 14px",
    boxShadow: isDark
      ? "0 12px 32px rgba(0, 0, 0, 0.45)"
      : "0 12px 28px rgba(15, 23, 42, 0.14)",
  };

  return (
    <div className="min-h-screen text-[var(--text-primary)] flex flex-col relative pb-28">
      <SEO
        title="Telemetry Analytics & SLA Matrix // Crystal Heimdall"
        description="Multi-period availability matrix table (24h, 7d, 30d SLAs), response latency percentiles (P50, P95, P99), and MTTR calculations."
        canonicalPath="/dashboard/analytics"
        noIndex={true}
      />
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Header */}
        <header className="glass-panel p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-700 dark:text-sky-300">
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Performance Telemetry</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              Fleet Analytics &amp; Latency Profiles
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Multi-point availability matrices, 24-hour response curves, and latency percentile tails.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRecalculate}
            disabled={isLoading}
            className="btn-secondary px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 self-start sm:self-auto"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-sky-700 dark:text-sky-400" : ""}`}
            />
            <span>Recalculate Metrics</span>
          </button>
        </header>

        {/* Monitor Selector Bar */}
        <section className="glass-card p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
              <Filter className="w-3.5 h-3.5 text-cyan-700 dark:text-cyan-400" />
              <span>Select monitor target for focused telemetry</span>
            </div>
            <span className="glass-pill px-3 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-200 border border-emerald-600/30 dark:border-emerald-400/30 bg-emerald-500/12 self-start sm:self-auto">
              Scope: {activeMonitorName}
            </span>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleSelectMonitor(null)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
                selectedServiceId === null
                  ? "bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border-cyan-600/45 dark:border-cyan-400/45 shadow-sm"
                  : "bg-[var(--glass-input-bg)] text-[var(--text-secondary)] border-[var(--glass-border)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)]"
              }`}
            >
              All Monitors (Fleet)
            </button>

            {data?.allServices.map((srv) => (
              <button
                type="button"
                key={srv.id}
                onClick={() => handleSelectMonitor(srv.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition inline-flex items-center gap-1.5 ${
                  selectedServiceId === srv.id
                    ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-600/45 dark:border-emerald-400/45 shadow-sm"
                    : "bg-[var(--glass-input-bg)] text-[var(--text-secondary)] border-[var(--glass-border)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)]"
                }`}
              >
                <Server className="w-3 h-3 opacity-70" />
                <span>{srv.name}</span>
                <span className="text-[10px] opacity-60 uppercase">{srv.type}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Metrics Matrix */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="glass-card p-5 space-y-2">
            <span className="text-xs font-medium text-[var(--text-secondary)] block">
              P50 Median
            </span>
            <div className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
              {data?.percentiles.p50 || 0}
              <span className="text-xs font-sans font-medium text-[var(--text-muted)] ml-1">ms</span>
            </div>
            <span className="text-[11px] text-[var(--text-muted)] block">
              Median response time
            </span>
          </div>

          <div className="glass-card p-5 space-y-2">
            <span className="text-xs font-medium text-amber-800 dark:text-amber-300 block">
              P95 Tail SLA
            </span>
            <div className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-300">
              {data?.percentiles.p95 || 0}
              <span className="text-xs font-sans font-medium text-[var(--text-muted)] ml-1">ms</span>
            </div>
            <span className="text-[11px] text-[var(--text-muted)] block">
              95th percentile envelope
            </span>
          </div>

          <div className="glass-card p-5 space-y-2">
            <span className="text-xs font-medium text-rose-800 dark:text-rose-300 block">
              P99 Peak Spike
            </span>
            <div className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-300">
              {data?.percentiles.p99 || 0}
              <span className="text-xs font-sans font-medium text-[var(--text-muted)] ml-1">ms</span>
            </div>
            <span className="text-[11px] text-[var(--text-muted)] block">
              Worst-case edge spike
            </span>
          </div>

          <div className="glass-card p-5 space-y-2">
            <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300 block">
              MTTR Average
            </span>
            <div className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
              {data?.mttrMinutes || 12}
              <span className="text-xs font-sans font-medium text-[var(--text-muted)] ml-1">min</span>
            </div>
            <span className="text-[11px] text-[var(--text-muted)] block">
              Mean time to resolution
            </span>
          </div>

          <div className="glass-card p-5 space-y-2 col-span-2 sm:col-span-1">
            <span className="text-xs font-medium text-sky-800 dark:text-sky-300 block">
              24h Probes
            </span>
            <div className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-sky-700 dark:text-sky-300">
              {data?.totalChecks24h || 0}
            </div>
            <span className="text-[11px] text-[var(--text-muted)] block">
              Synthetic heartbeat tests
            </span>
          </div>
        </section>

        {/* Per-Monitor SLA Breakdown Table */}
        <section className="glass-panel p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--glass-border)]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-600/25 dark:border-emerald-400/25 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
                  Multi-Period Availability Matrix
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                  24-Hour, 7-Day, and 30-Day SLA calculations with real-time ping response tracking
                </p>
              </div>
            </div>
            <span className="badge-emerald px-3 py-1 rounded-full text-[11px] font-semibold self-start sm:self-auto">
              Uptime Kuma Spec
            </span>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-input-bg)]/45">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--glass-border)] text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                  <th className="p-3.5">Monitor Target</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">24h Uptime</th>
                  <th className="p-3.5">7d Uptime</th>
                  <th className="p-3.5">30d SLA</th>
                  <th className="p-3.5">Current Ping</th>
                  <th className="p-3.5">Avg Latency</th>
                  <th className="p-3.5">Checks (24h)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--glass-border)]">
                {data?.monitorsBreakdown && data.monitorsBreakdown.length > 0 ? (
                  data.monitorsBreakdown.map((m) => {
                    const isMaint = m.status === "maintenance" || m.is_maintenance === 1;
                    const isHealthy = m.status === "healthy";
                    return (
                      <tr
                        key={m.id}
                        className="hover:bg-[var(--glass-surface-hover)] transition-colors"
                      >
                        <td className="p-3.5">
                          <div className="font-semibold text-sm text-[var(--text-primary)] flex items-center gap-2">
                            <span>{m.name}</span>
                            <span className="glass-pill px-2 py-0.5 text-[10px] font-mono uppercase text-[var(--text-secondary)] border border-[var(--glass-border)]">
                              {m.type}
                            </span>
                          </div>
                          {m.endpoint && (
                            <span className="text-[11px] font-mono text-[var(--text-muted)] truncate block max-w-xs mt-0.5">
                              {m.endpoint}
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 whitespace-nowrap">
                          {isMaint ? (
                            <span className="badge-sky px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                              Maintenance
                            </span>
                          ) : isHealthy ? (
                            <span className="badge-emerald px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                              Online
                            </span>
                          ) : (
                            <span className="badge-rose px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize">
                              {m.status}
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 font-mono tabular-nums font-semibold">
                          <span
                            className={
                              m.uptime24h >= 99
                                ? "text-emerald-700 dark:text-emerald-300"
                                : "text-amber-700 dark:text-amber-300"
                            }
                          >
                            {m.uptime24h.toFixed(2)}%
                          </span>
                        </td>
                        <td className="p-3.5 font-mono tabular-nums text-[var(--text-secondary)]">
                          {m.uptime7d.toFixed(2)}%
                        </td>
                        <td className="p-3.5 font-mono tabular-nums text-[var(--text-secondary)]">
                          {m.uptime30d.toFixed(2)}%
                        </td>
                        <td className="p-3.5 font-mono tabular-nums font-semibold">
                          <span
                            className={
                              m.currentLatency < 100
                                ? "text-emerald-700 dark:text-emerald-300"
                                : m.currentLatency < 300
                                ? "text-amber-700 dark:text-amber-300"
                                : "text-rose-700 dark:text-rose-300"
                            }
                          >
                            {m.currentLatency}ms
                          </span>
                        </td>
                        <td className="p-3.5 font-mono tabular-nums text-[var(--text-secondary)]">
                          {m.avgLatency}ms
                        </td>
                        <td className="p-3.5 font-mono tabular-nums text-[var(--text-muted)]">
                          {m.checksCount24h}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-sm text-[var(--text-muted)]">
                      No monitors configured. Add targets from the Dashboard.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Latency Trend Area Chart */}
        <section className="glass-panel p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--glass-border)]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-600/25 dark:border-emerald-400/25 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
                  24-Hour Synthetic Latency Profile — {activeMonitorName}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                  Hourly response distribution in milliseconds
                </p>
              </div>
            </div>
            <span className="badge-emerald px-3 py-1 rounded-full text-[11px] font-mono tabular-nums font-semibold self-start sm:self-auto">
              SLA Threshold: &lt;200ms
            </span>
          </div>

          <div className="h-80 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data?.latencyTrend || []}
                margin={{ top: 15, right: 15, left: -16, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="latencyGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={latencyFillStart} stopOpacity={isDark ? 0.38 : 0.28} />
                    <stop offset="95%" stopColor={latencyFillStart} stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={gridStroke}
                  vertical={false}
                />
                <XAxis
                  dataKey="hour"
                  stroke={axisTickColor}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke={axisTickColor}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <ReferenceLine
                  y={200}
                  stroke={slaLineColor}
                  strokeDasharray="4 4"
                  label={{
                    value: "200ms SLA",
                    fill: slaLineColor,
                    fontSize: 10,
                    fontWeight: 600,
                    position: "top",
                  }}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  itemStyle={{
                    color: latencyStroke,
                    fontWeight: 600,
                    fontFamily: "JetBrains Mono, monospace",
                  }}
                  labelStyle={{
                    color: isDark ? "#e2e8f0" : "#0f172a",
                    marginBottom: "4px",
                    fontWeight: 600,
                  }}
                  formatter={(value: number | string) => [`${value} ms`, "Average Latency"]}
                />
                <Area
                  type="monotone"
                  dataKey="latency"
                  stroke={latencyStroke}
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#latencyGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Error Anomaly Histogram */}
        <section className="glass-panel p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--glass-border)]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/15 border border-rose-600/25 dark:border-rose-400/25 flex items-center justify-center text-rose-700 dark:text-rose-400">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
                  Hourly Error &amp; Non-2xx Anomaly Histogram — {activeMonitorName}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                  Network timeouts, 5xx server exceptions, and dropped connections
                </p>
              </div>
            </div>
            <span className="glass-pill px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)] border border-[var(--glass-border)] self-start sm:self-auto">
              Past 24h Window
            </span>
          </div>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data?.latencyTrend || []}
                margin={{ top: 15, right: 15, left: -16, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={gridStroke}
                  vertical={false}
                />
                <XAxis
                  dataKey="hour"
                  stroke={axisTickColor}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke={axisTickColor}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  itemStyle={{
                    color: errorBarFill,
                    fontWeight: 600,
                    fontFamily: "JetBrains Mono, monospace",
                  }}
                  labelStyle={{
                    color: isDark ? "#e2e8f0" : "#0f172a",
                    marginBottom: "4px",
                    fontWeight: 600,
                  }}
                  cursor={{ fill: cursorFill }}
                  formatter={(value: number | string) => [`${value} errors`, "Anomalies"]}
                />
                <Bar dataKey="errors" fill={errorBarFill} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Telemetry Methodology */}
        <section className="glass-card p-6 flex items-start gap-3 border-sky-600/25 dark:border-sky-400/25">
          <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-600/25 dark:border-sky-400/25 flex items-center justify-center text-sky-700 dark:text-sky-400 shrink-0 mt-0.5">
            <Info className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Telemetry Methodology &amp; Uptime Harmonization
            </h3>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Crystal Heimdall calculates multi-window uptime (24H, 7D, 30D) using discrete round-trip probes and heartbeat timeouts. Select individual monitors above to isolate microservice latency spikes and diagnose edge network jitter.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
