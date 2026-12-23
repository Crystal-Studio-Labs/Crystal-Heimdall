import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import SEO from "../components/SEO";
import IncidentStepper from "../components/IncidentStepper";
import {
  ArrowLeft,
  AlertTriangle,
  Clock,
  Terminal,
  Share2,
  Send,
  Plus,
  FileText,
  Download,
  Copy,
  Check,
  X,
} from "lucide-react";
import { useToast } from "../lib/ToastContext";
import { isOperatorAuthenticated } from "../lib/api";

export interface IncidentTimelineUpdate {
  id: string;
  incident_id: string;
  status: "investigating" | "identified" | "monitoring" | "resolved";
  message: string;
  created_at: number;
}

interface IncidentDetail {
  id: string;
  service_id: string;
  service_name?: string;
  service_type?: string;
  service_endpoint?: string;
  title: string;
  message: string;
  severity: "critical" | "warning" | "info";
  status: "active" | "acknowledged" | "resolved";
  occurrences_count?: number;
  count?: number;
  first_seen_at?: number;
  created_at?: number;
  last_seen_at?: number;
  resolved_at?: number | null;
  updates?: IncidentTimelineUpdate[];
}

export default function IncidentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const [incident, setIncident] = useState<IncidentDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isAuthenticated] = useState(() => isOperatorAuthenticated());
  const [postStatus, setPostStatus] = useState<
    "investigating" | "identified" | "monitoring" | "resolved"
  >("investigating");
  const [postMessage, setPostMessage] = useState("");
  const [isPosting, setIsPosting] = useState(false);

  useEffect(() => {
    if (!id) return;
    setIsLoading(true);
    fetch(`/api/v1/incidents/${id}`)
      .then((r) => {
        if (!r.ok) throw new Error("Incident not found in archive");
        return r.json();
      })
      .then((data) => {
        if (data && data.incident) {
          setIncident(data.incident);
        } else {
          setError("Incident not found");
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setIsLoading(false));
  }, [id]);

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Incident link copied to clipboard!");
    }
  };

  const [showPostmortemModal, setShowPostmortemModal] = useState(false);
  const [postmortemData, setPostmortemData] = useState<{
    markdown: string;
    mttr: string;
    durationMinutes: number;
  } | null>(null);
  const [isGeneratingPostmortem, setIsGeneratingPostmortem] = useState(false);
  const [copiedPostmortem, setCopiedPostmortem] = useState(false);

  const handleGeneratePostmortem = async () => {
    if (!id) return;
    setIsGeneratingPostmortem(true);
    try {
      const res = await fetch(`/api/v1/incidents/${id}/postmortem`);
      if (!res.ok) throw new Error("Failed to generate postmortem");
      const data = await res.json();
      setPostmortemData({
        markdown: data.postmortemMarkdown,
        mttr: data.mttr,
        durationMinutes: data.durationMinutes,
      });
      setShowPostmortemModal(true);
      toast.success("RCA postmortem generated from telemetry!");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to generate postmortem";
      toast.error(message);
    } finally {
      setIsGeneratingPostmortem(false);
    }
  };

  const handleCopyPostmortem = () => {
    if (postmortemData?.markdown && navigator.clipboard) {
      navigator.clipboard.writeText(postmortemData.markdown);
      setCopiedPostmortem(true);
      toast.success("Markdown postmortem copied to clipboard!");
      setTimeout(() => setCopiedPostmortem(false), 2000);
    }
  };

  const handleAppendUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postMessage.trim() || !id) {
      toast.info("Please enter an update message");
      return;
    }

    setIsPosting(true);
    try {
      const res = await fetch(`/api/v1/incidents/${id}/updates`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: postStatus,
          message: postMessage.trim(),
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to post update");
      }

      const json = await res.json();
      setIncident((prev) => {
        if (!prev) return null;
        const currentUpdates = prev.updates || [];
        return {
          ...prev,
          status: json.incident_status || prev.status,
          resolved_at: postStatus === "resolved" ? Date.now() : prev.resolved_at,
          updates: [...currentUpdates, json.update],
        };
      });

      setPostMessage("");
      toast.success(`Timeline update recorded: ${postStatus}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to append update";
      toast.error(message);
    } finally {
      setIsPosting(false);
    }
  };

  const isResolved = incident?.status === "resolved";
  const startedAt = incident?.first_seen_at || incident?.created_at || Date.now();
  const lastSeen = incident?.last_seen_at || startedAt;
  const durationMs = incident ? (incident.resolved_at || lastSeen) - startedAt : 0;
  const durationMin = Math.max(1, Math.round(durationMs / 60000));
  const eventCount = incident?.occurrences_count || incident?.count || 1;

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case "resolved":
        return "badge-emerald";
      case "monitoring":
        return "badge-sky";
      case "identified":
        return "badge-amber";
      case "investigating":
      default:
        return "badge-rose";
    }
  };

  return (
    <div className="min-h-screen text-[var(--text-primary)] flex flex-col relative pb-28">
      <SEO
        title={
          incident
            ? `${incident.title} // Incident Postmortem`
            : "Incident Postmortem // Crystal Heimdall"
        }
        description={
          incident
            ? incident.message
            : "Detailed incident timeline, MTTR audit, and postmortem telemetry."
        }
        canonicalPath={`/incidents/${id || ""}`}
        keywords={[
          "Incident Postmortem",
          "Outage Timeline",
          "Root Cause Analysis",
          "Crystal Heimdall",
        ]}
      />

      <Navbar />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="glass-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/incidents"
            className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-2 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Incident Ledger</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleGeneratePostmortem}
              disabled={isGeneratingPostmortem}
              className="btn-cyan px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isGeneratingPostmortem ? "Generating…" : "RCA Postmortem"}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="btn-secondary px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share Report</span>
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="glass-panel p-16 text-center text-sm text-[var(--text-secondary)]">
            Decoding incident timeline &amp; telemetry ledger…
          </div>
        ) : error || !incident ? (
          <div className="glass-panel p-12 text-center border-rose-500/40 bg-rose-500/5 space-y-3">
            <AlertTriangle className="w-8 h-8 mx-auto text-rose-700 dark:text-rose-400" />
            <div className="font-semibold text-base text-[var(--text-primary)]">
              Incident record not found
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
              The requested incident reference{" "}
              <code className="font-mono text-xs text-rose-700 dark:text-rose-300">{id}</code>{" "}
              does not exist or has been pruned from the ledger.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Header Card */}
            <section
              className={`glass-panel p-6 sm:p-8 space-y-6 ${
                isResolved ? "" : "border-rose-500/40 bg-rose-500/5"
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${
                    incident.severity === "critical"
                      ? "badge-rose"
                      : incident.severity === "warning"
                      ? "badge-amber"
                      : "badge-sky"
                  }`}
                >
                  {incident.severity}
                </span>

                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${
                    isResolved ? "badge-emerald" : "badge-rose animate-pulse"
                  }`}
                >
                  Status: {isResolved ? "Resolved" : incident.status}
                </span>

                <span className="glass-pill px-3 py-1 text-xs font-mono tabular-nums text-[var(--text-secondary)] border border-[var(--glass-border)]">
                  ID: {incident.id}
                </span>
              </div>

              <div className="space-y-2">
                <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tracking-tight">
                  {incident.title}
                </h1>
                <p className="text-sm text-[var(--text-secondary)]">
                  Target Service:{" "}
                  <span className="text-[var(--text-primary)] font-semibold">
                    {incident.service_name || "Infrastructure"}
                  </span>
                  {incident.service_type && (
                    <span className="ml-2 glass-pill px-2 py-0.5 text-[11px] font-mono uppercase border border-[var(--glass-border)]">
                      {incident.service_type}
                    </span>
                  )}
                </p>
              </div>

              {/* Quick Telemetry Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div className="glass-card p-3.5 space-y-1">
                  <span className="text-[11px] font-medium text-[var(--text-muted)] block">
                    Started At
                  </span>
                  <span className="text-sm font-mono tabular-nums font-semibold text-[var(--text-primary)] block">
                    {new Date(startedAt).toLocaleTimeString()}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] block">
                    {new Date(startedAt).toLocaleDateString()}
                  </span>
                </div>

                <div className="glass-card p-3.5 space-y-1">
                  <span className="text-[11px] font-medium text-[var(--text-muted)] block">
                    Resolved At
                  </span>
                  <span className="text-sm font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-300 block">
                    {incident.resolved_at
                      ? new Date(incident.resolved_at).toLocaleTimeString()
                      : "Pending"}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] block">
                    {incident.resolved_at
                      ? new Date(incident.resolved_at).toLocaleDateString()
                      : "Active monitor"}
                  </span>
                </div>

                <div className="glass-card p-3.5 space-y-1">
                  <span className="text-[11px] font-medium text-[var(--text-muted)] block">
                    Outage Duration
                  </span>
                  <span className="text-sm font-mono tabular-nums font-semibold text-cyan-700 dark:text-cyan-300 block">
                    {durationMin} min
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)] block">MTTR metric</span>
                </div>

                <div className="glass-card p-3.5 space-y-1">
                  <span className="text-[11px] font-medium text-[var(--text-muted)] block">
                    Occurrences
                  </span>
                  <span className="text-sm font-mono tabular-nums font-semibold text-[var(--text-primary)] block">
                    ×{eventCount}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)] block">Deduplicated</span>
                </div>
              </div>

              {/* 4-Stage Lifecycle Stepper */}
              <div className="pt-2">
                <IncidentStepper
                  currentStatus={incident.status}
                  updates={incident.updates}
                  firstSeenAt={startedAt}
                  resolvedAt={incident.resolved_at}
                />
              </div>
            </section>

            {/* Timeline of Events */}
            <section className="glass-panel p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--glass-border)]">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                  <Clock className="w-4 h-4 text-cyan-700 dark:text-cyan-400" />
                  <span>Incident Lifecycle &amp; Resolution Timeline</span>
                </div>
                <span className="glass-pill px-2.5 py-0.5 text-[11px] font-mono tabular-nums text-[var(--text-secondary)] border border-[var(--glass-border)]">
                  {incident.updates?.length || 1} entries
                </span>
              </div>

              <div className="relative pl-6 space-y-7 before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-[var(--glass-border)]">
                {incident.updates && incident.updates.length > 0 ? (
                  incident.updates.map((upd, idx) => {
                    const isResolvedStep = upd.status === "resolved";
                    const isMonitoringStep = upd.status === "monitoring";
                    const isIdentifiedStep = upd.status === "identified";
                    const dotColor = isResolvedStep
                      ? "bg-emerald-500 ring-emerald-500/25"
                      : isMonitoringStep
                      ? "bg-sky-500 ring-sky-500/25"
                      : isIdentifiedStep
                      ? "bg-amber-500 ring-amber-500/25"
                      : "bg-rose-500 ring-rose-500/25";

                    const textColor = isResolvedStep
                      ? "text-emerald-700 dark:text-emerald-300"
                      : isMonitoringStep
                      ? "text-sky-700 dark:text-sky-300"
                      : isIdentifiedStep
                      ? "text-amber-800 dark:text-amber-300"
                      : "text-rose-700 dark:text-rose-300";

                    return (
                      <div key={upd.id || idx} className="relative space-y-1.5">
                        <span
                          className={`absolute -left-6 top-1.5 w-3 h-3 rounded-full ring-4 ${dotColor}`}
                        />
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className={`font-semibold capitalize ${textColor}`}>
                            {idx + 1}. {upd.status}
                          </span>
                          <span className="text-[var(--text-muted)]">•</span>
                          <span className="font-mono tabular-nums text-[var(--text-muted)] text-[11px]">
                            {new Date(upd.created_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                          {upd.message}
                        </p>
                      </div>
                    );
                  })
                ) : (
                  <div className="relative space-y-1.5">
                    <span className="absolute -left-6 top-1.5 w-3 h-3 rounded-full bg-rose-500 ring-4 ring-rose-500/25" />
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-rose-700 dark:text-rose-300">
                        1. Investigating — Initial system disruption detected
                      </span>
                      <span className="text-[var(--text-muted)]">•</span>
                      <span className="font-mono tabular-nums text-[var(--text-muted)] text-[11px]">
                        {new Date(startedAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      {incident.message ||
                        "Automated telemetry probe recorded threshold violation. Outage logged to sentinel ledger."}
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* Operator Timeline Note Composer */}
            {isAuthenticated && (
              <section className="glass-panel p-6 sm:p-8 space-y-5">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-700 dark:text-cyan-300 pb-3 border-b border-[var(--glass-border)] w-full">
                  <Plus className="w-4 h-4" />
                  <span>Append Postmortem Timeline Update</span>
                </div>

                <form onSubmit={handleAppendUpdate} className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Incident Progression Stage
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(["investigating", "identified", "monitoring", "resolved"] as const).map(
                        (st) => (
                          <button
                            type="button"
                            key={st}
                            onClick={() => setPostStatus(st)}
                            className={`py-2 px-3 rounded-full text-xs font-semibold capitalize border transition ${
                              postStatus === st
                                ? getStatusBadgeClass(st)
                                : "bg-[var(--glass-input-bg)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            {st}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Operator Postmortem Note / Mitigation Action
                    </label>
                    <textarea
                      value={postMessage}
                      onChange={(e) => setPostMessage(e.target.value)}
                      placeholder="e.g. Applied cache connection pool patch. Error rate dropped below 0.1% across all ingress endpoints."
                      rows={3}
                      className="glass-input w-full p-3.5 text-sm resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isPosting || !postMessage.trim()}
                    className="btn-cyan px-6 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-40"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {isPosting ? "Recording Update…" : "Append to Audit Ledger"}
                    </span>
                  </button>
                </form>
              </section>
            )}

            {/* Raw Telemetry Logs */}
            <section className="glass-panel p-6 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
                <Terminal className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Sentinel Telemetry Payload</span>
              </div>
              <pre className="p-4 rounded-2xl bg-slate-950/90 dark:bg-black/55 border border-slate-800/80 dark:border-white/10 text-emerald-300 font-mono text-xs overflow-x-auto leading-relaxed">
                {JSON.stringify(
                  {
                    incident_id: incident.id,
                    target_service_id: incident.service_id,
                    target_service_name: incident.service_name,
                    severity_level: incident.severity,
                    triaged_status: incident.status,
                    deduplicated_count: eventCount,
                    timestamp_start: startedAt,
                    timestamp_resolved: incident.resolved_at || null,
                    outage_duration_minutes: durationMin,
                    timeline_updates_count: incident.updates?.length || 0,
                    diagnostic_message: incident.message,
                  },
                  null,
                  2
                )}
              </pre>
            </section>
          </div>
        )}

        {/* RCA Postmortem Modal */}
        {showPostmortemModal && postmortemData && (
          <div
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setShowPostmortemModal(false)}
          >
            <div
              className="w-full max-w-3xl glass-modal max-h-[85vh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--glass-border)]">
                <div className="flex flex-wrap items-center gap-2.5">
                  <FileText className="w-4 h-4 text-cyan-700 dark:text-cyan-400" />
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    Automated Root Cause Analysis Postmortem
                  </span>
                  <span className="badge-emerald px-2.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums font-semibold">
                    MTTR: {postmortemData.mttr}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPostmortemModal(false)}
                  className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] transition"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="flex-1 overflow-y-auto p-6">
                <pre className="p-5 rounded-2xl bg-slate-950/90 dark:bg-black/55 border border-slate-800/80 dark:border-white/10 font-mono text-xs text-slate-200 whitespace-pre-wrap leading-relaxed select-all">
                  {postmortemData.markdown}
                </pre>
              </div>

              {/* Modal Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-[var(--glass-border)]">
                <div className="text-xs text-[var(--text-muted)]">
                  Export format: GitHub Flavored Markdown (.md)
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyPostmortem}
                    className="btn-secondary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    {copiedPostmortem ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedPostmortem ? "Copied" : "Copy MD"}</span>
                  </button>
                  <a
                    href={`/api/v1/incidents/${id}/postmortem?download=1`}
                    download={`postmortem-${id}.md`}
                    className="btn-cyan px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .md</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
