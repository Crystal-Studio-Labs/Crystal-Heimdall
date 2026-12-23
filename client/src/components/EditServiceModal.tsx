import React, { useState, useEffect } from "react";
import {
  X,
  Save,
  Globe,
  Clock,
  Radio,
  Eye,
  EyeOff,
  Server,
  Layers,
} from "lucide-react";
import { useToast } from "../lib/ToastContext";
import { ServiceItem } from "./ServiceCard";

interface EditServiceModalProps {
  isOpen: boolean;
  service: ServiceItem | null;
  onClose: () => void;
  onUpdated: () => void;
}

const COMMON_PROJECT_TAGS = [
  "Production",
  "Campus Relay",
  "KrishiSetu",
  "OSCC",
  "Internal APIs",
  "Staging",
];

type ServiceType = "http-poll" | "port-check" | "deadman-cron" | "webhook-sink";

type EditableService = ServiceItem & {
  poll_interval_sec?: number;
  expected_interval_sec?: number;
  grace_period_sec?: number;
};

export default function EditServiceModal({ isOpen, service, onClose, onUpdated }: EditServiceModalProps) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [type, setType] = useState<ServiceType>("http-poll");
  const [endpoint, setEndpoint] = useState("");
  const [port, setPort] = useState("5432");
  const [groupName, setGroupName] = useState("Production");
  const [keyword, setKeyword] = useState("");
  const [expectedStatusCode, setExpectedStatusCode] = useState("200-299");
  const [pollIntervalSec, setPollIntervalSec] = useState("60");
  const [retryCount, setRetryCount] = useState("2");
  const [expectedIntervalSec, setExpectedIntervalSec] = useState("86400");
  const [gracePeriodSec, setGracePeriodSec] = useState("300");
  const [isPublic, setIsPublic] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [availableGroups, setAvailableGroups] = useState<string[]>(COMMON_PROJECT_TAGS);

  useEffect(() => {
    if (isOpen) {
      fetch("/api/v1/groups")
        .then((r) => r.json())
        .then((data) => {
          if (data && data.groups && Array.isArray(data.groups)) {
            const names = data.groups.map((g: { name: string }) => g.name);
            if (!names.includes("Production")) names.unshift("Production");
            setAvailableGroups(names);
          }
        })
        .catch(() => {});
    }
  }, [isOpen]);

  // Prepopulate state when service opens
  useEffect(() => {
    if (service) {
      const editable = service as EditableService;
      setName(editable.name || "");
      setType((editable.type as ServiceType) || "http-poll");
      setEndpoint(editable.endpoint || "");
      setPort(editable.port ? String(editable.port) : "5432");
      setGroupName(editable.group_name || "Production");
      setKeyword(editable.keyword || "");
      setExpectedStatusCode(editable.expected_status_code || "200-299");
      setPollIntervalSec(String(editable.poll_interval_sec || 60));
      setRetryCount(String(editable.retry_count || 2));
      setExpectedIntervalSec(String(editable.expected_interval_sec || 86400));
      setGracePeriodSec(String(editable.grace_period_sec || 300));
      setIsPublic(editable.is_public === 1);
    }
  }, [service]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !service) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    try {
      let finalEndpoint = endpoint.trim();
      if (type === "port-check" && !finalEndpoint.includes("://") && finalEndpoint) {
        finalEndpoint = `tcp://${finalEndpoint}:${port}`;
      }

      const res = await fetch(`/api/v1/services/${service.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          type,
          endpoint: type === "http-poll" || type === "port-check" ? finalEndpoint : null,
          port: type === "port-check" ? Number(port) : null,
          group_name: groupName.trim() || "Production",
          keyword: keyword.trim() || null,
          expected_status_code: expectedStatusCode.trim() || "200-299",
          poll_interval_sec: Number(pollIntervalSec) || 60,
          retry_count: Number(retryCount) || 2,
          expected_interval_sec: type === "deadman-cron" ? Number(expectedIntervalSec) : null,
          grace_period_sec: Number(gracePeriodSec) || 300,
          is_public: isPublic ? 1 : 0,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update target configuration");
      }

      toast.success(`Target '${name.trim()}' updated successfully!`);
      onUpdated();
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update target configuration");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/45 dark:bg-black/65 backdrop-blur-md overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="glass-modal rounded-3xl max-w-lg w-full max-h-[90vh] my-auto flex flex-col overflow-hidden relative animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-[var(--glass-border)] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.65)] shrink-0" />
              <span className="truncate">Edit Target Configuration</span>
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate max-w-[280px] sm:max-w-md">
              Modify settings for {service.name}{" "}
              <span className="font-mono tabular-nums text-[11px]">({service.id})</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="glass-pill w-8 h-8 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="px-5 py-5 sm:px-6 overflow-y-auto flex-1 space-y-5">
            {/* Service Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)] block">
                Target Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Campus Relay API Gateway"
                className="glass-input w-full px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>

            {/* Project / Group Tag */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                <span>Project / Environment Group</span>
              </label>
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="e.g. Campus Relay, Production"
                className="glass-input w-full px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              {/* Quick Suggestions */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {availableGroups.map((tag) => (
                  <button
                    type="button"
                    key={tag}
                    onClick={() => setGroupName(tag)}
                    className={`rounded-full px-3 py-1 text-[11px] font-medium border transition ${
                      groupName === tag
                        ? "bg-cyan-500/15 border-cyan-500/45 text-cyan-700 dark:text-cyan-300"
                        : "bg-[var(--glass-surface)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)]"
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            {/* Monitoring Type Selector */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-[var(--text-secondary)] block">
                Monitoring Protocol
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: "http-poll", label: "HTTP/S Poll", icon: Globe },
                  { id: "port-check", label: "TCP Port", icon: Server },
                  { id: "deadman-cron", label: "Dead-Man", icon: Clock },
                  { id: "webhook-sink", label: "Crash Sink", icon: Radio },
                ].map((t) => {
                  const Icon = t.icon;
                  const isSelected = type === t.id;
                  return (
                    <button
                      type="button"
                      key={t.id}
                      onClick={() => setType(t.id as ServiceType)}
                      className={`rounded-2xl p-3 border flex flex-col items-center justify-center gap-1.5 text-center transition ${
                        isSelected
                          ? "bg-cyan-500/15 border-cyan-500/50 text-cyan-700 dark:text-cyan-300 shadow-sm"
                          : "bg-[var(--glass-surface)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)]"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span className="text-[11px] font-semibold">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Protocol-Specific Parameters */}
            {type === "http-poll" && (
              <div className="space-y-3.5 rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-surface)] p-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Endpoint URL *
                  </label>
                  <input
                    type="url"
                    required
                    value={endpoint}
                    onChange={(e) => setEndpoint(e.target.value)}
                    placeholder="https://api.domain.com/health"
                    className="glass-input w-full px-3 py-2 text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Expected Status Code
                    </label>
                    <input
                      type="text"
                      value={expectedStatusCode}
                      onChange={(e) => setExpectedStatusCode(e.target.value)}
                      placeholder="200-299 or 200,204"
                      className="glass-input w-full px-3 py-2 text-xs font-mono tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Response Keyword
                    </label>
                    <input
                      type="text"
                      value={keyword}
                      onChange={(e) => setKeyword(e.target.value)}
                      placeholder="e.g. OK, healthy"
                      className="glass-input w-full px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Poll Interval (sec)
                    </label>
                    <input
                      type="number"
                      min="10"
                      max="3600"
                      value={pollIntervalSec}
                      onChange={(e) => setPollIntervalSec(e.target.value)}
                      className="glass-input w-full px-3 py-2 text-xs font-mono tabular-nums text-[var(--text-primary)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Retry Threshold
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={retryCount}
                      onChange={(e) => setRetryCount(e.target.value)}
                      className="glass-input w-full px-3 py-2 text-xs font-mono tabular-nums text-[var(--text-primary)]"
                    />
                  </div>
                </div>
              </div>
            )}

            {type === "port-check" && (
              <div className="space-y-3.5 rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-surface)] p-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2 space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Host / IP Address *
                    </label>
                    <input
                      type="text"
                      required
                      value={endpoint}
                      onChange={(e) => setEndpoint(e.target.value)}
                      placeholder="db.example.internal or 127.0.0.1"
                      className="glass-input w-full px-3 py-2 text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Port *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      max="65535"
                      value={port}
                      onChange={(e) => setPort(e.target.value)}
                      placeholder="5432"
                      className="glass-input w-full px-3 py-2 text-xs font-mono tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Check Interval (sec)
                    </label>
                    <input
                      type="number"
                      min="10"
                      max="3600"
                      value={pollIntervalSec}
                      onChange={(e) => setPollIntervalSec(e.target.value)}
                      className="glass-input w-full px-3 py-2 text-xs font-mono tabular-nums text-[var(--text-primary)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Retry Threshold
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={retryCount}
                      onChange={(e) => setRetryCount(e.target.value)}
                      className="glass-input w-full px-3 py-2 text-xs font-mono tabular-nums text-[var(--text-primary)]"
                    />
                  </div>
                </div>
              </div>
            )}

            {type === "deadman-cron" && (
              <div className="space-y-3.5 rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-surface)] p-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Expected Interval (sec)
                    </label>
                    <input
                      type="number"
                      value={expectedIntervalSec}
                      onChange={(e) => setExpectedIntervalSec(e.target.value)}
                      className="glass-input w-full px-3 py-2 text-xs font-mono tabular-nums text-[var(--text-primary)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Grace Period (sec)
                    </label>
                    <input
                      type="number"
                      value={gracePeriodSec}
                      onChange={(e) => setGracePeriodSec(e.target.value)}
                      className="glass-input w-full px-3 py-2 text-xs font-mono tabular-nums text-[var(--text-primary)]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Public Visibility Toggle */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-surface)] p-4">
              <div>
                <span className="text-xs font-semibold text-[var(--text-primary)] block">
                  Public Status Visibility
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {isPublic
                    ? "Visible on public status ledger (/)"
                    : "Hidden from public view (operator eyes only)"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsPublic(!isPublic)}
                className={`rounded-full px-3.5 py-1.5 border text-xs font-semibold flex items-center gap-1.5 transition shrink-0 ${
                  isPublic
                    ? "bg-cyan-500/15 border-cyan-500/45 text-cyan-700 dark:text-cyan-300"
                    : "bg-[var(--glass-surface)] border-[var(--glass-border)] text-[var(--text-secondary)]"
                }`}
              >
                {isPublic ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{isPublic ? "Public" : "Private"}</span>
              </button>
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="px-5 py-4 sm:px-6 border-t border-[var(--glass-border)] bg-[var(--glass-surface)] backdrop-blur-xl shrink-0 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="btn-secondary rounded-full px-4 py-2 text-xs font-medium min-h-[38px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-cyan rounded-full px-5 py-2 text-xs font-semibold flex items-center gap-1.5 min-h-[38px]"
            >
              <Save className={`w-3.5 h-3.5 ${isSubmitting ? "animate-spin" : ""}`} />
              <span>{isSubmitting ? "Saving…" : "Save Changes"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
