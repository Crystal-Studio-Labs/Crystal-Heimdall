import React, { useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import SEO from "../components/SEO";
import {
  Code2,
  Terminal,
  Copy,
  Check,
  Shield,
  Clock,
  ArrowRight,
} from "lucide-react";
import { useToast } from "../lib/ToastContext";

export default function DocsPage() {
  const toast = useToast();
  const [activeLang, setActiveLang] = useState<"node" | "python" | "curl" | "bash" | "go">("node");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (key: string, code: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code);
      setCopiedKey(key);
      toast.success("Code snippet copied to clipboard!");
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  const codeSnippets = {
    node: `// Node.js / Express Uncaught Exception & Crash Ingestion Hook
import axios from "axios";

const HEIMDALL_ENDPOINT = "https://status.crystalstudio.labs/api/v1/alerts";
const API_KEY = process.env.HEIMDALL_SERVICE_KEY; // Service Bearer token

process.on("unhandledRejection", async (reason, promise) => {
  try {
    await axios.post(
      HEIMDALL_ENDPOINT,
      {
        title: "Unhandled Promise Rejection in Worker",
        message: String(reason),
        severity: "critical",
        stack_trace: reason instanceof Error ? reason.stack : undefined,
      },
      {
        headers: {
          Authorization: \`Bearer \${API_KEY}\`,
          "Content-Type": "application/json",
        },
        timeout: 5000,
      }
    );
  } catch (err) {
    console.error("Failed to relay exception to Sentinel:", err.message);
  }
});`,
    python: `# Python / FastAPI / Flask Unhandled Exception Sentinel Hook
import requests
import traceback
import sys

HEIMDALL_ENDPOINT = "https://status.crystalstudio.labs/api/v1/alerts"
API_KEY = "your-service-bearer-key"

def dispatch_sentinel_alert(title: str, exc: Exception, severity: str = "critical"):
    payload = {
        "title": title,
        "message": str(exc),
        "severity": severity,
        "stack_trace": "".join(traceback.format_exception(*sys.exc_info()))
    }
    headers = {
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json"
    }
    try:
        requests.post(HEIMDALL_ENDPOINT, json=payload, headers=headers, timeout=5)
    except Exception as e:
        print(f"Sentinel dispatch failed: {e}", file=sys.stderr)`,
    curl: `# cURL Terminal Test Alert
curl -X POST https://status.crystalstudio.labs/api/v1/alerts \\
  -H "Authorization: Bearer YOUR_SERVICE_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "title": "Database Connection Pool Saturated",
    "message": "Max connections reached (100/100). Latency degraded.",
    "severity": "critical"
  }'`,
    bash: `#!/usr/bin/env bash
# Dead-Man's Switch Heartbeat Runner
# Add to crontab: 0 3 * * * /opt/scripts/backup.sh

set -euo pipefail

# 1. Execute your critical automated workload
/usr/local/bin/run-nightly-database-backup.sh

# 2. Check in with Crystal Heimdall Dead-Man Sentinel
# If this ping is missed for > interval + 5m, an emergency alarm sounds
curl -fsS -m 10 --retry 3 \\
  https://status.crystalstudio.labs/api/v1/ping/YOUR_DEADMAN_API_KEY > /dev/null`,
    go: `// Go (Golang) Exception & Telemetry Reporter
package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"time"
)

type SentinelAlert struct {
	Title    string \`json:"title"\`
	Message  string \`json:"message"\`
	Severity string \`json:"severity"\`
}

func ReportToSentinel(apiKey, title, msg, severity string) error {
	payload, _ := json.Marshal(SentinelAlert{Title: title, Message: msg, Severity: severity})
	req, _ := http.NewRequest("POST", "https://status.crystalstudio.labs/api/v1/alerts", bytes.NewBuffer(payload))
	req.Header.Set("Authorization", "Bearer "+apiKey)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 5 * time.Second}
	_, err := client.Do(req)
	return err
}`,
  };

  const endpoints = [
    {
      method: "GET",
      path: "/api/v1/status",
      access: "Public",
      desc: "Returns public fleet operational state, visible monitors, SLA percentages, and announcement banners.",
    },
    {
      method: "GET",
      path: "/api/v1/incidents",
      access: "Public",
      desc: "Fetches past and active incident ledger entries, deduplicated counts, and resolution timestamps.",
    },
    {
      method: "POST",
      path: "/api/v1/alerts",
      access: "Bearer Token",
      desc: "Ingests unhandled exceptions and service crashes. Deduplicates repeated alerts within sliding windows.",
    },
    {
      method: "GET",
      path: "/api/v1/ping/:key",
      access: "API Key",
      desc: "Dead-Man's switch heartbeat. Resets cron countdown for scheduled workers and backup scripts.",
    },
    {
      method: "POST",
      path: "/api/v1/telemetry/errors",
      access: "Public DSN",
      desc: "Sentry-compatible crash telemetry endpoint for browser and server stack trace ingestion.",
    },
    {
      method: "GET",
      path: "/api/v1/cron/poll",
      access: "Public / Cron",
      desc: "Executes automated synthetic HTTP ping cycle across all active service endpoints.",
    },
    {
      method: "POST",
      path: "/api/v1/services/:id/probe",
      access: "Operator 2FA",
      desc: "Triggers on-demand instant probe of an individual target service and records telemetry response.",
    },
    {
      method: "GET",
      path: "/api/v1/analytics",
      access: "Operator 2FA",
      desc: "Calculates Uptime Kuma 24h/7d/30d SLAs, latency percentiles (P50/P95/P99), and MTTR.",
    },
  ];

  return (
    <div className="min-h-screen text-[var(--text-primary)] flex flex-col relative pb-28">
      <SEO
        title="Developer API & Ingestion Guide // Crystal Heimdall"
        description="Comprehensive technical reference for integrating synthetic health checks, exception telemetry webhooks, dead-man cron switches, and Sentry crash sinks."
        canonicalPath="/docs"
        keywords={[
          "API Documentation",
          "Dead-Man Switch",
          "Sentry Sink",
          "Webhooks",
          "Telemetry Ingestion",
          "Crystal Heimdall API",
        ]}
      />

      <Navbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Header */}
        <header className="glass-panel p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-600 dark:text-cyan-400">
              <Code2 className="w-3.5 h-3.5" />
              <span>Developer Specification &amp; Telemetry Protocols</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              API &amp; Telemetry Guide
            </h1>
            <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
              Connect external services, cron jobs, and application exception hooks into the Crystal Heimdall sentinel network.
            </p>
          </div>

          <Link
            to="/overview"
            className="btn-secondary px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 self-start sm:self-auto"
          >
            <span>System Overview</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </header>

        {/* Code Integration Playbook */}
        <section className="glass-panel p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--glass-border)]">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                Inbound Crash &amp; Exception Ingestion
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Relay unhandled promise rejections, database errors, and worker panics directly to Heimdall.
              </p>
            </div>

            {/* Language Selector Pills */}
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[var(--glass-input-bg)] border border-[var(--glass-border)] overflow-x-auto max-w-full">
              {(["node", "python", "curl", "bash", "go"] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setActiveLang(lang)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wide transition ${
                    activeLang === lang
                      ? "bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/35 shadow-sm"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)] inline-flex items-center gap-2">
                <Terminal className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                <span>
                  Integration Example:{" "}
                  <span className="font-mono font-semibold text-[var(--text-primary)] uppercase">
                    {activeLang}
                  </span>
                </span>
              </span>

              <button
                type="button"
                onClick={() => handleCopy(activeLang, codeSnippets[activeLang])}
                className="btn-secondary px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {copiedKey === activeLang ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === activeLang ? "Copied" : "Copy Snippet"}</span>
              </button>
            </div>

            <pre className="p-5 rounded-2xl bg-slate-950/90 dark:bg-black/55 border border-slate-800/80 dark:border-white/10 text-cyan-200 dark:text-cyan-300 font-mono text-xs overflow-x-auto leading-relaxed">
              {codeSnippets[activeLang]}
            </pre>
          </div>
        </section>

        {/* REST API Endpoints Matrix */}
        <section className="glass-panel p-6 sm:p-8 space-y-6">
          <div className="pb-4 border-b border-[var(--glass-border)] space-y-1">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Core REST Endpoints Reference
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              All REST API routes are mounted under the{" "}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded-md bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/20">
                /api/v1
              </code>{" "}
              prefix.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-input-bg)]/50">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--glass-border)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Endpoint Route</th>
                  <th className="py-3 px-4">Access Level</th>
                  <th className="py-3 px-4">Purpose &amp; Contract</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--glass-border)]">
                {endpoints.map((ep, idx) => (
                  <tr
                    key={idx}
                    className="hover:bg-[var(--glass-surface-hover)] transition-colors"
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold border ${
                          ep.method === "GET"
                            ? "badge-sky"
                            : ep.method === "POST"
                            ? "badge-emerald"
                            : "badge-amber"
                        }`}
                      >
                        {ep.method}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      {ep.path}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                          ep.access === "Public" ||
                          ep.access === "Public / Cron" ||
                          ep.access === "Public DSN"
                            ? "glass-pill text-[var(--text-secondary)] border-[var(--glass-border)]"
                            : "badge-emerald"
                        }`}
                      >
                        {ep.access}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                      {ep.desc}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Dead-Man's Switch & Storm Suppression */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="glass-card p-6 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                Dead-Man&apos;s Switch Protocol
              </span>
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              When a cron job or scheduled worker must run periodically (e.g. nightly backups), configure a{" "}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-300">
                deadman-cron
              </code>{" "}
              monitor. Append a{" "}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                curl
              </code>{" "}
              ping at the end of your script. If Sentinel does not receive a heartbeat ping within the configured window, a P0 critical incident is automatically triggered.
            </p>
          </div>

          <div className="glass-card p-6 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
              <div className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-500/25 flex items-center justify-center">
                <Shield className="w-4 h-4" />
              </div>
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                Storm Suppression Filter
              </span>
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              To prevent alerting cascades during cascading service failures, Crystal Heimdall enforces a 15-minute sliding deduplication cache. Identical errors within this timeframe are suppressed from repeated Discord/Telegram dispatches, incrementing the incident counter silently.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
