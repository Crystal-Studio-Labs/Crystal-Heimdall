import React, { useEffect, useState, useCallback, useRef } from "react";
import Navbar from "../components/Navbar";
import ServiceCard, { ServiceItem } from "../components/ServiceCard";
import AddServiceModal from "../components/AddServiceModal";
import EditServiceModal from "../components/EditServiceModal";
import ConnectProjectModal from "../components/ConnectProjectModal";
import IncidentDrawer, { IncidentItem } from "../components/IncidentDrawer";
import SEO from "../components/SEO";
import {
  ShieldCheck,
  Plus,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Search,
  BellRing,
  Play,
  ChevronLeft,
  ChevronRight,
  Zap,
  Radio,
  Bug,
  Volume2,
  VolumeX,
  Code2,
  Copy,
  Check,
  Flame,
  Layers,
  Smartphone,
  SmartphoneCharging,
  Bell,
  Trash2,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useToast } from "../lib/ToastContext";
import {
  isAudioMuted,
  setAudioMuted,
  startContinuousAlarm,
  stopContinuousAlarm,
  isAlarmSounding,
  testAlarmAndNotification,
  triggerMobilePushNotification,
  requestScreenWakeLock,
  releaseScreenWakeLock,
  isScreenWakeLockActive,
  playResolvedChime,
  playCrashSound,
  playTestSound,
} from "../lib/audioAlerts";

interface ErrorIssue {
  id: string;
  project: string;
  title: string;
  error_type: string;
  level: "fatal" | "error" | "warning";
  message: string;
  stack_trace?: string;
  environment: string;
  status: "unresolved" | "resolved" | "ignored";
  events_count: number;
  first_seen_at: number;
  last_seen_at: number;
  metadata_json?: string;
}

interface GroupRecord {
  name: string;
}

