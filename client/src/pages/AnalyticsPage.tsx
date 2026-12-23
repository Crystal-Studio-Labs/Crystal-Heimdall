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
    backgroundColor: "var(--glass-surface-elevated)",
    borderColor: "var(--glass-border)",
    borderWidth: "1px",
    borderStyle: "solid",
    borderRadius: "16px",
    backdropFilter: "blur(20px)",
    WebkitBackdropFilter: "blur(20px)",
    color: "var(--text-primary)",
    fontSize: "12px",
    padding: "10px 14px",
    boxShadow: "0 12px 32px rgba(0, 0, 0, 0.28)",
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
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-600 dark:text-sky-400">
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
              className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-sky-500" : ""}`}
            />
            <span>Recalculate Metrics</span>
          </button>
        </header>

        {/* Monitor Selector Bar */}
        <section className="glass-card p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
              <Filter className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
              <span>Select monitor target for focused telemetry</span>
            </div>
            <span className="glass-pill px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 bg-emerald-500/10 self-start sm:self-auto">
              Scope: {activeMonitorName}
            </span>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleSelectMonitor(null)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
                selectedServiceId === null
                  ? "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/40 shadow-sm"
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
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40 shadow-sm"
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
            <span className="text-xs font-medium text-amber-600 dark:text-amber-400 block">
              P95 Tail SLA
            </span>
            <div className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-300">
              {data?.percentiles.p95 || 0}
              <span className="text-xs font-sans font-medium text-[var(--text-muted)] ml-1">ms</span>
            </div>
            <span className="text-[11px] text-[var(--text-muted)] block">
              95th percentile envelope
            </span>
          </div>

          <div className="glass-card p-5 space-y-2">
            <span className="text-xs font-medium text-rose-600 dark:text-rose-400 block">
              P99 Peak Spike
            </span>
            <div className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
              {data?.percentiles.p99 || 0}
              <span className="text-xs font-sans font-medium text-[var(--text-muted)] ml-1">ms</span>
            </div>
            <span className="text-[11px] text-[var(--text-muted)] block">
              Worst-case edge spike
            </span>
          </div>

          <div className="glass-card p-5 space-y-2">
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 block">
              MTTR Average
            </span>
            <div className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-300">
              {data?.mttrMinutes || 12}
              <span className="text-xs font-sans font-medium text-[var(--text-muted)] ml-1">min</span>
            </div>
            <span className="text-[11px] text-[var(--text-muted)] block">
              Mean time to resolution
            </span>
          </div>

          <div className="glass-card p-5 space-y-2 col-span-2 sm:col-span-1">
            <span className="text-xs font-medium text-sky-600 dark:text-sky-400 block">
              24h Probes
            </span>
            <div className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-sky-600 dark:text-sky-300">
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
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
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
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-amber-600 dark:text-amber-400"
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
                                ? "text-emerald-600 dark:text-emerald-400"
                                : m.currentLatency < 300
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-rose-600 dark:text-rose-400"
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
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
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
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--glass-border)"
                  vertical={false}
                />
                <XAxis
                  dataKey="hour"
                  stroke="var(--text-muted)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="var(--text-muted)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <ReferenceLine
                  y={200}
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  label={{
                    value: "200ms SLA",
                    fill: "#f59e0b",
                    fontSize: 10,
                    position: "top",
                  }}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  itemStyle={{
                    color: "#10b981",
                    fontWeight: 600,
                    fontFamily: "JetBrains Mono, monospace",
                  }}
                  labelStyle={{
                    color: "var(--text-secondary)",
                    marginBottom: "4px",
                    fontWeight: 600,
                  }}
                  formatter={(value: number | string) => [`${value} ms`, "Average Latency"]}
                />
                <Area
                  type="monotone"
                  dataKey="latency"
                  stroke="#10b981"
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
              <div className="w-10 h-10 rounded-2xl bg-rose-500/15 border border-rose-500/25 flex items-center justify-center text-rose-600 dark:text-rose-400">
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
                  stroke="var(--glass-border)"
                  vertical={false}
                />
                <XAxis
                  dataKey="hour"
                  stroke="var(--text-muted)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="var(--text-muted)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  itemStyle={{
                    color: "#f43f5e",
                    fontWeight: 600,
                    fontFamily: "JetBrains Mono, monospace",
                  }}
                  labelStyle={{
                    color: "var(--text-secondary)",
                    marginBottom: "4px",
                    fontWeight: 600,
                  }}
                  cursor={{ fill: "var(--glass-surface-hover)" }}
                  formatter={(value: number | string) => [`${value} errors`, "Anomalies"]}
                />
                <Bar dataKey="errors" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Telemetry Methodology */}
        <section className="glass-card p-6 flex items-start gap-3 border-sky-500/25">
          <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-500/25 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0 mt-0.5">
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
