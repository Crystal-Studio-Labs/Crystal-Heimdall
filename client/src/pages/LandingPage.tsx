import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Activity,
  ShieldCheck,
  Zap,
  Radio,
  Clock,
  BellRing,
  ChevronRight,
  ShieldAlert
} from "lucide-react";
import Navbar from "../components/Navbar";
import SEO from "../components/SEO";
import { isOperatorAuthenticated } from "../lib/api";

interface PublicServicePreview {
  id: string;
  name: string;
  type: string;
  status: "healthy" | "warning" | "critical";
  latency_ms: number;
  uptime_pct: number;
}

export default function LandingPage() {
  const isAuthenticated = isOperatorAuthenticated();
  const [statusInfo, setStatusInfo] = useState<{
    overallStatus: string;
    avgUptime: number;
    services: PublicServicePreview[];
  }>({
    overallStatus: "operational",
    avgUptime: 99.94,
    services: [],
  });

  useEffect(() => {
    fetch("/api/v1/status")
      .then((r) => r.json())
      .then((d) => {
        if (d && d.overallStatus) {
          setStatusInfo({
            overallStatus: d.overallStatus,
            avgUptime: d.avgUptime || 99.9,
            services: d.services || [],
          });
        }
      })
      .catch(() => {});
  }, []);

  const isOperational = statusInfo.overallStatus === "operational";

  const displayServices =
    statusInfo.services.length > 0
      ? statusInfo.services
      : [
          { id: "demo-1", name: "Crystal Auth Gateway", type: "Synthetic HTTP", status: "healthy" as const, latency_ms: 28, uptime_pct: 100.0 },
          { id: "demo-2", name: "Crystal Studio Labs API", type: "Synthetic HTTP", status: "healthy" as const, latency_ms: 38, uptime_pct: 99.98 },
          { id: "demo-3", name: "Internal Nightly Backup Cron", type: "Dead-Man Cron", status: "healthy" as const, latency_ms: 0, uptime_pct: 100.0 },
        ];

  const pillars = [
    {
      title: "Active Synthetic Probing",
      description:
        "Scheduled round-robin HTTP and TLS pinging validates endpoint availability, latency thresholds, and SSL certificate validity windows.",
      icon: Activity,
      tint: "bg-emerald-500/15 border-emerald-600/30 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300",
    },
    {
      title: "Sentry Crash Sink",
      description:
        "Passive telemetry ingestion captures uncaught promise rejections, frontend stack traces, and worker panics in real-time.",
      icon: Zap,
      tint: "bg-cyan-500/15 border-cyan-600/30 dark:border-cyan-400/30 text-cyan-700 dark:text-cyan-300",
    },
    {
      title: "Alert Dispatches",
      description:
        "Instant emergency webhook relays dispatched to Discord and Telegram with 15-minute storm suppression filters.",
      icon: BellRing,
      tint: "bg-purple-500/15 border-purple-600/30 dark:border-purple-400/30 text-purple-700 dark:text-purple-300",
    },
    {
      title: "Dead-Man's Switch",
      description:
        "Background scripts and scheduled jobs ping /api/v1/ping/:key. If a silent worker fails, an alarm triggers automatically.",
      icon: Clock,
      tint: "bg-amber-500/15 border-amber-600/30 dark:border-amber-400/30 text-amber-700 dark:text-amber-300",
    },
  ];

  return (
    <div className="min-h-screen text-[var(--text-primary)] flex flex-col justify-between relative overflow-x-clip">
      <SEO
        title="Architecture & Overview // Crystal Heimdall"
        description="Autonomous reliability sentinel, Uptime Kuma monitoring engine, and Sentry crash tracker designed for Crystal Studio Labs infrastructure."
        canonicalPath="/overview"
        keywords={["Architecture", "Overview", "Crystal Heimdall", "Uptime Sentinel", "Crystal Studio Labs"]}
      />

      <Navbar />

      <main className="max-w-5xl w-full mx-auto px-4 sm:px-6 pt-12 pb-24 flex-1 flex flex-col items-center space-y-14">
        {/* Hero */}
        <section className="w-full flex flex-col items-center text-center space-y-7 max-w-3xl pt-4">
          <div className="glass-pill px-4 py-2 inline-flex items-center gap-2.5 text-xs">
            <span className="relative flex h-2 w-2">
              <span
                className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-60 ${
                  isOperational ? "bg-emerald-400" : "bg-rose-400"
                }`}
              />
              <span
                className={`relative inline-flex rounded-full h-2 w-2 ${
                  isOperational ? "bg-emerald-500 dark:bg-emerald-400" : "bg-rose-500"
                }`}
              />
            </span>
            <span className={`font-medium ${isOperational ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}>
              {isOperational ? "All fleet targets operational" : "Disruption detected"}
            </span>
            <span className="text-[var(--text-muted)] opacity-50">•</span>
            <span className="text-[var(--text-secondary)]">
              <strong className="font-mono tabular-nums text-[var(--text-primary)]">
                {statusInfo.avgUptime}%
              </strong>{" "}
              30-day SLA
            </span>
          </div>

          <div className="space-y-4">
            <p className="text-xs font-medium tracking-wide text-cyan-700 dark:text-cyan-300">
              Autonomous Infrastructure Observability
            </p>
            <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight text-[var(--text-primary)] leading-[1.08]">
              Crystal Heimdall
              <span className="block mt-2 bg-gradient-to-r from-emerald-700 via-cyan-700 to-sky-700 dark:from-emerald-400 dark:via-cyan-400 dark:to-sky-400 bg-clip-text text-transparent">
                Crystal Studio Labs
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-2xl mx-auto">
              Continuous multi-point health monitoring, live probe telemetry, dead-man cron switches, Sentry crash ingestion, and public transparency reports.
            </p>
          </div>

          {/* Pill CTA Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2 w-full">
            <Link
              to="/"
              className="btn-primary rounded-full px-6 py-3 text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-[0_10px_28px_rgba(16,185,129,0.25)]"
            >
              <span>Live Status Page</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              to="/incidents"
              className="btn-secondary rounded-full px-6 py-3 text-sm font-medium inline-flex items-center justify-center gap-2"
            >
              <ShieldAlert className="w-4 h-4 text-rose-700 dark:text-rose-400" />
              <span>Incident Ledger</span>
            </Link>

            {isAuthenticated && (
              <Link
                to="/dashboard"
                className="btn-cyan rounded-full px-6 py-3 text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Command Deck</span>
              </Link>
            )}
          </div>
        </section>

        {/* Technical Parameters Matrix */}
        <section className="w-full glass-panel rounded-3xl p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="glass-card rounded-2xl p-4 space-y-1">
            <span className="text-xs text-[var(--text-muted)] block">Median latency</span>
            <span className="text-lg font-semibold text-[var(--text-primary)] font-mono tabular-nums">
              ~28ms
            </span>
          </div>
          <div className="glass-card rounded-2xl p-4 space-y-1">
            <span className="text-xs text-[var(--text-muted)] block">Debounce window</span>
            <span className="text-lg font-semibold text-cyan-700 dark:text-cyan-300 font-mono tabular-nums">
              15m
            </span>
          </div>
          <div className="glass-card rounded-2xl p-4 space-y-1">
            <span className="text-xs text-[var(--text-muted)] block">Auth protocol</span>
            <span className="text-lg font-semibold text-emerald-700 dark:text-emerald-300 font-mono tabular-nums">
              RFC 6238
            </span>
          </div>
          <div className="glass-card rounded-2xl p-4 space-y-1">
            <span className="text-xs text-[var(--text-muted)] block">Probe cadence</span>
            <span className="text-lg font-semibold text-amber-700 dark:text-amber-300 font-mono tabular-nums">
              60s
            </span>
          </div>
        </section>

        {/* Live Monitored Probes Showcase */}
        <section className="w-full glass-panel rounded-3xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[var(--glass-border)] gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-emerald-400 inline-block shadow-[0_0_10px_rgba(16,185,129,0.65)]" />
              <h2 className="font-semibold text-[var(--text-primary)] text-base">
                Active telemetry conduits
              </h2>
              <span className="badge-emerald rounded-full px-2.5 py-0.5 text-xs font-medium">
                Nominal
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
              <span>
                Fleet SLA{" "}
                <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-300 font-semibold">
                  {statusInfo.avgUptime}%
                </strong>
              </span>
              <span className="opacity-40">•</span>
              <span>Continuous synthetics</span>
            </div>
          </div>

          <div className="space-y-3">
            {displayServices.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="glass-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 inline-block shrink-0" />
                  <div className="min-w-0">
                    <h4 className="font-semibold text-[var(--text-primary)] text-sm truncate group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition">
                      {item.name}
                    </h4>
                    <span className="text-xs text-[var(--text-muted)]">{item.type}</span>
                  </div>
                </div>

                {/* Mini Heartbeat Bars */}
                <div className="flex items-center gap-1">
                  {Array.from({ length: 24 }).map((_, barIdx) => (
                    <div
                      key={barIdx}
                      className="w-1.5 h-4 rounded-[3px] bg-emerald-600/80 dark:bg-emerald-400/85 hover:bg-emerald-700 dark:hover:bg-emerald-300 transition"
                      title="Nominal state"
                    />
                  ))}
                </div>

                <div className="flex items-center gap-4 text-xs font-mono tabular-nums shrink-0">
                  <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                    {item.uptime_pct}%
                  </span>
                  <span className="text-[var(--text-secondary)]">
                    {item.latency_ms > 0 ? `${item.latency_ms}ms` : "Nominal"}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[var(--glass-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[var(--text-secondary)]">
            <span className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-emerald-700 dark:text-emerald-400 animate-pulse" />
              <span>Continuously probing endpoints every 60 seconds</span>
            </span>
            <Link
              to="/"
              className="glass-pill px-3.5 py-1.5 text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 dark:hover:text-emerald-200 hover:bg-[var(--glass-surface-hover)] font-medium transition inline-flex items-center gap-1 self-start sm:self-auto"
            >
              <span>Open Live Status Page</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>

        {/* 4 Architectural Pillars */}
        <section className="w-full space-y-4">
          <h2 className="text-sm font-semibold text-[var(--text-secondary)] px-1">
            Architectural capabilities
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {pillars.map(({ title, description, icon: Icon, tint }) => (
              <div key={title} className="glass-card rounded-3xl p-6 space-y-3">
                <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center ${tint}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-[var(--text-primary)] text-base tracking-tight">
                  {title}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Desktop Footer */}
      <footer className="hidden md:block border-t border-[var(--glass-border)] py-6 text-xs text-[var(--text-muted)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 inline-block" />
            <span className="text-[var(--text-primary)] font-medium">Crystal Heimdall</span>
            <span className="opacity-40">•</span>
            <span>Crystal Studio Labs</span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[var(--text-secondary)]">
            <Link to="/" className="hover:text-[var(--text-primary)] transition">
              Status
            </Link>
            <Link to="/incidents" className="hover:text-[var(--text-primary)] transition">
              Incidents
            </Link>
            {isAuthenticated && (
              <Link to="/dashboard" className="hover:text-[var(--text-primary)] transition">
                Command Deck
              </Link>
            )}
            <span className="text-[var(--text-muted)]">
              &copy; <span className="font-mono tabular-nums">{new Date().getFullYear()}</span> Crystal Studio Labs
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
