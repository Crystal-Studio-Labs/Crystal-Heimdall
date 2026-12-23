import React, { useState } from "react";
import {
  Globe,
  Clock,
  Radio,
  Copy,
  Check,
  Trash2,
  Eye,
  EyeOff,
  Zap,
  Play,
  Wrench,
  Server,
  Pencil,
} from "lucide-react";
import { useToast } from "../lib/ToastContext";

export interface ServiceItem {
  id: string;
  name: string;
  type: string;
  endpoint?: string;
  status: "healthy" | "warning" | "critical" | "maintenance";
  is_public: number;
  api_key: string;
  latency_ms: number;
  uptime_pct: number;
  port?: number;
  keyword?: string;
  expected_status_code?: string;
  retry_count?: number;
  ssl_expiry_days?: number;
  is_maintenance?: number;
  group_name?: string;
  last_event?: "online" | "heartbeat" | "offline";
  runtime_meta?: string;
  hourlyBlocks?: Array<{ hour: number; status: "up" | "down" | "degraded" | "maintenance" | "none" }>;
}

interface ServiceCardProps {
  service: ServiceItem;
  onRefresh: () => void;
  onEdit?: (service: ServiceItem) => void;
  onConnect?: (service: ServiceItem) => void;
}

export default function ServiceCard({ service, onRefresh, onEdit, onConnect }: ServiceCardProps) {
  const toast = useToast();
  const [copiedKey, setCopiedKey] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [isTriggering, setIsTriggering] = useState(false);
  const [isTogglingMaint, setIsTogglingMaint] = useState(false);

  let parsedMeta: { uptime?: number; memoryMB?: number; reason?: string } | null = null;
  if (service.runtime_meta) {
    try {
      parsedMeta = JSON.parse(service.runtime_meta) as {
        uptime?: number;
        memoryMB?: number;
        reason?: string;
      };
    } catch {
      // ignore invalid JSON
    }
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(service.api_key);
    setCopiedKey(true);
    toast.success(`Copied API key for ${service.name}`);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleToggleVisibility = async () => {
    setIsToggling(true);
    try {
      const nextPublic = service.is_public === 1 ? 0 : 1;
      const res = await fetch(`/api/v1/services/${service.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_public: nextPublic }),
      });
      if (res.ok) {
        toast.info(
          nextPublic === 1
            ? `Target '${service.name}' published to public status`
            : `Target '${service.name}' set to private`
        );
        onRefresh();
      }
    } catch {
      toast.error("Failed to update visibility");
    } finally {
      setIsToggling(false);
    }
  };

  const handleToggleMaintenance = async () => {
    setIsTogglingMaint(true);
    try {
      const isCurrentlyMaint = service.is_maintenance === 1 || service.status === "maintenance";
      const nextMaint = isCurrentlyMaint ? 0 : 1;
      const res = await fetch(`/api/v1/services/${service.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_maintenance: nextMaint }),
      });
      if (res.ok) {
        toast.info(
          nextMaint === 1
            ? `Target '${service.name}' entered maintenance mode (alerts suppressed)`
            : `Target '${service.name}' resumed active monitoring`
        );
        onRefresh();
      }
    } catch {
      toast.error("Failed to toggle maintenance mode");
    } finally {
      setIsTogglingMaint(false);
    }
  };

  const handleSingleProbe = async () => {
    setIsTriggering(true);
    try {
      const res = await fetch(`/api/v1/services/${service.id}/probe`, { method: "POST" });
      if (res.ok) {
        const data = (await res.json()) as {
          isHealthy?: boolean;
          latency_ms?: number;
          statusCode?: number;
          error?: string;
        };
        if (data.isHealthy) {
          toast.success(`Probe healthy: ${data.latency_ms}ms (HTTP ${data.statusCode})`);
        } else {
          toast.error(`Probe failed: ${data.error || "Service down"} (${data.latency_ms}ms)`);
        }
        onRefresh();
      }
    } catch {
      toast.error("Manual probe failed");
    } finally {
      setIsTriggering(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Are you sure you want to remove target '${service.name}'?`)) return;
    try {
      const res = await fetch(`/api/v1/services/${service.id}`, { method: "DELETE" });
      if (res.ok) {
        toast.info(`Target '${service.name}' removed`);
        onRefresh();
      }
    } catch {
      toast.error("Failed to delete service");
    }
  };

  const isHealthy = service.status === "healthy";
  const isWarning = service.status === "warning";
  const isMaintenance = service.status === "maintenance" || service.is_maintenance === 1;

  // 24 mini-bars for dashboard card (authentic hourly telemetry)
  const miniBlocks =
    service.hourlyBlocks && service.hourlyBlocks.length === 24
      ? service.hourlyBlocks.map((b) => {
          if (b.status === "none") return "bg-[var(--glass-border)]";
          if (b.status === "maintenance") return "bg-sky-500/85";
          if (b.status === "down") return "bg-rose-500/90";
          if (b.status === "degraded") return "bg-amber-400/90";
          return "bg-emerald-500/90";
        })
      : Array.from({ length: 24 }).map((_, i) => {
          const isLatest = i === 23;
          if (isMaintenance) return "bg-sky-500/85";
          if (isLatest)
            return isHealthy
              ? "bg-emerald-500/90"
              : isWarning
              ? "bg-amber-400/90"
              : "bg-rose-500/90";
          return "bg-[var(--glass-border)]";
        });

  const statusBadgeClass = isMaintenance
    ? "badge-sky"
    : isHealthy
    ? "badge-emerald"
    : isWarning
    ? "badge-amber"
    : "badge-rose";

  const statusDotClass = isMaintenance
    ? "bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.65)]"
    : isHealthy
    ? "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.65)]"
    : isWarning
    ? "bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.65)]"
    : "bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.7)]";

  return (
    <div
      className={`glass-card rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-0.5 min-w-0 overflow-hidden ${
        isMaintenance ? "border-sky-500/35" : ""
      }`}
    >
      <div className="space-y-3.5 min-w-0">
        {/* Top Type & Visibility Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {service.type === "http-poll" ? (
              <span className="badge-sky inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0">
                <Globe className="w-3 h-3 shrink-0" />
                <span>HTTP</span>
              </span>
            ) : service.type === "port-check" ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-500/15 border border-indigo-500/30 text-indigo-700 dark:text-indigo-300 shrink-0">
                <Server className="w-3 h-3 shrink-0" />
                <span className="font-mono tabular-nums">TCP {service.port || ""}</span>
              </span>
            ) : service.type === "deadman-cron" ? (
              <span className="badge-amber inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0">
                <Clock className="w-3 h-3 shrink-0" />
                <span>Cron</span>
              </span>
            ) : (
              <span className="badge-purple inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0">
                <Radio className="w-3 h-3 shrink-0" />
                <span>Sink</span>
              </span>
            )}

            {service.ssl_expiry_days ? (
              <span className="glass-pill px-2 py-0.5 text-[10px] font-mono tabular-nums text-[var(--accent-emerald)] shrink-0">
                SSL {service.ssl_expiry_days}d
              </span>
            ) : null}

            {service.group_name && (
              <span className="glass-pill px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] shrink-0">
                {service.group_name}
              </span>
            )}

            {service.last_event && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${
                  service.last_event === "online"
                    ? "badge-emerald"
                    : service.last_event === "offline"
                    ? "badge-rose"
                    : "badge-purple"
                }`}
              >
                <Radio className="w-2.5 h-2.5 animate-pulse shrink-0" />
                <span className="capitalize">{service.last_event}</span>
                {parsedMeta?.memoryMB ? (
                  <span className="font-mono tabular-nums opacity-80">
                    {parsedMeta.memoryMB}M
                  </span>
                ) : null}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0 ml-auto">
            <button
              type="button"
              onClick={handleToggleVisibility}
              disabled={isToggling}
              title={
                service.is_public === 1
                  ? "Public: Visible on status page (click to make private)"
                  : "Private: Hidden from status page (click to publish)"
              }
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium transition-all shrink-0 ${
                service.is_public === 1
                  ? "badge-sky"
                  : "glass-pill text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {service.is_public === 1 ? (
                <Eye className="w-3 h-3 shrink-0" />
              ) : (
                <EyeOff className="w-3 h-3 shrink-0" />
              )}
              <span>{service.is_public === 1 ? "Public" : "Private"}</span>
            </button>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize shrink-0 ${statusBadgeClass}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${statusDotClass}`} />
              <span>{service.status}</span>
            </span>
          </div>
        </div>

        {/* Title & Endpoint */}
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${statusDotClass}`} />
            <h3 className="font-semibold text-[var(--text-primary)] text-base tracking-tight truncate min-w-0">
              {service.name}
            </h3>
          </div>

          <p
            className="text-xs text-[var(--text-secondary)] truncate mt-1 pl-5 min-w-0"
            title={service.endpoint}
          >
            {service.endpoint ||
              (service.type === "deadman-cron"
                ? "Crontab heartbeat ping"
                : "Inbound crash ingestion sink")}
          </p>

          {service.keyword && (
            <p className="text-[11px] text-[var(--text-muted)] pl-5 mt-1 truncate min-w-0">
              Asserts keyword:{" "}
              <span className="text-[var(--text-secondary)] font-medium font-mono">
                &ldquo;{service.keyword}&rdquo;
              </span>
            </p>
          )}
        </div>
      </div>

      {/* Mini 24h Sparkline Bars */}
      <div className="space-y-1.5 pt-1 min-w-0">
        <div
          className="flex items-center gap-[3px] h-3.5 min-w-0 w-full"
          title="24-hour availability sparkline"
        >
          {miniBlocks.map((c, i) => (
            <div
              key={i}
              className={`flex-1 h-full min-w-0 rounded-[4px] ${c} hover:brightness-125 transition-all`}
            />
          ))}
        </div>
        <div className="flex justify-between items-center text-[11px] text-[var(--text-muted)] min-w-0">
          <span className="truncate">24h availability</span>
          <span className="font-mono tabular-nums font-semibold text-[var(--accent-emerald)] shrink-0">
            {service.uptime_pct ?? 99.9}% uptime
          </span>
        </div>
      </div>

      {/* Footer Controls */}
      <div className="pt-3 border-t border-[var(--glass-border)] flex flex-col gap-3 min-w-0">
        <div className="flex items-center justify-between text-xs min-w-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <Zap className="w-3.5 h-3.5 text-[var(--accent-emerald)] shrink-0" />
            {service.latency_ms > 0 ? (
              <span
                className={`font-mono tabular-nums font-semibold ${
                  service.latency_ms < 100
                    ? "text-[var(--accent-emerald)]"
                    : service.latency_ms < 300
                    ? "text-[var(--accent-amber)]"
                    : "text-[var(--accent-rose)]"
                }`}
              >
                {service.latency_ms} ms
              </span>
            ) : (
              <span className="text-[var(--text-muted)]">Passive</span>
            )}
          </div>

          {parsedMeta?.uptime ? (
            <span className="glass-pill px-2 py-0.5 text-[10px] font-mono tabular-nums text-[var(--text-secondary)] shrink-0">
              Up {Math.floor(parsedMeta.uptime / 60)}m
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {onConnect && (
            <button
              type="button"
              onClick={() => onConnect(service)}
              className="btn-secondary rounded-full px-3 py-1.5 text-[11px] font-medium inline-flex items-center gap-1.5 text-purple-700 dark:text-purple-400 border-purple-500/35 hover:border-purple-500/60 dark:border-purple-500/30 dark:hover:border-purple-400/50"
              title="View drop-in SDK code and Two-Way Sync beacon"
            >
              <Radio className="w-3 h-3 shrink-0" />
              <span>SDK</span>
            </button>
          )}

          {(service.type === "http-poll" || service.type === "port-check") && (
            <button
              type="button"
              onClick={handleSingleProbe}
              disabled={isTriggering}
              className="btn-secondary rounded-full px-3 py-1.5 text-[11px] font-medium inline-flex items-center gap-1.5"
              title="Test probe immediately"
            >
              <Play
                className={`w-3 h-3 shrink-0 text-[var(--accent-emerald)] ${
                  isTriggering ? "animate-pulse" : ""
                }`}
              />
              <span>Test</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleMaintenance}
            disabled={isTogglingMaint}
            className={`rounded-full px-3 py-1.5 text-[11px] font-medium inline-flex items-center gap-1.5 transition-all ${
              isMaintenance ? "badge-sky" : "btn-secondary"
            }`}
            title="Toggle scheduled maintenance mode"
          >
            <Wrench className="w-3 h-3 shrink-0" />
            <span>{isMaintenance ? "Maint on" : "Maint"}</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="btn-secondary rounded-full px-3 py-1.5 text-[11px] font-medium inline-flex items-center gap-1.5"
            title="Copy API key"
          >
            {copiedKey ? (
              <Check className="w-3 h-3 text-[var(--accent-emerald)] shrink-0" />
            ) : (
              <Copy className="w-3 h-3 shrink-0" />
            )}
            <span>{copiedKey ? "Copied" : "Key"}</span>
          </button>

          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(service)}
              className="btn-secondary rounded-full px-3 py-1.5 text-[11px] font-medium inline-flex items-center gap-1.5"
              title="Edit target configuration"
            >
              <Pencil className="w-3 h-3 text-[var(--accent-cyan)] shrink-0" />
              <span>Edit</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDelete}
            className="ml-auto w-7 h-7 rounded-full text-[var(--text-muted)] hover:text-[var(--accent-rose)] hover:bg-rose-500/15 border border-transparent hover:border-rose-500/30 transition-all inline-flex items-center justify-center shrink-0"
            title="Delete monitored target"
            aria-label="Delete monitored target"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
}