export default function DashboardPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<"fleet" | "sentry" | "incidents">("fleet");

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [incidents, setIncidents] = useState<IncidentItem[]>([]);
  const [errorIssues, setErrorIssues] = useState<ErrorIssue[]>([]);
  const [errorStats, setErrorStats] = useState({ total: 0, unresolved: 0, fatal: 0 });

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isTriggeringPoll, setIsTriggeringPoll] = useState(false);
  const [isSimulatingCrash, setIsSimulatingCrash] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [connectService, setConnectService] = useState<ServiceItem | null>(null);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [selectedIncident, setSelectedIncident] = useState<IncidentItem | null>(null);
  const [inspectingError, setInspectingError] = useState<ErrorIssue | null>(null);
  const [copiedDsn, setCopiedDsn] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => isAudioMuted());
  const [isAlarmActive, setIsAlarmActive] = useState<boolean>(() => isAlarmSounding());
  const [wakeLockActive, setWakeLockActive] = useState<boolean>(() => isScreenWakeLockActive());
  const [isTestingAlarm, setIsTestingAlarm] = useState<boolean>(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>(() =>
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "default"
  );

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<"all" | "public" | "private" | "issues" | "maint">("all");
  const [selectedProject, setSelectedProject] = useState<string>("all");
  const [errorFilter, setErrorFilter] = useState<"unresolved" | "all" | "fatal" | "error">("unresolved");
  const [customGroups, setCustomGroups] = useState<string[]>([]);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;

  // Sound detection state tracking
  const prevStatusesRef = useRef<Record<string, string>>({});
  const prevFatalCountRef = useRef<number>(0);

  const loadData = useCallback(async () => {
    try {
      const [srvRes, incRes, errRes, grpRes] = await Promise.all([
        fetch("/api/v1/services"),
        fetch("/api/v1/incidents"),
        fetch("/api/v1/telemetry/errors"),
        fetch("/api/v1/groups"),
      ]);

      if (grpRes.ok) {
        const grpData = await grpRes.json();
        if (grpData && grpData.groups && Array.isArray(grpData.groups)) {
          setCustomGroups(grpData.groups.map((g: GroupRecord) => g.name));
        }
      }

      if (srvRes.ok) {
        const data = await srvRes.json();
        const loadedServices: ServiceItem[] = data.services || [];
        setServices(loadedServices);

        let newOutageDetected = false;
        let failingTargetName = "Monitored Target";
        loadedServices.forEach((svc) => {
          const prev = prevStatusesRef.current[svc.id];
          if (prev && prev !== "critical" && svc.status === "critical") {
            newOutageDetected = true;
            failingTargetName = svc.name;
          }
          prevStatusesRef.current[svc.id] = svc.status;
        });

        const hasAnyCritical = loadedServices.some((s) => s.status === "critical");

        if (newOutageDetected) {
          startContinuousAlarm(`CRITICAL OUTAGE: ${failingTargetName}`);
          setIsAlarmActive(true);
          toast.error(`TELEMETRY ALARM: ${failingTargetName} transitioned to CRITICAL OUTAGE!`);
          triggerMobilePushNotification(
            `🚨 CRITICAL OUTAGE: ${failingTargetName}`,
            `Target ${failingTargetName} dropped offline. Tap to triage on sentinel deck.`,
            { tag: "heimdall-outage-alert" }
          );
        } else if (!hasAnyCritical && isAlarmSounding()) {
          stopContinuousAlarm();
          setIsAlarmActive(false);
          playResolvedChime();
        }
      }

      if (incRes.ok) {
        const data = await incRes.json();
        setIncidents(data.incidents || []);
      }

      if (errRes.ok) {
        const data = await errRes.json();
        setErrorIssues(data.issues || []);
        setErrorStats(data.stats || { total: 0, unresolved: 0, fatal: 0 });

        if (data.stats?.fatal > prevFatalCountRef.current && prevFatalCountRef.current > 0) {
          playCrashSound();
          toast.error("SENTRY ALERT: Inbound Fatal Exception Received!");
        }
        prevFatalCountRef.current = data.stats?.fatal || 0;
      }
    } catch (err) {
      console.error("Failed to load dashboard data:", err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 15000);
    return () => clearInterval(interval);
  }, [loadData]);

  useEffect(() => {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
  }, []);

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    loadData().then(() => toast.info("Dashboard synced with active telemetry & crash sink"));
  };

  const handleToggleSound = () => {
    const next = !muted;
    setAudioMuted(next);
    setMuted(next);
    if (!next) {
      toast.success("Alarm siren & mobile alerts armed");
      playTestSound();
    } else {
      stopContinuousAlarm();
      setIsAlarmActive(false);
      toast.info("Alarm siren & mobile alerts muted");
    }
  };

  const handleTestAlarmAndPush = async () => {
    setIsTestingAlarm(true);
    try {
      if (muted) {
        setAudioMuted(false);
        setMuted(false);
      }
      const { notificationGranted } = await testAlarmAndNotification();
      if (typeof window !== "undefined" && "Notification" in window) {
        setNotifPermission(Notification.permission);
      }
      if (notificationGranted) {
        toast.success("Alarm test: siren sounded & system notification sent!");
      } else {
        toast.info("Alarm test: siren sounded. Mobile push permission not yet granted.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      toast.error(`Alarm test error: ${msg}`);
    } finally {
      setIsTestingAlarm(false);
    }
  };

  const handleToggleWakeLock = async () => {
    if (wakeLockActive) {
      await releaseScreenWakeLock();
      setWakeLockActive(false);
      toast.info("Screen Wake Lock released (device may sleep)");
    } else {
      const success = await requestScreenWakeLock();
      if (success) {
        setWakeLockActive(true);
        toast.success("Screen Wake Lock active (screen will stay awake)");
      } else {
        toast.info("Screen Wake Lock is not supported on this browser/environment");
      }
    }
  };

  const handleRequestNotificationPermission = async () => {
    if (typeof window !== "undefined" && "Notification" in window) {
      const perm = await Notification.requestPermission().catch(() => "denied");
      setNotifPermission(perm as NotificationPermission);
      if (perm === "granted") {
        toast.success("Mobile system push notifications enabled!");
        triggerMobilePushNotification(
          "CRYSTAL HEIMDALL // ENABLED",
          "Mobile sentinel push notifications active and verified.",
          { tag: "heimdall-welcome" }
        );
      } else {
        toast.error("Notification permission was dismissed or blocked");
      }
    }
  };

  const handleSilenceAlarm = () => {
    stopContinuousAlarm();
    setIsAlarmActive(false);
    toast.info("Alarm siren silenced for current outage");
  };

  const handleTriggerGlobalPoll = async () => {
    setIsTriggeringPoll(true);
    try {
      const res = await fetch("/api/v1/cron/poll");
      if (res.ok) {
        const json = await res.json();
        toast.success(
          `Synthetic cycle executed: ${json.summary?.polledCount || 0} probed, ${json.summary?.healthyCount || 0} healthy`
        );
        loadData();
      }
    } catch {
      toast.error("Failed to execute synthetic poll cycle");
    } finally {
      setIsTriggeringPoll(false);
    }
  };

  const handleSimulateCrash = async () => {
    setIsSimulatingCrash(true);
    try {
      const res = await fetch("/api/v1/telemetry/errors/simulate", { method: "POST" });
      if (res.ok) {
        const json = await res.json();
        playCrashSound();
        toast.error(`Simulated Crash: ${json.issue?.title}`);
        loadData();
        setActiveTab("sentry");
      }
    } catch {
      toast.error("Failed to simulate crash");
    } finally {
      setIsSimulatingCrash(false);
    }
  };

  const handleTriageIncident = async (id: string, newStatus: "acknowledged" | "resolved") => {
    try {
      const res = await fetch(`/api/v1/incidents/${id}/ack`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        if (newStatus === "resolved") {
          playResolvedChime();
        }
        toast.success(`Incident triaged to ${newStatus}`);
        loadData();
        if (selectedIncident && selectedIncident.id === id) {
          setSelectedIncident((prev) => (prev ? { ...prev, status: newStatus } : null));
        }
      }
    } catch {
      toast.error("Incident triage failed");
    }
  };

  const handleTriageError = async (id: string, newStatus: "resolved" | "unresolved" | "ignored") => {
    try {
      const res = await fetch(`/api/v1/telemetry/errors/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        if (newStatus === "resolved") {
          playResolvedChime();
        }
        toast.success(`Exception marked as ${newStatus}`);
        loadData();
        if (inspectingError && inspectingError.id === id) {
          setInspectingError((prev) => (prev ? { ...prev, status: newStatus } : null));
        }
      }
    } catch {
      toast.error("Failed to update error status");
    }
  };

  const handleDeleteError = async (id: string) => {
    try {
      const res = await fetch(`/api/v1/telemetry/errors/${id}`, { method: "DELETE" });
      if (res.ok) {
        toast.info("Error record deleted");
        setInspectingError(null);
        loadData();
      }
    } catch {
      toast.error("Failed to delete error record");
    }
  };

  const handleCopyDsn = () => {
    const dsnUrl = `${window.location.origin}/api/v1/telemetry/errors`;
    navigator.clipboard.writeText(dsnUrl);
    setCopiedDsn(true);
    toast.success("Telemetry error ingestion endpoint copied!");
    setTimeout(() => setCopiedDsn(false), 2000);
  };

  // Metrics computation
  const totalServices = services.length;
  const healthyCount = services.filter((s) => s.status === "healthy").length;
  const criticalCount = services.filter((s) => s.status === "critical").length;
  const warningCount = services.filter((s) => s.status === "warning").length;
  const maintCount = services.filter(
    (s) => s.status === "maintenance" || s.is_maintenance === 1
  ).length;

  const avgUptime =
    totalServices > 0
      ? (services.reduce((acc, s) => acc + (s.uptime_pct || 99.9), 0) / totalServices).toFixed(2)
      : "100.00";

  const validLatencies = services.filter((s) => s.latency_ms > 0);
  const avgLatency =
    validLatencies.length > 0
      ? Math.round(validLatencies.reduce((acc, s) => acc + s.latency_ms, 0) / validLatencies.length)
      : 32;

  const activeIncidents = incidents.filter((i) => i.status !== "resolved");

  const projectTags = Array.from(
    new Set([...customGroups, ...services.map((s) => s.group_name || "Production")])
  ).filter(Boolean);

  const filteredServices = services.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.endpoint && s.endpoint.toLowerCase().includes(searchQuery.toLowerCase())) ||
      s.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.group_name && s.group_name.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;
    if (selectedProject !== "all" && (s.group_name || "Production") !== selectedProject) return false;

    if (filterType === "public") return s.is_public === 1;
    if (filterType === "private") return s.is_public === 0;
    if (filterType === "issues") return s.status === "critical" || s.status === "warning";
    if (filterType === "maint") return s.status === "maintenance" || s.is_maintenance === 1;
    return true;
  });

  const filteredErrors = errorIssues.filter((err) => {
    if (errorFilter === "unresolved") return err.status === "unresolved";
    if (errorFilter === "fatal") return err.level === "fatal";
    if (errorFilter === "error") return err.level === "error";
    return true;
  });

  const totalPages = Math.ceil(filteredServices.length / itemsPerPage) || 1;
  const paginatedServices = filteredServices.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className="min-h-screen text-[var(--text-primary)] flex flex-col relative pb-28">
      <SEO
        title="Operator Command Deck // Crystal Heimdall"
        description="Operator control console for managing synthetic fleet monitors, triggering instant probes, toggling maintenance modes, and triaging Sentry crashes."
        canonicalPath="/dashboard"
        noIndex={true}
      />
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Top Header */}
        <header className="glass-panel p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Operator Command Deck • Real-Time</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              Sentinel Telemetry Operations
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Synthetic HTTP monitoring, dead-man cron watchers, and crash exception sinks.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTriggerGlobalPoll}
              disabled={isTriggeringPoll}
              className="btn-secondary px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2"
              title="Run synthetic polling cycle on all registered targets"
            >
              <Play
                className={`w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 ${isTriggeringPoll ? "animate-spin" : ""}`}
              />
              <span>{isTriggeringPoll ? "Probing…" : "Run Poll"}</span>
            </button>

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="btn-secondary p-2.5 text-xs"
              title="Refresh telemetry"
              aria-label="Refresh telemetry"
            >
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? "animate-spin text-emerald-700 dark:text-emerald-400" : ""}`}
              />
            </button>

            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="btn-primary px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Register Target</span>
            </button>
          </div>
        </header>

        {/* Active Critical Outage Banner */}
        {isAlarmActive && (
          <div className="glass-panel glass-notice-critical p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/20 border border-rose-600/35 dark:border-rose-400/40 flex items-center justify-center text-rose-800 dark:text-rose-200 shrink-0 animate-pulse">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-rose-900 dark:text-rose-100">
                  Active Critical Outage — Alarm Sounding
                </h2>
                <p className="text-xs text-rose-800 dark:text-rose-200/90 mt-0.5">
                  One or more monitored targets dropped offline. Persistent alarm siren &amp; mobile notification active.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSilenceAlarm}
              className="px-5 py-2.5 rounded-full bg-rose-700 hover:bg-rose-600 dark:bg-rose-600 dark:hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition shrink-0 shadow-lg shadow-rose-500/25"
            >
              <VolumeX className="w-4 h-4" />
              <span>Silence Alarm</span>
            </button>
          </div>
        )}

        {/* Mobile Sentinel & Audio Alarm Control Deck */}
        <section className="glass-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
              <Smartphone className="w-4 h-4" />
              <span>Mobile Sentinel &amp; Audio Alarm Control</span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Two-tone industrial siren &amp; high-priority mobile push notifications with vibration.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleSound}
              className={`min-h-[40px] px-4 py-2 rounded-full border text-xs font-semibold inline-flex items-center gap-2 transition ${
                muted
                  ? "bg-[var(--glass-input-bg)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  : "bg-emerald-500/15 border-emerald-600/35 dark:border-emerald-400/40 text-emerald-800 dark:text-emerald-200"
              }`}
              title={muted ? "Turn Alarm ON" : "Turn Alarm OFF"}
            >
              {muted ? (
                <>
                  <VolumeX className="w-4 h-4 opacity-70" />
                  <span>Alarm: Off</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4 animate-pulse" />
                  <span>Alarm: Armed</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleTestAlarmAndPush}
              disabled={isTestingAlarm}
              className="min-h-[40px] px-4 py-2 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-600/35 dark:border-rose-400/40 text-rose-800 dark:text-rose-200 text-xs font-semibold inline-flex items-center gap-2 transition"
              title="Test siren audio, phone vibration, and notification alert"
            >
              <BellRing className={`w-4 h-4 ${isTestingAlarm ? "animate-spin" : ""}`} />
              <span>{isTestingAlarm ? "Testing…" : "Test Alarm & Push"}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleWakeLock}
              className={`min-h-[40px] px-4 py-2 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                wakeLockActive
                  ? "bg-amber-500/15 border-amber-600/35 dark:border-amber-400/40 text-amber-800 dark:text-amber-200"
                  : "bg-[var(--glass-input-bg)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
              title="Keep mobile phone screen awake while monitoring"
            >
              <SmartphoneCharging className="w-3.5 h-3.5" />
              <span>{wakeLockActive ? "Screen Awake: On" : "Keep Screen Awake"}</span>
            </button>

            {notifPermission !== "granted" && (
              <button
                type="button"
                onClick={handleRequestNotificationPermission}
                className="btn-cyan min-h-[40px] px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
                title="Authorize browser to post alerts into mobile notification tray"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Enable Mobile Push</span>
              </button>
            )}
          </div>
        </section>

        {/* Fleet Telemetry Stats */}
        <section className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Card 1: Availability Hero */}
          <div className="md:col-span-2 glass-panel p-6 flex flex-col justify-between gap-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-medium text-[var(--text-secondary)] block">
                  Fleet Synthetic Availability
                </span>
                <div className="flex flex-wrap items-center gap-3 mt-2">
                  <span className="text-4xl sm:text-5xl font-bold font-mono tabular-nums tracking-tight text-[var(--text-primary)]">
                    {avgUptime}%
                  </span>
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                      criticalCount > 0
                        ? "badge-rose"
                        : warningCount > 0
                        ? "badge-amber"
                        : "badge-emerald"
                    }`}
                  >
                    {criticalCount > 0
                      ? "Critical Outage"
                      : warningCount > 0
                      ? "Partial Disruption"
                      : "Nominal SLA"}
                  </span>
                </div>
              </div>

              <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-600/25 dark:border-emerald-400/25 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
            </div>

            <div className="pt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-[var(--glass-border)] text-xs">
              <div>
                <span className="text-[var(--text-muted)] text-[11px] block">Healthy</span>
                <span className="text-emerald-700 dark:text-emerald-300 font-mono tabular-nums font-bold text-base">
                  {healthyCount} / {totalServices}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] text-[11px] block">Outages</span>
                <span
                  className={`font-mono tabular-nums font-bold text-base ${
                    criticalCount > 0
                      ? "text-rose-700 dark:text-rose-300"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  {criticalCount}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] text-[11px] block">Maintenance</span>
                <span className="text-sky-700 dark:text-sky-300 font-mono tabular-nums font-bold text-base">
                  {maintCount}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] text-[11px] block">Crash Issues</span>
                <span className="text-purple-700 dark:text-purple-300 font-mono tabular-nums font-bold text-base">
                  {errorStats.unresolved}
                </span>
              </div>
            </div>
          </div>

          {/* Card 2: Round-Trip Latency */}
          <div className="glass-panel p-6 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-xs font-medium text-[var(--text-secondary)] block">
                  Round-Trip Latency
                </span>
                <div className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-[var(--text-primary)] mt-2">
                  {avgLatency}
                  <span className="text-xs font-sans font-medium text-[var(--text-muted)] ml-1">
                    ms
                  </span>
                </div>
                <span className="badge-emerald inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums mt-2.5">
                  Median: &lt;50ms
                </span>
              </div>
              <div className="w-10 h-10 rounded-2xl bg-sky-500/15 border border-sky-600/25 dark:border-sky-400/25 flex items-center justify-center text-sky-700 dark:text-sky-400 shrink-0">
                <Zap className="w-5 h-5" />
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--glass-border)] flex items-center justify-between text-xs">
              <span className="font-mono tabular-nums text-[var(--text-muted)]">
                p95: ~{Math.round(avgLatency * 1.45)}ms
              </span>
              <Link
                to="/dashboard/analytics"
                className="text-cyan-700 dark:text-cyan-300 hover:text-cyan-800 dark:hover:text-cyan-200 hover:underline font-semibold"
              >
                Analytics →
              </Link>
            </div>
          </div>

          {/* Card 3: Crash Sentinel */}
          <div className="glass-panel p-6 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-xs font-medium text-[var(--text-secondary)] block">
                  Sentry Crash Sink
                </span>
                <div className="text-xl font-bold text-[var(--text-primary)] mt-2">
                  <span className="font-mono tabular-nums">{errorStats.unresolved}</span> Active
                </div>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums mt-2.5 ${
                    errorStats.fatal > 0 ? "badge-rose" : "badge-purple"
                  }`}
                >
                  {errorStats.fatal} fatal unhandled
                </span>
              </div>
              <div className="w-10 h-10 rounded-2xl bg-purple-500/15 border border-purple-600/25 dark:border-purple-400/25 flex items-center justify-center text-purple-700 dark:text-purple-400 shrink-0">
                <Bug className="w-5 h-5" />
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--glass-border)] flex items-center justify-between text-xs">
              <span className="text-[var(--text-muted)]">Ingest Active</span>
              <button
                type="button"
                onClick={() => setActiveTab("sentry")}
                className="text-purple-700 dark:text-purple-300 hover:text-purple-800 dark:hover:text-purple-200 hover:underline font-semibold"
              >
                Inspect Sink →
              </button>
            </div>
          </div>
        </section>

        {/* Dashboard Segmented Tabs */}
        <div className="flex items-center overflow-x-auto pb-1">
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[var(--glass-input-bg)] border border-[var(--glass-border)] backdrop-blur-xl">
            {[
              { id: "fleet" as const, label: `Monitors Fleet (${services.length})`, icon: Layers },
              {
                id: "sentry" as const,
                label: `Sentry Crash Sentinel (${errorStats.unresolved})`,
                icon: Bug,
              },
              {
                id: "incidents" as const,
                label: `Active Incidents (${activeIncidents.length})`,
                icon: AlertTriangle,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-2 transition whitespace-nowrap ${
                    isActive
                      ? "glass-pill-active text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      isActive ? "text-emerald-700 dark:text-emerald-400" : "opacity-70"
                    }`}
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* TAB 1: FLEET MONITORS */}
        {activeTab === "fleet" && (
          <section className="space-y-4">
            <div className="glass-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
                  Monitored Services &amp; Endpoints{" "}
                  <span className="font-mono tabular-nums text-[var(--text-muted)] text-sm">
                    ({filteredServices.length})
                  </span>
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Run an instant single probe or toggle maintenance mode on any monitor.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 text-[var(--text-muted)] pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Filter targets…"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="glass-input w-full pl-9 pr-3.5 py-2 text-xs placeholder:text-[var(--text-muted)]"
                  />
                </div>

                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[var(--glass-input-bg)] border border-[var(--glass-border)] overflow-x-auto max-w-full">
                  {(["all", "public", "private", "issues", "maint"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        setFilterType(tab);
                        setCurrentPage(1);
                      }}
                      className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition whitespace-nowrap ${
                        filterType === tab
                          ? "glass-pill-active text-[var(--text-primary)]"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Project Filter Strip */}
            {projectTags.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1 inline-flex items-center gap-1 shrink-0">
                  <Layers className="w-3.5 h-3.5 text-cyan-700 dark:text-cyan-400" />
                  <span>Project:</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProject("all");
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition shrink-0 ${
                    selectedProject === "all"
                      ? "bg-cyan-500/15 border-cyan-600/45 dark:border-cyan-400/45 text-cyan-800 dark:text-cyan-200"
                      : "glass-pill text-[var(--text-secondary)] border-[var(--glass-border)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  All ({services.length})
                </button>
                {projectTags.map((tag) => {
                  const count = services.filter((s) => (s.group_name || "Production") === tag).length;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        setSelectedProject(tag);
                        setCurrentPage(1);
                      }}
                      className={`px-3 py-1 rounded-full text-xs font-medium border transition shrink-0 ${
                        selectedProject === tag
                          ? "bg-cyan-500/15 border-cyan-600/45 dark:border-cyan-400/45 text-cyan-800 dark:text-cyan-200"
                          : "glass-pill text-[var(--text-secondary)] border-[var(--glass-border)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {tag} ({count})
                    </button>
                  );
                })}
              </div>
            )}

            {/* Target Cards Grid */}
            {isLoading ? (
              <div className="glass-panel py-20 text-center text-[var(--text-secondary)] text-sm flex flex-col items-center justify-center gap-3">
                <RefreshCw className="w-6 h-6 animate-spin text-emerald-700 dark:text-emerald-400" />
                <span>Fetching telemetry conduits…</span>
              </div>
            ) : filteredServices.length === 0 ? (
              <div className="glass-panel py-16 text-center p-8 space-y-4">
                <Radio className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
                <p className="text-sm text-[var(--text-secondary)]">
                  No monitored targets match the current filter criteria.
                </p>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(true)}
                  className="btn-primary px-5 py-2.5 text-xs font-semibold"
                >
                  Register First Target
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 min-w-0">
                {paginatedServices.map((service) => (
                  <ServiceCard
                    key={service.id}
                    service={service}
                    onRefresh={loadData}
                    onEdit={(s) => setEditingService(s)}
                    onConnect={(s) => {
                      setConnectService(s);
                      setIsConnectModalOpen(true);
                    }}
                  />
                ))}
              </div>
            )}

            {/* Pagination */}
            {filteredServices.length > itemsPerPage && (
              <div className="glass-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs mt-4">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                  disabled={currentPage === 1}
                  className="btn-secondary px-3.5 py-1.5 disabled:opacity-35 inline-flex items-center gap-1 font-semibold"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Prev</span>
                </button>

                <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                  Page {currentPage} of {totalPages} • Showing{" "}
                  {Math.min((currentPage - 1) * itemsPerPage + 1, filteredServices.length)}-
                  {Math.min(currentPage * itemsPerPage, filteredServices.length)} of{" "}
                  {filteredServices.length}
                </span>

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="btn-secondary px-3.5 py-1.5 disabled:opacity-35 inline-flex items-center gap-1 font-semibold"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </section>
        )}

        {/* TAB 2: SENTRY CRASH SENTINEL */}
        {activeTab === "sentry" && (
          <section className="space-y-6">
            <div className="glass-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Bug className="w-5 h-5 text-purple-700 dark:text-purple-400" />
                  <span>Sentry Crash Sentinel &amp; Exception Ingest</span>
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                  Real-time crash tracking, unhandled exceptions, and stack trace forensics.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyDsn}
                  className="btn-secondary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
                  title="Copy Ingest Webhook URL"
                >
                  {copiedDsn ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedDsn ? "DSN Copied" : "Copy Sink URL"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSimulateCrash}
                  disabled={isSimulatingCrash}
                  className="px-3.5 py-2 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-600/35 dark:border-rose-400/40 text-rose-800 dark:text-rose-200 text-xs font-semibold inline-flex items-center gap-1.5 transition"
                  title="Generate a test crash report"
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>{isSimulatingCrash ? "Simulating…" : "Simulate Crash"}</span>
                </button>

                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[var(--glass-input-bg)] border border-[var(--glass-border)]">
                  {(["unresolved", "all", "fatal", "error"] as const).map((filter) => (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setErrorFilter(filter)}
                      className={`px-3 py-1 rounded-full capitalize text-xs font-semibold transition ${
                        errorFilter === filter
                          ? "glass-pill-active text-[var(--text-primary)]"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
                      }`}
                    >
                      {filter}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredErrors.length === 0 ? (
              <div className="glass-panel p-14 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-600/25 dark:border-emerald-400/25 flex items-center justify-center text-emerald-700 dark:text-emerald-400 mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="font-semibold text-[var(--text-primary)] text-base">
                  Zero Unhandled Exceptions
                </h3>
                <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
                  No crash reports matching current filters. Dispatch crashes via POST to{" "}
                  <code className="font-mono text-xs px-1.5 py-0.5 rounded-md bg-[var(--glass-input-bg)] border border-[var(--glass-border)]">
                    /api/v1/telemetry/errors
                  </code>
                  .
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredErrors.map((issue) => {
                  const isFatal = issue.level === "fatal";
                  const isResolved = issue.status === "resolved";

                  return (
                    <article
                      key={issue.id}
                      className={`glass-panel p-5 space-y-3 transition-all ${
                        isResolved
                          ? "opacity-65"
                          : isFatal
                          ? "border-rose-500/40 bg-rose-500/5"
                          : ""
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                              isResolved
                                ? "badge-emerald"
                                : isFatal
                                ? "badge-rose"
                                : "badge-purple"
                            }`}
                          >
                            {isResolved ? "Resolved" : issue.level}
                          </span>

                          <span className="glass-pill px-2.5 py-0.5 text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 border border-[var(--glass-border)]">
                            {issue.project}
                          </span>

                          <span className="text-sm font-semibold text-[var(--text-primary)]">
                            {issue.title}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                          <span className="text-purple-700 dark:text-purple-300 font-semibold">
                            ×{issue.events_count} events
                          </span>
                          <span className="text-[var(--text-muted)]">
                            {new Date(issue.last_seen_at).toLocaleTimeString()}
                          </span>
                        </div>
                      </div>

                      <p className="text-xs font-mono text-[var(--text-secondary)] bg-[var(--glass-input-bg)] p-3 rounded-xl border border-[var(--glass-border)]">
                        {issue.message}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                        <div className="flex items-center gap-2 font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                          <span>Env: {issue.environment}</span>
                          <span>•</span>
                          <span>
                            First seen: {new Date(issue.first_seen_at).toLocaleDateString()}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {issue.stack_trace && (
                            <button
                              type="button"
                              onClick={() => setInspectingError(issue)}
                              className="btn-secondary px-3 py-1.5 text-xs font-semibold"
                            >
                              View Stack Trace
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              handleTriageError(issue.id, isResolved ? "unresolved" : "resolved")
                            }
                            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
                              isResolved
                                ? "btn-secondary"
                                : "bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-600/35 dark:border-emerald-400/40 text-emerald-800 dark:text-emerald-200"
                            }`}
                          >
                            {isResolved ? "Reopen" : "Mark Resolved"}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteError(issue.id)}
                            className="p-2 rounded-full text-[var(--text-muted)] hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-500/10 transition"
                            title="Delete exception record"
                            aria-label="Delete exception record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Quick Ingestion SDK Card */}
            <div className="glass-panel p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Code2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Sentry Telemetry Ingestion Conduit
                </h3>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                Plug your frontend apps, Node.js workers, or Python services directly into Crystal Heimdall using standard HTTP POST:
              </p>

              <pre className="p-5 rounded-2xl bg-slate-950/90 dark:bg-black/55 border border-slate-800/80 dark:border-white/10 text-xs font-mono text-emerald-300 overflow-x-auto leading-relaxed">
                {`// Browser / Node.js Ingestion Snippet
window.onerror = (message, source, lineno, colno, error) => {
  fetch("${window.location.origin}/api/v1/telemetry/errors", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      project: "My-Web-App",
      error_type: error?.name || "Error",
      message: String(message),
      level: "fatal",
      stack_trace: error?.stack,
      environment: "production"
    })
  });
};`}
              </pre>
            </div>
          </section>
        )}

        {/* TAB 3: ACTIVE INCIDENTS */}
        {activeTab === "incidents" && (
          <section className="space-y-4">
            {activeIncidents.length > 0 ? (
              <div className="glass-panel glass-notice-critical p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-rose-600/25 dark:border-rose-400/25">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-rose-500/20 border border-rose-600/35 dark:border-rose-400/35 flex items-center justify-center text-rose-800 dark:text-rose-300">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-[var(--text-primary)]">
                        Active Incidents &amp; Disruptions ({activeIncidents.length})
                      </h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Immediate operator triage required
                      </p>
                    </div>
                  </div>
                  <span className="badge-rose px-3 py-1 rounded-full text-[11px] font-semibold">
                    Attention Required
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeIncidents.map((incident) => (
                    <div
                      key={incident.id}
                      className="glass-card p-5 flex flex-col justify-between gap-3 border-rose-500/30"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="badge-rose px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize">
                            {incident.severity}
                          </span>
                          <span className="font-mono tabular-nums text-[var(--text-muted)]">
                            {new Date(incident.last_seen_at).toLocaleTimeString()}
                          </span>
                        </div>
                        <h3 className="font-semibold text-sm text-[var(--text-primary)]">
                          {incident.title}
                        </h3>
                        {incident.message && (
                          <p className="text-xs text-[var(--text-secondary)] truncate">
                            {incident.message}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-[var(--glass-border)] flex items-center justify-between text-xs">
                        <span className="font-mono tabular-nums text-sky-700 dark:text-sky-300 font-medium">
                          ×{incident.occurrences_count} alerts
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedIncident(incident)}
                            className="btn-secondary px-3 py-1.5 text-xs font-semibold"
                          >
                            Inspect
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTriageIncident(incident.id, "resolved")}
                            className="btn-primary px-3.5 py-1.5 text-xs font-semibold"
                          >
                            Resolve
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="glass-panel p-8 border-emerald-600/30 dark:border-emerald-400/35 bg-emerald-500/10 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-600/35 dark:border-emerald-400/35 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-[var(--text-primary)] text-base">
                      Zero Active Outages
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)]">
                      All synthetic probes, workers, and cron health checks are operating nominally.
                    </p>
                  </div>
                </div>
                <span className="badge-emerald px-3.5 py-1 rounded-full text-xs font-semibold">
                  All Systems Online
                </span>
              </div>
            )}
          </section>
        )}
      </main>

      {/* Sentry Error Inspector Drawer */}
      {inspectingError && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-end bg-black/55 backdrop-blur-md p-2 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspectingError(null);
          }}
        >
          <div className="w-full max-w-2xl h-full max-h-[calc(100vh-2rem)] glass-modal p-6 sm:p-8 overflow-y-auto space-y-6 flex flex-col">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--glass-border)]">
              <div className="space-y-1">
                <span className="text-xs font-semibold text-purple-700 dark:text-purple-300">
                  Sentry Crash Forensics
                </span>
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  {inspectingError.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectingError(null)}
                className="p-2 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] transition"
                aria-label="Close inspector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 flex-1">
              <div className="grid grid-cols-3 gap-3">
                <div className="glass-card p-3.5">
                  <span className="text-[11px] text-[var(--text-muted)] block">Project</span>
                  <span className="text-sm text-[var(--text-primary)] font-semibold">
                    {inspectingError.project}
                  </span>
                </div>
                <div className="glass-card p-3.5">
                  <span className="text-[11px] text-[var(--text-muted)] block">Severity</span>
                  <span className="text-sm text-rose-700 dark:text-rose-300 font-semibold capitalize">
                    {inspectingError.level}
                  </span>
                </div>
                <div className="glass-card p-3.5">
                  <span className="text-[11px] text-[var(--text-muted)] block">Total Events</span>
                  <span className="text-sm font-mono tabular-nums text-purple-700 dark:text-purple-300 font-semibold">
                    {inspectingError.events_count}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-secondary)] block">
                  Exception Message
                </span>
                <div className="p-3.5 rounded-xl bg-[var(--glass-input-bg)] border border-[var(--glass-border)] text-sm font-mono text-[var(--text-primary)]">
                  {inspectingError.message}
                </div>
              </div>

              {inspectingError.stack_trace && (
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-[var(--text-secondary)] block">
                    Call Stack Trace
                  </span>
                  <pre className="p-4 rounded-2xl bg-slate-950/90 dark:bg-black/55 border border-slate-800/80 dark:border-white/10 text-rose-300 text-xs overflow-x-auto whitespace-pre font-mono leading-relaxed">
                    {inspectingError.stack_trace}
                  </pre>
                </div>
              )}

              {inspectingError.metadata_json && (
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-[var(--text-secondary)] block">
                    Metadata Context
                  </span>
                  <pre className="p-4 rounded-2xl bg-slate-950/90 dark:bg-black/55 border border-slate-800/80 dark:border-white/10 text-cyan-300 text-xs overflow-x-auto font-mono">
                    {JSON.stringify(JSON.parse(inspectingError.metadata_json), null, 2)}
                  </pre>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[var(--glass-border)] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleDeleteError(inspectingError.id)}
                className="px-4 py-2 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-600/35 dark:border-rose-400/40 text-rose-800 dark:text-rose-200 font-semibold text-xs transition"
              >
                Delete Record
              </button>

              <button
                type="button"
                onClick={() =>
                  handleTriageError(
                    inspectingError.id,
                    inspectingError.status === "resolved" ? "unresolved" : "resolved"
                  )
                }
                className="btn-primary px-5 py-2 text-xs font-semibold"
              >
                {inspectingError.status === "resolved" ? "Reopen Issue" : "Resolve Issue"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals & Drawer */}
      <AddServiceModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onCreated={loadData}
        onOpenSdk={(service) => {
          setConnectService(service);
          setIsConnectModalOpen(true);
        }}
      />

      <EditServiceModal
        isOpen={Boolean(editingService)}
        service={editingService}
        onClose={() => setEditingService(null)}
        onUpdated={loadData}
      />

      <ConnectProjectModal
        isOpen={isConnectModalOpen}
        initialService={connectService}
        onClose={() => {
          setIsConnectModalOpen(false);
          setConnectService(null);
        }}
        onCreated={loadData}
      />

      <IncidentDrawer
        incident={selectedIncident}
        onClose={() => setSelectedIncident(null)}
        onResolve={async (id) => {
          await handleTriageIncident(id, "resolved");
        }}
        onIncidentUpdated={loadData}
      />
    </div>
  );
}
