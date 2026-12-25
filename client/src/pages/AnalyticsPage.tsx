import React, { useEffect, useState } from "react";
import AdminShell from "../components/AdminShell";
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
  Zap,
  AlertTriangle,
  RefreshCw,
  Info,
  Layers,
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
    backgroundColor: isDark ? "rgba(18, 18, 20, 0.92)" : "rgba(255, 255, 255, 0.96)",
    borderColor: isDark ? "rgba(255, 255, 255, 0.14)" : "rgba(15, 23, 42, 0.12)",
    borderWidth: "1px",
    borderStyle: "solid",
    borderRadius: "14px",
    backdropFilter: "blur(20px)",
    WebkitBackdropFilter: "blur(20px)",
    color: isDark ? "#fafafa" : "#0f172a",
    fontSize: "12px",
    padding: "10px 14px",
    boxShadow: isDark
      ? "0 12px 32px rgba(0, 0, 0, 0.6)"
      : "0 12px 28px rgba(15, 23, 42, 0.12)",
  };

  return (
    <>
      <SEO
        title="Analytics & SLA Matrix // Crystal Heimdall"
        description="Multi-period availability matrix table (24h, 7d, 30d SLAs), response latency percentiles (P50, P95, P99), and MTTR calculations."
        canonicalPath="/dashboard/analytics"
        noIndex={true}
      />
      <AdminShell
        title="Analytics"
        subtitle="Latency profiles, error spikes, and SLA windows"
        actions={
          <>
            <select
              value={selectedServiceId || ""}
              onChange={(e) => handleSelectMonitor(e.target.value || null)}
              aria-label="Filter analytics by monitor"
              className="glass-input rounded-full h-9 px-3.5 pr-8 text-xs font-medium text-[var(--text-primary)] max-w-[220px]"
            >
              <option value="">All Monitors (Fleet)</option>
              {data?.allServices.map((srv) => (
                <option key={srv.id} value={srv.id}>
                  {srv.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleRecalculate}
              disabled={isLoading}
              className="btn-secondary h-9 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-sky-700 dark:text-sky-400" : ""}`}
              />
              <span>Refresh</span>
            </button>
          </>
        }
      >
        {/* Metrics Matrix */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="glass-card p-4 sm:p-5 space-y-1">
            <span className="text-xs font-medium text-[var(--text-secondary)] block">
              P50 Median
            </span>
            <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
              {data?.percentiles.p50 || 0}
              <span className="text-xs font-sans font-medium text-[var(--text-muted)] ml-1">ms</span>
            </div>
            <span className="text-[11px] text-[var(--text-muted)] block">
              Typical response
            </span>
          </div>

          <div className="glass-card p-4 sm:p-5 space-y-1">
            <span className="text-xs font-medium text-amber-800 dark:text-amber-300 block">
              P95 Tail SLA
            </span>
            <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-300">
              {data?.percentiles.p95 || 0}
              <span className="text-xs font-sans font-medium text-[var(--text-muted)] ml-1">ms</span>
            </div>
            <span className="text-[11px] text-[var(--text-muted)] block">
              95th percentile
            </span>
          </div>

          <div className="glass-card p-4 sm:p-5 space-y-1">
            <span className="text-xs font-medium text-rose-800 dark:text-rose-300 block">
              P99 Peak
            </span>
            <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-300">
              {data?.percentiles.p99 || 0}
              <span className="text-xs font-sans font-medium text-[var(--text-muted)] ml-1">ms</span>
            </div>
            <span className="text-[11px] text-[var(--text-muted)] block">
              Worst-case spike
            </span>
          </div>

          <div className="glass-card p-4 sm:p-5 space-y-1">
            <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300 block">
              MTTR Average
            </span>
            <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
              {data?.mttrMinutes || 12}
              <span className="text-xs font-sans font-medium text-[var(--text-muted)] ml-1">min</span>
            </div>
            <span className="text-[11px] text-[var(--text-muted)] block">
              Time to resolution
            </span>
          </div>

          <div className="glass-card p-4 sm:p-5 space-y-1 col-span-2 sm:col-span-1">
            <span className="text-xs font-medium text-sky-800 dark:text-sky-300 block">
              24h Probes
            </span>
            <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-sky-700 dark:text-sky-300">
              {data?.totalChecks24h || 0}
            </div>
            <span className="text-[11px] text-[var(--text-muted)] block">
              Heartbeat checks
            </span>
          </div>
        </section>

        {/* Balanced 2-Column Charts Grid */}
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-5">
          {/* Latency Trend Area Chart */}
          <div className="glass-panel p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--glass-border)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-600/25 dark:border-emerald-400/25 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
                  <Zap className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    24h Latency — {activeMonitorName}
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">Hourly response time (ms)</p>
                </div>
              </div>
              <span className="badge-emerald px-2.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums font-semibold shrink-0">
                &lt;200ms SLA
              </span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={data?.latencyTrend || []}
                  margin={{ top: 12, right: 10, left: -18, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="latencyGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={latencyFillStart} stopOpacity={isDark ? 0.38 : 0.28} />
                      <stop offset="95%" stopColor={latencyFillStart} stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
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
                      color: isDark ? "#e4e4e7" : "#0f172a",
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
          </div>

          {/* Error Anomaly Histogram */}
          <div className="glass-panel p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--glass-border)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-600/25 dark:border-rose-400/25 flex items-center justify-center text-rose-700 dark:text-rose-400 shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    Error Anomalies — {activeMonitorName}
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">Timeouts &amp; non-2xx responses</p>
                </div>
              </div>
              <span className="glass-pill px-2.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] shrink-0">
                24h
              </span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data?.latencyTrend || []}
                  margin={{ top: 12, right: 10, left: -18, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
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
                      color: isDark ? "#e4e4e7" : "#0f172a",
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

        {/* Telemetry Methodology */}
        <section className="glass-card p-5 flex items-start gap-3 border-sky-600/20 dark:border-sky-400/20">
          <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-600/25 dark:border-sky-400/25 flex items-center justify-center text-sky-700 dark:text-sky-400 shrink-0 mt-0.5">
            <Info className="w-4 h-4" />
          </div>
          <div className="space-y-0.5">
            <h3 className="text-xs font-semibold text-[var(--text-primary)]">
              Methodology
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              Multi-window uptime (24H, 7D, 30D) is calculated from discrete round-trip probes and heartbeat timeouts. Use the monitor filter above to isolate individual latency spikes.
            </p>
          </div>
        </section>
      </AdminShell>
    </>
  );
}
