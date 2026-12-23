import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  X,
  ShieldAlert,
  CheckCircle,
  Terminal,
  Copy,
  Check,
  Clock,
  Send,
  ExternalLink,
} from "lucide-react";
import { useToast } from "../lib/ToastContext";

export interface IncidentTimelineUpdate {
  id: string;
  incident_id: string;
  status: "investigating" | "identified" | "monitoring" | "resolved";
  message: string;
  created_at: number;
}

export interface IncidentItem {
  id: string;
  service_id: string;
  service_name?: string;
  severity: "info" | "warning" | "critical";
  title: string;
  message?: string;
  stack_trace?: string;
  status: "active" | "acknowledged" | "resolved";
  occurrences_count: number;
  first_seen_at: number;
  last_seen_at: number;
  updates?: IncidentTimelineUpdate[];
}

interface IncidentDrawerProps {
  incident: IncidentItem | null;
  onClose: () => void;
  onResolve: (id: string) => Promise<void>;
  onIncidentUpdated?: () => void;
}

export default function IncidentDrawer({
  incident,
  onClose,
  onResolve,
  onIncidentUpdated,
}: IncidentDrawerProps) {
  const toast = useToast();
  const [copiedTrace, setCopiedTrace] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const [updates, setUpdates] = useState<IncidentTimelineUpdate[]>([]);
  const [isLoadingUpdates, setIsLoadingUpdates] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<
    "investigating" | "identified" | "monitoring" | "resolved"
  >("investigating");
  const [updateMessage, setUpdateMessage] = useState("");
  const [isPostingUpdate, setIsPostingUpdate] = useState(false);

  useEffect(() => {
    if (!incident) {
      setUpdates([]);
      return;
    }

    setIsLoadingUpdates(true);
    fetch(`/api/v1/incidents/${incident.id}`)
      .then((res) => res.json())
      .then((data: { incident?: { updates?: IncidentTimelineUpdate[] } }) => {
        if (data?.incident && Array.isArray(data.incident.updates)) {
          setUpdates(data.incident.updates);
        } else {
          setUpdates([]);
        }
      })
      .catch(() => {
        setUpdates([]);
      })
      .finally(() => {
        setIsLoadingUpdates(false);
      });
  }, [incident]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && incident) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [incident, onClose]);

  if (!incident) return null;

  const isResolved = incident.status === "resolved";

  const handleCopyTrace = () => {
    if (!incident.stack_trace) return;
    navigator.clipboard.writeText(incident.stack_trace);
    setCopiedTrace(true);
    toast.success("Stack trace copied to clipboard");
    setTimeout(() => setCopiedTrace(false), 2000);
  };

  const handleAction = async () => {
    setIsUpdating(true);
    try {
      await onResolve(incident.id);
      toast.success(isResolved ? "Incident re-opened" : "Incident marked as resolved");
      if (onIncidentUpdated) onIncidentUpdated();
    } catch {
      toast.error("Failed to update incident");
    } finally {
      setIsUpdating(false);
    }
  };

  const handlePostTimelineUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateMessage.trim()) {
      toast.error("Please enter an update message");
      return;
    }

    setIsPostingUpdate(true);
    try {
      const res = await fetch(`/api/v1/incidents/${incident.id}/updates`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: updateStatus,
          message: updateMessage.trim(),
        }),
      });

      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || "Failed to post update");
      }

      const data = (await res.json()) as { update: IncidentTimelineUpdate };
      setUpdates((prev) => [...prev, data.update]);
      setUpdateMessage("");
      toast.success(`Timeline updated: ${updateStatus}`);

      if (onIncidentUpdated) onIncidentUpdated();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to post timeline update";
      toast.error(message);
    } finally {
      setIsPostingUpdate(false);
    }
  };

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

  const getStatusDotClass = (status: string) => {
    switch (status) {
      case "resolved":
        return "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.65)]";
      case "monitoring":
        return "bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.65)]";
      case "identified":
        return "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.65)]";
      case "investigating":
      default:
        return "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.7)]";
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
      {/* Frosted Scrim */}
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        style={{ WebkitBackdropFilter: "blur(8px)" }}
      />

      {/* Frosted Glass Drawer */}
      <div
        className="relative w-full max-w-xl glass-modal rounded-none sm:rounded-l-3xl border-l border-[var(--glass-border)] shadow-[-24px_0_64px_rgba(0,0,0,0.42)] p-6 sm:p-7 flex flex-col justify-between overflow-y-auto z-10 gap-6"
        role="dialog"
        aria-label="Diagnostic Incident Inspector"
        style={{
          backdropFilter: "blur(32px) saturate(190%)",
          WebkitBackdropFilter: "blur(32px) saturate(190%)",
        }}
      >
        <div className="space-y-6">
          {/* Drawer Header */}
          <div className="flex items-center justify-between border-b border-[var(--glass-border)] pb-4 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-[var(--accent-rose)] shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-[var(--text-primary)] tracking-tight truncate">
                  Incident Inspector
                </h3>
                <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums truncate">
                  {incident.id}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="glass-pill w-8 h-8 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] transition-colors shrink-0"
              aria-label="Close drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Metadata Summary Cards */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-input-bg)] p-3.5">
              <span className="text-[11px] text-[var(--text-muted)] font-medium block">
                Severity
              </span>
              <p
                className={`font-semibold capitalize text-sm mt-1 ${
                  incident.severity === "critical"
                    ? "text-[var(--accent-rose)]"
                    : "text-[var(--accent-amber)]"
                }`}
              >
                {incident.severity}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-input-bg)] p-3.5">
              <span className="text-[11px] text-[var(--text-muted)] font-medium block">
                Occurrences
              </span>
              <p className="font-mono tabular-nums text-[var(--accent-cyan)] font-semibold text-sm mt-1">
                {incident.occurrences_count} events
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-input-bg)] p-3.5">
              <span className="text-[11px] text-[var(--text-muted)] font-medium block">
                First recorded
              </span>
              <p className="font-mono tabular-nums text-[var(--text-primary)] text-xs font-medium mt-1">
                {new Date(incident.first_seen_at).toLocaleTimeString()}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-input-bg)] p-3.5">
              <span className="text-[11px] text-[var(--text-muted)] font-medium block">
                Status
              </span>
              <p
                className={`font-semibold capitalize text-sm mt-1 ${
                  isResolved ? "text-[var(--accent-emerald)]" : "text-[var(--accent-rose)]"
                }`}
              >
                {incident.status}
              </p>
            </div>
          </div>

          {/* Incident Title */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--text-secondary)] block">
              Incident title
            </label>
            <div className="rounded-2xl p-3.5 bg-[var(--glass-input-bg)] border border-[var(--glass-border)] text-[var(--text-primary)] font-medium text-sm">
              {incident.title}
            </div>
          </div>

          {/* Contextual Message */}
          {incident.message && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)] block">
                Error payload
              </label>
              <div className="rounded-2xl p-3.5 bg-[var(--glass-input-bg)] border border-[var(--glass-border)] text-[var(--text-secondary)] text-xs leading-relaxed break-words">
                {incident.message}
              </div>
            </div>
          )}

          {/* Chronological Timeline with Soft Dots */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--glass-border)] pb-2">
              <label className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[var(--accent-cyan)]" />
                Timeline
              </label>
              <span className="glass-pill px-2.5 py-0.5 text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                {updates.length} entries
              </span>
            </div>

            {isLoadingUpdates ? (
              <div className="rounded-2xl p-4 text-center text-xs text-[var(--text-muted)] bg-[var(--glass-input-bg)] border border-[var(--glass-border)]">
                Loading timeline…
              </div>
            ) : updates.length === 0 ? (
              <div className="rounded-2xl p-4 text-center text-xs text-[var(--text-muted)] bg-[var(--glass-input-bg)] border border-[var(--glass-border)]">
                No updates logged yet.
              </div>
            ) : (
              <div className="relative pl-5 space-y-3 max-h-60 overflow-y-auto pr-1">
                <div className="absolute left-[7px] top-2 bottom-2 w-px bg-[var(--glass-border)]" />
                {updates.map((upd) => (
                  <div key={upd.id} className="relative">
                    <span
                      className={`absolute -left-[18px] top-3 w-2.5 h-2.5 rounded-full ring-4 ring-[var(--glass-surface-elevated)] ${getStatusDotClass(
                        upd.status
                      )}`}
                    />
                    <div className="rounded-2xl p-3 bg-[var(--glass-input-bg)] border border-[var(--glass-border)] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium capitalize ${getStatusBadgeClass(
                            upd.status
                          )}`}
                        >
                          {upd.status}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                          {new Date(upd.created_at).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        {upd.message}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Operator Timeline Update Composer */}
          <form
            onSubmit={handlePostTimelineUpdate}
            className="space-y-3 p-4 rounded-2xl bg-[var(--glass-input-bg)] border border-[var(--glass-border)]"
          >
            <label className="text-xs font-semibold text-[var(--text-primary)] block">
              Log operational update
            </label>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(["investigating", "identified", "monitoring", "resolved"] as const).map((st) => (
                <button
                  type="button"
                  key={st}
                  onClick={() => setUpdateStatus(st)}
                  className={`py-1.5 px-2 rounded-full text-[11px] font-medium capitalize transition-all ${
                    updateStatus === st
                      ? getStatusBadgeClass(st)
                      : "glass-pill text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <textarea
              value={updateMessage}
              onChange={(e) => setUpdateMessage(e.target.value)}
              placeholder="Mitigation deployed, monitoring recovery…"
              rows={2}
              className="glass-input w-full rounded-2xl p-3 text-xs resize-none"
            />

            <button
              type="submit"
              disabled={isPostingUpdate || !updateMessage.trim()}
              className="btn-cyan w-full py-2.5 rounded-full disabled:opacity-40 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isPostingUpdate ? "Posting update…" : "Post Timeline Update"}</span>
            </button>
          </form>

          {/* Stack Trace */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-[var(--accent-emerald)]" />
                Stack trace &amp; stdout
              </label>
              {incident.stack_trace && (
                <button
                  type="button"
                  onClick={handleCopyTrace}
                  className="glass-pill px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 transition-colors"
                >
                  {copiedTrace ? (
                    <Check className="w-3 h-3 text-[var(--accent-emerald)]" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedTrace ? "Copied" : "Copy trace"}</span>
                </button>
              )}
            </div>
            <pre className="rounded-2xl p-3.5 bg-[var(--glass-input-bg)] border border-[var(--glass-border)] text-[var(--accent-rose)] font-mono text-[11px] overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-44">
              {incident.stack_trace || "No raw stack trace provided by inbound reporter."}
            </pre>
          </div>
        </div>

        {/* Action Footer */}
        <div className="pt-4 border-t border-[var(--glass-border)] space-y-2.5">
          <Link
            to={`/incidents/${incident.id}`}
            onClick={onClose}
            className="btn-secondary w-full py-2.5 rounded-full font-medium flex items-center justify-center gap-2 transition-all text-xs"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[var(--accent-cyan)]" />
            <span>Open Public Postmortem Report</span>
          </Link>

          <button
            type="button"
            onClick={handleAction}
            disabled={isUpdating}
            className={`w-full py-3 rounded-full font-semibold flex items-center justify-center gap-2 transition-all text-sm ${
              isResolved ? "btn-secondary" : "btn-primary"
            }`}
          >
            <CheckCircle className="w-4 h-4" />
            <span>{isResolved ? "Re-open Incident" : "Resolve Incident"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
