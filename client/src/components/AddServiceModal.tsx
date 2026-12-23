import React, { useState, useEffect } from "react";
import {
  X,
  Plus,
  Globe,
  Clock,
  Radio,
  Eye,
  EyeOff,
  Server,
  Check,
  Copy,
  CheckCircle2,
  ChevronDown,
  Sliders,
} from "lucide-react";
import { useToast } from "../lib/ToastContext";

interface AddServiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
  onOpenSdk?: (service: any) => void;
}

export default function AddServiceModal({ isOpen, onClose, onCreated, onOpenSdk }: AddServiceModalProps) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [type, setType] = useState<"http-poll" | "port-check" | "deadman-cron" | "webhook-sink">("http-poll");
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
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdTarget, setCreatedTarget] = useState<any>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [availableGroups, setAvailableGroups] = useState<string[]>(["Production"]);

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

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        setCreatedTarget(null);
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Reset createdTarget on modal open/close
  useEffect(() => {
    if (!isOpen) {
      setCreatedTarget(null);
      setCopiedKey(false);
      setShowAdvanced(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    try {
      let finalEndpoint = endpoint.trim();
      if (type === "port-check" && !finalEndpoint.includes("://")) {
        finalEndpoint = `tcp://${endpoint.trim()}:${port}`;
      }

      const res = await fetch("/api/v1/services", {
        method: "POST",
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
        throw new Error(data.error || "Failed to create target");
      }

      const data = await res.json();
      toast.success(`Target '${name.trim()}' registered successfully!`);
      setName("");
      setEndpoint("");
      setKeyword("");
      setShowAdvanced(false);
      onCreated();
      setCreatedTarget(data.service);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to create target");
    } finally {
      setIsSubmitting(false);
    }
  };

  // If newly created, present clear confirmation with optional SDK prompt
  if (createdTarget) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/45 dark:bg-black/65 backdrop-blur-md overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            setCreatedTarget(null);
            onClose();
          }
        }}
        role="dialog"
        aria-modal="true"
      >
        <div className="glass-modal rounded-3xl max-w-lg w-full max-h-[90vh] my-auto flex flex-col overflow-hidden relative animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-[var(--glass-border)] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <Check className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-[var(--text-primary)] tracking-tight truncate">
                  Target Registered &amp; Active
                </h2>
                <p className="text-xs text-emerald-600 dark:text-emerald-400">
                  Synthetic monitoring is live — zero code changes required
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                setCreatedTarget(null);
                onClose();
              }}
              className="glass-pill w-8 h-8 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition shrink-0"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="px-5 py-5 sm:px-6 overflow-y-auto flex-1 space-y-4">
            <div className="rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-surface)] p-4 space-y-3">
              <div className="flex justify-between items-center gap-3 text-sm">
                <span className="text-[var(--text-muted)] text-xs font-medium">Target</span>
                <span className="text-[var(--text-primary)] font-semibold truncate max-w-[260px]">
                  {createdTarget.name}
                </span>
              </div>
              <div className="flex justify-between items-center gap-3 text-sm">
                <span className="text-[var(--text-muted)] text-xs font-medium">Protocol</span>
                <span className="glass-pill px-2.5 py-0.5 text-[11px] font-medium text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 bg-cyan-500/10 uppercase">
                  {createdTarget.type}
                </span>
              </div>
              {createdTarget.endpoint && (
                <div className="flex justify-between items-center gap-3 text-sm">
                  <span className="text-[var(--text-muted)] text-xs font-medium">Endpoint</span>
                  <span className="text-[var(--text-secondary)] font-mono tabular-nums text-xs truncate max-w-[260px]">
                    {createdTarget.endpoint}
                  </span>
                </div>
              )}
              <div className="pt-3 border-t border-[var(--glass-border)] flex justify-between items-center gap-3">
                <div className="min-w-0">
                  <span className="text-[11px] text-[var(--text-muted)] font-medium block mb-0.5">
                    Target API Key
                  </span>
                  <code className="text-emerald-700 dark:text-emerald-300 font-mono tabular-nums font-semibold text-xs break-all">
                    {createdTarget.api_key}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(createdTarget.api_key);
                    setCopiedKey(true);
                    toast.success("API key copied to clipboard!");
                    setTimeout(() => setCopiedKey(false), 2000);
                  }}
                  className="btn-secondary rounded-full px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5 shrink-0"
                >
                  {copiedKey ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-emerald-500" />
                  )}
                  <span>{copiedKey ? "Copied" : "Copy"}</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4 space-y-1.5">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Outbound synthetic probing is active right now</span>
              </p>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Heimdall probes this target automatically. Connecting your application code via our SDK is strictly{" "}
                <strong className="text-[var(--text-primary)] font-semibold">optional</strong> — use it only if you want your backend to report startup, push signed heartbeats, or notify Heimdall during graceful restarts.
              </p>
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="px-5 py-4 sm:px-6 border-t border-[var(--glass-border)] bg-[var(--glass-surface)] backdrop-blur-xl shrink-0 flex flex-col sm:flex-row items-center justify-end gap-2.5">
            {onOpenSdk && (
              <button
                type="button"
                onClick={() => {
                  const target = createdTarget;
                  setCreatedTarget(null);
                  onClose();
                  onOpenSdk(target);
                }}
                className="w-full sm:w-auto btn-secondary rounded-full px-4 py-2 text-xs font-medium flex items-center justify-center gap-1.5 text-purple-700 dark:text-purple-300 border-purple-500/35 bg-purple-500/10 hover:bg-purple-500/20"
              >
                <Radio className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                <span>View SDK Snippet</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setCreatedTarget(null);
                onClose();
              }}
              className="w-full sm:w-auto btn-primary rounded-full px-5 py-2 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <span>Done</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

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
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <Plus className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-[var(--text-primary)] tracking-tight truncate">
                Register Telemetry Target
              </h2>
              <p className="text-xs text-[var(--text-muted)] hidden sm:block">
                HTTP(S), TCP port, cron push, and crash sink monitoring
              </p>
            </div>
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
          {/* Scrollable Body */}
          <div className="px-5 py-5 sm:px-6 overflow-y-auto flex-1 space-y-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Service / Project Name
              </label>
              <input
                type="text"
                required
                autoFocus
                placeholder="e.g. Platform API Gateway, Postgres Internal, Billing Worker"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="glass-input w-full px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Project / Environment Group
              </label>
              <input
                type="text"
                placeholder="e.g. Production, Campus Relay, KrishiSetu, Internal APIs"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="glass-input w-full px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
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

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Monitor Protocol &amp; Type
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: "http-poll", label: "HTTP(S)", icon: Globe, desc: "Synthetic poll" },
                  { id: "port-check", label: "TCP Port", icon: Server, desc: "DB/Redis/SSH" },
                  { id: "deadman-cron", label: "Cron Push", icon: Clock, desc: "Heartbeat ping" },
                  { id: "webhook-sink", label: "Crash Sink", icon: Radio, desc: "Sentry errors" },
                ].map((t) => {
                  const Icon = t.icon;
                  const isSelected = type === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        setType(t.id as "http-poll" | "port-check" | "deadman-cron" | "webhook-sink")
                      }
                      className={`rounded-2xl p-3 border text-center flex flex-col items-center justify-center gap-1 transition ${
                        isSelected
                          ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-700 dark:text-emerald-300 shadow-sm"
                          : "bg-[var(--glass-surface)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)]"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span className="text-xs font-semibold">{t.label}</span>
                      <span className="text-[10px] text-[var(--text-muted)]">{t.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {type === "http-poll" && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  Endpoint URL (HTTP / HTTPS)
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://api.crystalstudio.labs/health"
                  value={endpoint}
                  onChange={(e) => setEndpoint(e.target.value)}
                  className="glass-input w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
                <p className="text-[11px] text-[var(--text-muted)] pt-0.5 leading-relaxed">
                  <span className="text-cyan-600 dark:text-cyan-400 font-semibold">Tip:</span>{" "}
                  For Supabase REST API, use{" "}
                  <button
                    type="button"
                    onClick={() => setEndpoint("https://<project-ref>.supabase.co/rest/v1/")}
                    className="text-cyan-700 dark:text-cyan-300 underline font-mono"
                  >
                    https://&lt;ref&gt;.supabase.co/rest/v1/
                  </button>
                </p>
              </div>
            )}

            {type === "port-check" && (
              <div className="space-y-3 rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-surface)] p-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2 space-y-1.5">
                    <label className="block text-xs font-medium text-[var(--text-secondary)]">
                      Hostname / IP Address
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="db.internal.crystal or pooler.supabase.com"
                      value={endpoint}
                      onChange={(e) => setEndpoint(e.target.value)}
                      className="glass-input w-full px-3 py-2 text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[var(--text-secondary)]">
                      Port
                    </label>
                    <input
                      type="number"
                      required
                      placeholder="6543"
                      value={port}
                      onChange={(e) => setPort(e.target.value)}
                      className="glass-input w-full px-3 py-2 text-xs font-mono tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: "Supabase Pooler (6543)", p: "6543" },
                    { label: "Postgres (5432)", p: "5432" },
                    { label: "Redis (6379)", p: "6379" },
                    { label: "MySQL (3306)", p: "3306" },
                    { label: "SSH (22)", p: "22" },
                  ].map((preset) => (
                    <button
                      key={preset.p}
                      type="button"
                      onClick={() => setPort(preset.p)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium font-mono tabular-nums border transition ${
                        port === preset.p
                          ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/45"
                          : "bg-[var(--glass-surface)] text-[var(--text-secondary)] border-[var(--glass-border)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {type === "deadman-cron" && (
              <div className="space-y-3 rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-surface)] p-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[var(--text-secondary)]">
                      Expected Interval (sec)
                    </label>
                    <input
                      type="number"
                      required
                      placeholder="86400 (24h)"
                      value={expectedIntervalSec}
                      onChange={(e) => setExpectedIntervalSec(e.target.value)}
                      className="glass-input w-full px-3 py-2 text-xs font-mono tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[var(--text-secondary)]">
                      Grace Period (sec)
                    </label>
                    <input
                      type="number"
                      required
                      placeholder="300 (5m)"
                      value={gracePeriodSec}
                      onChange={(e) => setGracePeriodSec(e.target.value)}
                      className="glass-input w-full px-3 py-2 text-xs font-mono tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: "5 Min", sec: "300" },
                    { label: "1 Hour", sec: "3600" },
                    { label: "6 Hours", sec: "21600" },
                    { label: "24 Hours", sec: "86400" },
                  ].map((preset) => (
                    <button
                      key={preset.sec}
                      type="button"
                      onClick={() => setExpectedIntervalSec(preset.sec)}
                      className={`rounded-full px-3 py-1 text-[11px] font-medium border transition ${
                        expectedIntervalSec === preset.sec
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/45"
                          : "bg-[var(--glass-surface)] text-[var(--text-secondary)] border-[var(--glass-border)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Collapsible Advanced Configuration Section */}
            <div className="rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-surface)] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[var(--glass-surface-hover)] transition"
              >
                <div className="flex items-center gap-2 text-[var(--text-primary)]">
                  <Sliders className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                  <span className="text-xs font-semibold">Advanced Probe &amp; Alert Settings</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                  <span className="hidden sm:inline">
                    {showAdvanced ? "Hide" : "Interval, retries & assertions"}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${showAdvanced ? "rotate-180" : ""}`}
                  />
                </div>
              </button>

              {showAdvanced && (
                <div className="p-4 border-t border-[var(--glass-border)] space-y-4 animate-in fade-in duration-150">
                  {type === "http-poll" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-medium text-[var(--text-secondary)]">
                          Expected Status Code
                        </label>
                        <input
                          type="text"
                          placeholder="200-299 or 200, 301"
                          value={expectedStatusCode}
                          onChange={(e) => setExpectedStatusCode(e.target.value)}
                          className="glass-input w-full px-3 py-2 text-xs font-mono tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                        />
                        <span className="text-[10px] text-[var(--text-muted)] block">Default: 200-299</span>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-medium text-[var(--text-secondary)]">
                          Assert Keyword in Body
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Operational, OK"
                          value={keyword}
                          onChange={(e) => setKeyword(e.target.value)}
                          className="glass-input w-full px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                        />
                        <span className="text-[10px] text-[var(--text-muted)] block">Fails if string missing</span>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        Check Interval
                      </label>
                      <select
                        value={pollIntervalSec}
                        onChange={(e) => setPollIntervalSec(e.target.value)}
                        className="glass-input w-full px-3 py-2 text-xs font-mono tabular-nums text-[var(--text-primary)]"
                      >
                        <option value="20">20s (Real-time)</option>
                        <option value="30">30s (Rapid)</option>
                        <option value="60">60s (Standard)</option>
                        <option value="120">120s (2 Minutes)</option>
                        <option value="300">300s (5 Minutes)</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        Retries Before Alarm
                      </label>
                      <select
                        value={retryCount}
                        onChange={(e) => setRetryCount(e.target.value)}
                        className="glass-input w-full px-3 py-2 text-xs text-[var(--text-primary)]"
                      >
                        <option value="1">1 Failure (Instant Alarm)</option>
                        <option value="2">2 Failures (Standard Debounce)</option>
                        <option value="3">3 Failures (High Tolerance)</option>
                        <option value="5">5 Failures (Flapping Protection)</option>
                      </select>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-input-bg)] px-3.5 py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-1.5 font-medium text-[var(--text-primary)] text-xs">
                        {isPublic ? (
                          <Eye className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        )}
                        <span>Publish to Public Status Board</span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        {isPublic
                          ? "Visible on /status with 30-day heartbeat strip"
                          : "Operator eyes only (private)"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPublic(!isPublic)}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition shrink-0 ${
                        isPublic
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/45"
                          : "bg-[var(--glass-surface)] text-[var(--text-secondary)] border-[var(--glass-border)]"
                      }`}
                    >
                      {isPublic ? "Public" : "Private"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Outbound synthetic reminder */}
            <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/10 px-4 py-3 text-xs text-[var(--text-secondary)] flex items-start gap-2.5">
              <Radio className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong className="text-[var(--text-primary)] font-semibold">Outbound probing active:</strong>{" "}
                Synthetic health polling starts automatically upon registration with zero code required.
              </p>
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="px-5 py-4 sm:px-6 border-t border-[var(--glass-border)] bg-[var(--glass-surface)] backdrop-blur-xl shrink-0 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary rounded-full px-4 py-2 text-xs font-medium min-h-[38px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary rounded-full px-5 py-2 text-xs font-semibold min-h-[38px] flex items-center gap-1.5"
            >
              {isSubmitting ? "Registering…" : "Register Target"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
