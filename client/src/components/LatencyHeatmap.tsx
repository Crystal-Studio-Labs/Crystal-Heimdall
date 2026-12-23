import React, { useMemo, useState } from "react";
import { Activity, Clock } from "lucide-react";

interface TelemetryPoint {
  timestamp: number;
  latency_ms: number;
  status_code?: number;
}

interface LatencyHeatmapProps {
  telemetry: TelemetryPoint[];
  serviceName?: string;
}

interface HourlyBucket {
  hourIndex: number;
  label: string;
  avgLatency: number;
  p95Latency: number;
  count: number;
  colorClass: string;
  dotClass: string;
  tierLabel: string;
}

export const LatencyHeatmap: React.FC<LatencyHeatmapProps> = ({
  telemetry = [],
  serviceName = "Target",
}) => {
  const [hoveredBucket, setHoveredBucket] = useState<HourlyBucket | null>(null);

  // Compute P50, P90, P95, P99
  const stats = useMemo(() => {
    const latencies = telemetry
      .map((t) => Number(t.latency_ms))
      .filter((l) => !isNaN(l) && l > 0)
      .sort((a, b) => a - b);

    if (latencies.length === 0) {
      return { p50: 0, p90: 0, p95: 0, p99: 0, avg: 0, count: 0 };
    }

    const getP = (p: number) => {
      const idx = Math.min(latencies.length - 1, Math.floor((p / 100) * latencies.length));
      return latencies[idx];
    };

    const sum = latencies.reduce((acc, v) => acc + v, 0);
    return {
      p50: getP(50),
      p90: getP(90),
      p95: getP(95),
      p99: getP(99),
      avg: Math.round(sum / latencies.length),
      count: latencies.length,
    };
  }, [telemetry]);

  // Compute 24-hour hourly blocks
  const hourlyBuckets = useMemo(() => {
    const now = Date.now();
    const oneHour = 60 * 60 * 1000;
    const buckets: HourlyBucket[] = [];

    for (let i = 23; i >= 0; i--) {
      const start = now - (i + 1) * oneHour;
      const end = now - i * oneHour;
      const points = telemetry.filter((t) => t.timestamp >= start && t.timestamp < end);

      const hourDate = new Date(start);
      const label = hourDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

      if (points.length === 0) {
        buckets.push({
          hourIndex: 23 - i,
          label,
          avgLatency: 0,
          p95Latency: 0,
          count: 0,
          colorClass:
            "bg-[var(--glass-input-bg)] border-[var(--glass-border)] text-[var(--text-muted)]",
          dotClass: "bg-[var(--text-muted)]/50",
          tierLabel: "No samples",
        });
      } else {
        const sorted = points.map((p) => p.latency_ms).sort((a, b) => a - b);
        const avg = Math.round(sorted.reduce((a, b) => a + b, 0) / sorted.length);
        const p95 = sorted[Math.min(sorted.length - 1, Math.floor(0.95 * sorted.length))];

        let colorClass =
          "bg-emerald-500/20 border-emerald-500/35 text-[var(--accent-emerald)]";
        let dotClass = "bg-emerald-400";
        let tierLabel = "Fast";

        if (p95 > 600) {
          colorClass = "bg-rose-500/25 border-rose-500/45 text-[var(--accent-rose)]";
          dotClass = "bg-rose-500";
          tierLabel = "Slow";
        } else if (p95 > 350) {
          colorClass = "bg-amber-500/25 border-amber-500/45 text-[var(--accent-amber)]";
          dotClass = "bg-amber-400";
          tierLabel = "Elevated";
        } else if (p95 > 150) {
          colorClass =
            "bg-emerald-500/15 border-emerald-500/30 text-[var(--accent-emerald)]";
          dotClass = "bg-emerald-400/80";
          tierLabel = "Normal";
        }

        buckets.push({
          hourIndex: 23 - i,
          label,
          avgLatency: avg,
          p95Latency: p95,
          count: points.length,
          colorClass,
          dotClass,
          tierLabel,
        });
      }
    }

    return buckets;
  }, [telemetry]);

  return (
    <div className="glass-card rounded-2xl p-5 my-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-4 border-b border-[var(--glass-border)]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-[var(--accent-cyan)]">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)] tracking-tight">
              Latency Percentiles &amp; 24h Heatmap
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              Hourly P95 matrix for {serviceName}
            </p>
          </div>
        </div>
        <span className="glass-pill px-3 py-1 text-[11px] text-[var(--text-secondary)]">
          <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
            {stats.count}
          </span>{" "}
          samples
        </span>
      </div>

      {/* 4-Metric Percentile Deck */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
        <div className="rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-input-bg)] p-3">
          <div className="text-[11px] text-[var(--text-muted)] font-medium">P50 (Median)</div>
          <div className="text-lg font-mono tabular-nums font-semibold text-[var(--accent-emerald)] mt-0.5">
            {stats.p50}{" "}
            <span className="text-xs text-[var(--text-muted)] font-normal">ms</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-input-bg)] p-3">
          <div className="text-[11px] text-[var(--text-muted)] font-medium">P90</div>
          <div className="text-lg font-mono tabular-nums font-semibold text-[var(--accent-cyan)] mt-0.5">
            {stats.p90}{" "}
            <span className="text-xs text-[var(--text-muted)] font-normal">ms</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-input-bg)] p-3">
          <div className="text-[11px] text-[var(--text-muted)] font-medium">P95</div>
          <div className="text-lg font-mono tabular-nums font-semibold text-[var(--accent-amber)] mt-0.5">
            {stats.p95}{" "}
            <span className="text-xs text-[var(--text-muted)] font-normal">ms</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-input-bg)] p-3">
          <div className="text-[11px] text-[var(--text-muted)] font-medium">P99</div>
          <div className="text-lg font-mono tabular-nums font-semibold text-[var(--accent-rose)] mt-0.5">
            {stats.p99}{" "}
            <span className="text-xs text-[var(--text-muted)] font-normal">ms</span>
          </div>
        </div>
      </div>

      {/* 24-Hour Hourly Heatmap Grid */}
      <div className="relative mt-2">
        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-2">
          <span>24 hours ago</span>
          <span>Now</span>
        </div>

        {/* Frosted Floating Tooltip */}
        {hoveredBucket && (
          <div
            className="absolute -top-9 -translate-x-1/2 px-3.5 py-1.5 glass-panel rounded-full text-[11px] flex items-center gap-2 pointer-events-none z-30 whitespace-nowrap shadow-[0_12px_28px_rgba(0,0,0,0.3)]"
            style={{
              left: `${Math.min(Math.max((hoveredBucket.hourIndex / 23) * 100, 18), 82)}%`,
              backdropFilter: "blur(24px) saturate(180%)",
              WebkitBackdropFilter: "blur(24px) saturate(180%)",
            }}
          >
            <span className={`w-2 h-2 rounded-full shrink-0 ${hoveredBucket.dotClass}`} />
            <span className="font-mono tabular-nums text-[var(--text-secondary)]">
              {hoveredBucket.label}
            </span>
            {hoveredBucket.count > 0 ? (
              <>
                <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                  {hoveredBucket.avgLatency}ms avg
                </span>
                <span className="font-mono tabular-nums text-[var(--text-muted)]">
                  P95 {hoveredBucket.p95Latency}ms · {hoveredBucket.count} checks
                </span>
              </>
            ) : (
              <span className="text-[var(--text-muted)]">No probes recorded</span>
            )}
          </div>
        )}

        <div className="grid grid-cols-12 sm:grid-cols-[repeat(24,minmax(0,1fr))] gap-1.5">
          {hourlyBuckets.map((bucket, i) => (
            <div
              key={i}
              tabIndex={0}
              role="button"
              aria-label={`${bucket.label}: ${
                bucket.count > 0
                  ? `${bucket.avgLatency}ms avg, P95 ${bucket.p95Latency}ms, ${bucket.count} checks`
                  : "No probes"
              }`}
              onMouseEnter={() => setHoveredBucket(bucket)}
              onMouseLeave={() => setHoveredBucket(null)}
              onFocus={() => setHoveredBucket(bucket)}
              onBlur={() => setHoveredBucket(null)}
              className={`h-8 rounded-md border flex items-center justify-center text-[9px] font-mono tabular-nums transition-all duration-150 hover:scale-110 hover:-translate-y-0.5 hover:z-10 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)] ${bucket.colorClass}`}
            >
              {bucket.count > 0 ? (
                <span className="font-semibold">
                  {bucket.avgLatency > 999
                    ? `${Math.round(bucket.avgLatency / 1000)}s`
                    : bucket.avgLatency}
                </span>
              ) : (
                <span className="opacity-35">·</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Heatmap Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 mt-4 pt-3 border-t border-[var(--glass-border)] text-[11px] text-[var(--text-muted)]">
        <div className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" />
          <span>Hourly P95 latency</span>
        </div>
        <div className="flex flex-wrap items-center gap-3.5">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[4px] bg-emerald-500/75 inline-block" />
            <span className="font-mono tabular-nums">&lt;150ms</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[4px] bg-emerald-500/40 inline-block" />
            <span className="font-mono tabular-nums">150–350ms</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[4px] bg-amber-400/80 inline-block" />
            <span className="font-mono tabular-nums">350–600ms</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[4px] bg-rose-500/80 inline-block" />
            <span className="font-mono tabular-nums">&gt;600ms</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LatencyHeatmap;
