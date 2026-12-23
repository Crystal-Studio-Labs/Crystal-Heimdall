import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import SEO from "../components/SEO";
import IncidentStepper from "../components/IncidentStepper";
import {
  CheckCircle2,
  Clock,
  ShieldAlert,
  Search,
  Filter,
  ChevronRight,
  ArrowLeft,
  Calendar,
} from "lucide-react";

interface Incident {
  id: string;
  service_id: string;
  service_name?: string;
  title: string;
  message: string;
  severity: "critical" | "warning" | "info";
  status: "active" | "acknowledged" | "resolved";
  count: number;
  created_at: number;
  last_seen_at: number;
  resolved_at?: number | null;
}

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "resolved">("all");
  const [severityFilter, setSeverityFilter] = useState<"all" | "critical" | "warning" | "info">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;

  useEffect(() => {
    fetch("/api/v1/incidents")
      .then((r) => r.json())
      .then((data) => {
        if (data && data.incidents) {
          setIncidents(data.incidents);
        }
      })
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, []);

  const filteredIncidents = incidents.filter((inc) => {
    const matchesSearch =
      inc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (inc.service_name && inc.service_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (inc.message && inc.message.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && inc.status !== "resolved") ||
      (statusFilter === "resolved" && inc.status === "resolved");

    const matchesSeverity =
      severityFilter === "all" || inc.severity === severityFilter;

    return matchesSearch && matchesStatus && matchesSeverity;
  });

  const totalPages = Math.ceil(filteredIncidents.length / itemsPerPage) || 1;
  const paginatedIncidents = filteredIncidents.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const activeCount = incidents.filter((i) => i.status !== "resolved").length;
  const resolvedCount = incidents.filter((i) => i.status === "resolved").length;
  const criticalCount = incidents.filter((i) => i.severity === "critical").length;

  return (
    <div className="min-h-screen text-[var(--text-primary)] flex flex-col relative pb-28">
      <SEO
        title="Incident Ledger & Postmortems // Crystal Heimdall"
        description="Public historical record of service incidents, system anomalies, resolution timelines, and postmortem telemetry for Crystal Studio Labs infrastructure."
        canonicalPath="/incidents"
        keywords={[
          "Incidents",
          "Postmortems",
          "Outage Ledger",
          "Crystal Heimdall",
          "SLA Incident History",
        ]}
      />

      <Navbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Top Header */}
        <header className="glass-panel p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Incident Repository &amp; Postmortem Ledger</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              System Incident Ledger
            </h1>
            <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
              Historical documentation of infrastructure outages, triaged anomalies, and mean-time-to-resolution (MTTR) audits.
            </p>
          </div>

          <Link
            to="/"
            className="btn-secondary px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2 self-start sm:self-auto"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Live Status</span>
          </Link>
        </header>

        {/* Metrics Summary */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="glass-card p-5 space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)] block">
              Total Incidents
            </span>
            <span className="text-3xl font-bold font-mono tabular-nums text-[var(--text-primary)] block">
              {incidents.length}
            </span>
            <span className="text-[11px] text-[var(--text-muted)] block">
              Historical log count
            </span>
          </div>

          <div
            className={`glass-card p-5 space-y-1.5 ${
              activeCount > 0 ? "border-rose-500/40 bg-rose-500/5" : ""
            }`}
          >
            <span className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  activeCount > 0 ? "bg-rose-500 animate-pulse" : "bg-emerald-500"
                }`}
              />
              Currently Active
            </span>
            <span
              className={`text-3xl font-bold font-mono tabular-nums block ${
                activeCount > 0 ? "text-rose-600 dark:text-rose-400" : "text-[var(--text-primary)]"
              }`}
            >
              {activeCount}
            </span>
            <span className="text-[11px] text-[var(--text-muted)] block">
              Unresolved disruptions
            </span>
          </div>

          <div className="glass-card p-5 space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)] block">
              Resolved &amp; Audited
            </span>
            <span className="text-3xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 block">
              {resolvedCount}
            </span>
            <span className="text-[11px] text-[var(--text-muted)] block">
              Closed with nominal state
            </span>
          </div>

          <div className="glass-card p-5 space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)] block">
              Critical Events
            </span>
            <span className="text-3xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 block">
              {criticalCount}
            </span>
            <span className="text-[11px] text-[var(--text-muted)] block">
              Priority P0 disruptions
            </span>
          </div>
        </section>

        {/* Controls & Filter Row */}
        <section className="glass-card p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by title, message, or monitored target…"
              className="glass-input w-full pl-10 pr-4 py-2.5 text-sm placeholder:text-[var(--text-muted)]"
            />
          </div>

          {/* Status Segmented Control */}
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[var(--glass-input-bg)] border border-[var(--glass-border)] self-start md:self-auto">
            {(["all", "active", "resolved"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setStatusFilter(s);
                  setCurrentPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize transition ${
                  statusFilter === s
                    ? "bg-[var(--glass-surface-elevated)] text-[var(--text-primary)] shadow-sm border border-[var(--glass-border)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          {/* Severity Dropdown */}
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
            <select
              value={severityFilter}
              onChange={(e) => {
                setSeverityFilter(e.target.value as "all" | "critical" | "warning" | "info");
                setCurrentPage(1);
              }}
              className="glass-input px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical Only</option>
              <option value="warning">Warning Only</option>
              <option value="info">Info Only</option>
            </select>
          </div>
        </section>

        {/* Incident Listing */}
        <section className="space-y-4">
          {isLoading ? (
            <div className="glass-panel p-14 text-center text-sm text-[var(--text-secondary)]">
              Loading incident archive…
            </div>
          ) : paginatedIncidents.length === 0 ? (
            <div className="glass-panel p-14 text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-500 mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="text-base font-semibold text-[var(--text-primary)]">
                No incidents match your filters
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                All monitored services are operating within nominal parameters.
              </p>
            </div>
          ) : (
            paginatedIncidents.map((inc) => {
              const isResolved = inc.status === "resolved";
              const dateStr = new Date(inc.created_at).toLocaleString();
              const durationMs = (inc.resolved_at || inc.last_seen_at) - inc.created_at;
              const durationMin = Math.max(1, Math.round(durationMs / 60000));

              return (
                <article
                  key={inc.id}
                  className={`glass-panel p-6 space-y-4 transition-all ${
                    isResolved
                      ? ""
                      : "border-rose-500/40 bg-rose-500/5"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--glass-border)]">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                          inc.severity === "critical"
                            ? "badge-rose"
                            : inc.severity === "warning"
                            ? "badge-amber"
                            : "badge-sky"
                        }`}
                      >
                        {inc.severity}
                      </span>

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                          isResolved ? "badge-emerald" : "badge-rose animate-pulse"
                        }`}
                      >
                        {isResolved ? "Resolved" : inc.status}
                      </span>

                      {inc.service_name && (
                        <span className="glass-pill px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] border border-[var(--glass-border)]">
                          Target: {inc.service_name}
                        </span>
                      )}

                      {inc.count > 1 && (
                        <span className="badge-sky px-2.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums font-semibold">
                          ×{inc.count} dispatches
                        </span>
                      )}
                    </div>

                    <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        {dateStr}
                      </span>
                      <span className="opacity-40">•</span>
                      <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <Clock className="w-3.5 h-3.5" />
                        {isResolved ? `Resolved in ${durationMin}m` : `Outage: ${durationMin}m`}
                      </span>
                    </div>
                  </div>

                  {/* Incident Title & Message */}
                  <div className="space-y-3">
                    <h2 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
                      {inc.title}
                    </h2>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed p-3.5 rounded-xl bg-[var(--glass-input-bg)] border border-[var(--glass-border)]">
                      {inc.message || "Automated probe reported consecutive threshold failure."}
                    </p>
                    <IncidentStepper
                      currentStatus={inc.status}
                      firstSeenAt={inc.created_at}
                      resolvedAt={inc.resolved_at}
                      compact={true}
                    />
                  </div>

                  {/* Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                      ID: {inc.id}
                    </span>

                    <Link
                      to={`/incidents/${inc.id}`}
                      className="btn-cyan px-4 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <span>View Postmortem &amp; Timeline</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })
          )}
        </section>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="glass-card px-5 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
              Page {currentPage} of {totalPages} ({filteredIncidents.length} total incidents)
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="btn-secondary px-4 py-1.5 text-xs font-semibold disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="btn-secondary px-4 py-1.5 text-xs font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
