import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import AdminShell from "../components/AdminShell";
import SEO from "../components/SEO";
import {
  Send,
  Code2,
  Shield,
  Terminal,
  Globe,
  Clock,
  MessageSquare,
  Eye,
  EyeOff,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Save,
  Wrench,
  Trash2,
  Database,
  Cpu,
  Layers,
  Server,
  Webhook,
  Rss,
  ExternalLink,
  Plus,
  Edit2,
  RefreshCw,
  FolderPlus,
  Mail,
  Calendar,
  Download,
  Radio,
  LogOut,
  Lock,
  Sun,
  Moon,
  X,
} from "lucide-react";
import { useToast } from "../lib/ToastContext";
import { getAuthToken, clearAuthToken } from "../lib/api";
import {
  AppearanceMode,
  getAppearanceMode,
  setAppearanceMode,
} from "../lib/theme";

export interface ProjectGroup {
  id: string;
  name: string;
  environment: "production" | "staging" | "development" | "edge";
  color: string;
  description: string;
  created_at: number;
  service_count: number;
  healthy_count: number;
  warning_count: number;
  critical_count: number;
  maintenance_count: number;
  avg_uptime: number;
  avg_latency: number;
  status: string;
}

interface StatusSettings {
  page_title: string;
  page_description: string;
  announcement_banner: string;
  announcement_type: "none" | "info" | "warning" | "critical";
  show_sla: boolean;
  show_incidents: boolean;
  footer_text: string;
  support_url: string;
  accent_color?: string;
}

interface AdvancedSettings {
  default_poll_interval: string;
  default_timeout: string;
  max_retries: string;
  resend_interval: string;
  ssl_warning_days: string;
  ignore_ssl_errors: boolean;
  default_http_method: string;
  user_agent: string;
  follow_redirects: boolean;
  accepted_status_codes: string;
  telemetry_retention_days: string;
}

interface ServiceSummary {
  id: string;
  name: string;
  group_name?: string;
}

interface SubscriberRecord {
  id: string;
  type: "email" | "webhook" | string;
  target: string;
  scope: string;
  createdAt: number;
}

interface MaintenanceRecord {
  id: string;
  title: string;
  description?: string;
  startTime: number;
  endTime: number;
  affectedServices?: string[];
  status: "scheduled" | "in_progress" | "completed" | string;
}

interface SimulationResult {
  success: boolean;
  message: string;
  statusCode?: number;
  latencyMs?: number;
  simulatedPayload?: unknown;
}

interface SimulationRequest {
  type: "discord" | "telegram" | "generic";
  severity: "critical" | "warning" | "info";
  serviceName: string;
  title?: string;
  message?: string;
  webhookUrl?: string;
  token?: string;
  chatId?: string;
}

type SettingsTab =
  | "status"
  | "groups"
  | "badges"
  | "advanced"
  | "alerts"
  | "subscribers"
  | "maintenance"
  | "security";

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Unexpected network error";
}

export default function SettingsPage() {
  const toast = useToast();
  const navigate = useNavigate();

  const handleOperatorSignOut = () => {
    clearAuthToken();
    toast.info("Signed out of Operator Console. Session terminated.");
    navigate("/");
  };

  const [activeTab, setActiveTab] = useState<SettingsTab>("status");
  const [appearance, setAppearance] = useState<AppearanceMode>(() => getAppearanceMode());

  const handleAppearanceChange = (mode: AppearanceMode) => {
    setAppearanceMode(mode);
    setAppearance(mode);
    toast.success(
      mode === "dark" ? "Switched to Dark Liquid Glass" : "Switched to Light Frost Glass"
    );
  };

  // Status Page Configuration
  const [statusSettings, setStatusSettings] = useState<StatusSettings>({
    page_title: "Crystal Heimdall",
    page_description: "Continuous Multi-Point Health Monitoring & Real-Time Incident Status",
    announcement_banner: "All core systems nominal across all regions.",
    announcement_type: "info",
    show_sla: true,
    show_incidents: true,
    footer_text: "Crystal Studio Labs • Autonomous Reliability Sentinel",
    support_url: "https://github.com/Crystal-Studio-Labs",
    accent_color: "emerald",
  });
  const [isSavingStatus, setIsSavingStatus] = useState(false);

  // Advanced Engine Settings
  const [advancedSettings, setAdvancedSettings] = useState<AdvancedSettings>({
    default_poll_interval: "60",
    default_timeout: "10",
    max_retries: "2",
    resend_interval: "5",
    ssl_warning_days: "30",
    ignore_ssl_errors: false,
    default_http_method: "GET",
    user_agent: "Crystal-Heimdall/2.0 (+https://github.com/Crystal-Studio-Labs)",
    follow_redirects: true,
    accepted_status_codes: "200-299, 301, 302",
    telemetry_retention_days: "30",
  });
  const [isSavingAdvanced, setIsSavingAdvanced] = useState(false);
  const [isPurging, setIsPurging] = useState(false);

  // Dynamic Project & Environment Groups
  const [groups, setGroups] = useState<ProjectGroup[]>([]);
  const [isLoadingGroups, setIsLoadingGroups] = useState(false);
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<ProjectGroup | null>(null);
  const [groupForm, setGroupForm] = useState<{
    name: string;
    environment: "production" | "staging" | "development" | "edge";
    color: string;
    description: string;
  }>({
    name: "",
    environment: "production",
    color: "#06b6d4",
    description: "",
  });
  const [isSavingGroup, setIsSavingGroup] = useState(false);

  // Dynamic Badges Hub
  const [allServices, setAllServices] = useState<ServiceSummary[]>([]);
  const [badgeScope, setBadgeScope] = useState<"fleet" | "group" | "service">("fleet");
  const [selectedBadgeGroup, setSelectedBadgeGroup] = useState<string>("Production");
  const [selectedBadgeService, setSelectedBadgeService] = useState<string>("");
  const [badgeMetric, setBadgeMetric] = useState<"status" | "uptime" | "latency">("status");
  const [badgeCustomLabel, setBadgeCustomLabel] = useState<string>("");
  const [badgeRedirectUrl, setBadgeRedirectUrl] = useState<string>(
    "https://crystal-heimdall.vercel.app/"
  );
  const [badgeStyle, setBadgeStyle] = useState<"flat-square" | "pill" | "flat">("flat-square");
  const [badgePulse, setBadgePulse] = useState<boolean>(true);
  const [badgeColor, setBadgeColor] = useState<string>("");

  const fetchGroups = async () => {
    setIsLoadingGroups(true);
    try {
      const res = await fetch("/api/v1/groups");
      const data = await res.json();
      if (data && data.groups && Array.isArray(data.groups)) {
        const list = data.groups as ProjectGroup[];
        setGroups(list);
        if (list.length > 0) {
          setSelectedBadgeGroup((prev) => {
            const exists = list.some((g) => g.name === prev);
            return exists ? prev : list[0].name;
          });
        }
      }
    } catch (err) {
      console.error("Failed to fetch groups", err);
    } finally {
      setIsLoadingGroups(false);
    }
  };

  const fetchServicesForBadges = async () => {
    try {
      const res = await fetch("/api/v1/services");
      const data = await res.json();
      const rawList = data?.services || (Array.isArray(data) ? data : []);
      if (Array.isArray(rawList) && rawList.length > 0) {
        const list = rawList as ServiceSummary[];
        setAllServices(list);
        setSelectedBadgeService((prev) => {
          const exists = list.some((s) => s.id === prev);
          return exists ? prev : list[0].id;
        });
      }
    } catch (err) {
      console.error("Failed to fetch services for badges", err);
    }
  };

  useEffect(() => {
    if (activeTab === "badges") {
      fetchGroups();
      fetchServicesForBadges();
    }
  }, [activeTab]);

  useEffect(() => {
    if (allServices.length > 0) {
      const isValid =
        selectedBadgeService && allServices.some((s) => s.id === selectedBadgeService);
      if (!isValid) {
        const firstId = allServices[0].id;
        setSelectedBadgeService(firstId);
        if (badgeScope === "service") {
          setBadgeRedirectUrl(`https://crystal-heimdall.vercel.app/service/${firstId}`);
        }
      }
    }
  }, [allServices, badgeScope, selectedBadgeService]);

  useEffect(() => {
    if (groups.length > 0) {
      const isValid = selectedBadgeGroup && groups.some((g) => g.name === selectedBadgeGroup);
      if (!isValid) {
        setSelectedBadgeGroup(groups[0].name);
      }
    }
  }, [groups, selectedBadgeGroup]);

  const handleScopeChange = (newScope: "fleet" | "group" | "service") => {
    setBadgeScope(newScope);
    if (newScope === "service") {
      const activeSvcId =
        selectedBadgeService && allServices.some((s) => s.id === selectedBadgeService)
          ? selectedBadgeService
          : allServices[0]?.id || "";
      if (activeSvcId) {
        setSelectedBadgeService(activeSvcId);
        setBadgeRedirectUrl(`https://crystal-heimdall.vercel.app/service/${activeSvcId}`);
      } else {
        setBadgeRedirectUrl("https://crystal-heimdall.vercel.app/");
      }
    } else if (newScope === "group") {
      const activeGroup =
        selectedBadgeGroup && groups.some((g) => g.name === selectedBadgeGroup)
          ? selectedBadgeGroup
          : groups[0]?.name || "Production";
      setSelectedBadgeGroup(activeGroup);
      setBadgeRedirectUrl("https://crystal-heimdall.vercel.app/");
    } else {
      setBadgeRedirectUrl("https://crystal-heimdall.vercel.app/");
    }
  };

  const handleSelectBadgeService = (svcId: string) => {
    setSelectedBadgeService(svcId);
    if (svcId) {
      setBadgeRedirectUrl(`https://crystal-heimdall.vercel.app/service/${svcId}`);
    }
  };

  const handleSelectBadgeGroup = (groupName: string) => {
    setSelectedBadgeGroup(groupName);
  };

  const handleOpenCreateGroup = () => {
    setEditingGroup(null);
    setGroupForm({
      name: "",
      environment: "production",
      color: "#06b6d4",
      description: "",
    });
    setIsGroupModalOpen(true);
  };

  const handleOpenEditGroup = (g: ProjectGroup) => {
    setEditingGroup(g);
    setGroupForm({
      name: g.name,
      environment: g.environment || "production",
      color: g.color || "#06b6d4",
      description: g.description || "",
    });
    setIsGroupModalOpen(true);
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = groupForm.name.trim();
    if (!trimmed) {
      toast.error("Group name is required");
      return;
    }
    setIsSavingGroup(true);
    try {
      const isEdit = Boolean(editingGroup);
      const url = isEdit ? `/api/v1/groups/${editingGroup!.id}` : "/api/v1/groups";
      const method = isEdit ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(groupForm),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(
          isEdit ? `Group '${trimmed}' updated successfully!` : `Group '${trimmed}' created!`
        );
        setIsGroupModalOpen(false);
        fetchGroups();
      } else {
        toast.error(data.error || "Failed to save project group");
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err));
    } finally {
      setIsSavingGroup(false);
    }
  };

  const handleDeleteGroup = async (g: ProjectGroup) => {
    if (g.name.toLowerCase() === "production" && groups.length <= 1) {
      toast.error("Cannot delete the default Production group.");
      return;
    }
    if (
      !window.confirm(
        `Are you sure you want to delete group '${g.name}'? All member services will be reassigned to 'Production'.`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/v1/groups/${g.id}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message || `Group '${g.name}' deleted.`);
        fetchGroups();
      } else {
        toast.error(data.error || "Failed to delete group");
      }
    } catch {
      toast.error("Network error deleting group");
    }
  };

  useEffect(() => {
    fetchGroups();
    fetchServicesForBadges();

    fetch("/api/v1/status/settings")
      .then((r) => r.json())
      .then((data) => {
        if (data && data.settings) {
          const s = data.settings;
          const bannerType: StatusSettings["announcement_type"] =
            s.announcement_type === "none" ||
            s.announcement_type === "warning" ||
            s.announcement_type === "critical"
              ? s.announcement_type
              : "info";

          setStatusSettings({
            page_title: s.page_title || "Crystal Heimdall",
            page_description:
              s.page_description ||
              "Continuous Multi-Point Health Monitoring & Real-Time Incident Status",
            announcement_banner: s.announcement_banner || "",
            announcement_type: bannerType,
            show_sla:
              s.show_sla === undefined
                ? true
                : s.show_sla === "true" || s.show_sla === true,
            show_incidents:
              s.show_incidents === undefined
                ? true
                : s.show_incidents === "true" || s.show_incidents === true,
            footer_text:
              s.footer_text || "Crystal Studio Labs • Autonomous Reliability Sentinel",
            support_url: s.support_url || "https://github.com/Crystal-Studio-Labs",
            accent_color: s.accent_color || "emerald",
          });

          setAdvancedSettings({
            default_poll_interval: s.default_poll_interval || "60",
            default_timeout: s.default_timeout || "10",
            max_retries: s.max_retries || "2",
            resend_interval: s.resend_interval || "5",
            ssl_warning_days: s.ssl_warning_days || "30",
            ignore_ssl_errors:
              s.ignore_ssl_errors === "true" || s.ignore_ssl_errors === true,
            default_http_method: s.default_http_method || "GET",
            user_agent:
              s.user_agent ||
              "Crystal-Heimdall/2.0 (+https://github.com/Crystal-Studio-Labs)",
            follow_redirects:
              s.follow_redirects === "true" ||
              s.follow_redirects === true ||
              s.follow_redirects === undefined,
            accepted_status_codes: s.accepted_status_codes || "200-299, 301, 302",
            telemetry_retention_days: s.telemetry_retention_days || "30",
          });
        }
      })
      .catch(() => {});
  }, []);

  const handleSaveStatusSettings = async () => {
    setIsSavingStatus(true);
    try {
      const res = await fetch("/api/v1/status/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...statusSettings,
          show_sla: String(statusSettings.show_sla),
          show_incidents: String(statusSettings.show_incidents),
        }),
      });

      if (res.ok) {
        toast.success("Status page settings updated successfully!");
      } else {
        toast.error("Failed to save settings");
      }
    } catch {
      toast.error("Network error while saving settings");
    } finally {
      setIsSavingStatus(false);
    }
  };

  const handleSaveAdvancedSettings = async () => {
    setIsSavingAdvanced(true);
    try {
      const res = await fetch("/api/v1/status/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...advancedSettings,
          ignore_ssl_errors: String(advancedSettings.ignore_ssl_errors),
          follow_redirects: String(advancedSettings.follow_redirects),
        }),
      });

      if (res.ok) {
        toast.success("Engine configuration saved!");
      } else {
        toast.error("Failed to save advanced settings");
      }
    } catch {
      toast.error("Network error while saving advanced settings");
    } finally {
      setIsSavingAdvanced(false);
    }
  };

  const handlePurgeAction = async (action: string, label: string) => {
    setIsPurging(true);
    try {
      const res = await fetch("/api/v1/status/purge-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message || `${label} completed!`);
      } else {
        toast.error(data.error || "Failed to execute purge action");
      }
    } catch {
      toast.error("Network error executing maintenance action");
    } finally {
      setIsPurging(false);
    }
  };

  // Discord State
  const [discordWebhookUrl, setDiscordWebhookUrl] = useState(
    localStorage.getItem("heimdall_discord_webhook") || ""
  );
  const [showDiscord, setShowDiscord] = useState(false);
  const [discordTesting, setDiscordTesting] = useState(false);
  const [discordStatus, setDiscordStatus] = useState<string | null>(null);

  // Telegram State
  const [telegramToken, setTelegramToken] = useState(
    localStorage.getItem("heimdall_telegram_token") || ""
  );
  const [telegramChatId, setTelegramChatId] = useState(
    localStorage.getItem("heimdall_telegram_chat_id") || ""
  );
  const [showTelegramToken, setShowTelegramToken] = useState(false);
  const [telegramTesting, setTelegramTesting] = useState(false);
  const [telegramStatus, setTelegramStatus] = useState<string | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success("Snippet copied to clipboard");
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleTestDiscord = async () => {
    if (!discordWebhookUrl.trim()) {
      setDiscordStatus("Please enter a Discord Webhook URL first.");
      toast.error("Please enter a Discord Webhook URL");
      return;
    }
    setDiscordTesting(true);
    setDiscordStatus(null);
    try {
      localStorage.setItem("heimdall_discord_webhook", discordWebhookUrl.trim());
      const res = await fetch("/api/v1/channels/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "discord", webhookUrl: discordWebhookUrl.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        setDiscordStatus("✅ Test embed dispatched successfully to your Discord channel!");
        toast.success("Test embed sent to Discord!");
      } else {
        setDiscordStatus(`❌ Dispatch failed: ${data.error || "Unknown error"}`);
        toast.error("Discord dispatch failed");
      }
    } catch (err: unknown) {
      const msg = getErrorMessage(err);
      setDiscordStatus(`❌ Network error: ${msg}`);
      toast.error(msg);
    } finally {
      setDiscordTesting(false);
    }
  };

  const handleTestTelegram = async () => {
    if (!telegramToken.trim() || !telegramChatId.trim()) {
      setTelegramStatus("Please enter both Telegram Bot Token and Chat ID.");
      toast.error("Please enter Bot Token and Chat ID");
      return;
    }
    setTelegramTesting(true);
    setTelegramStatus(null);
    try {
      localStorage.setItem("heimdall_telegram_token", telegramToken.trim());
      localStorage.setItem("heimdall_telegram_chat_id", telegramChatId.trim());
      const res = await fetch("/api/v1/channels/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "telegram",
          token: telegramToken.trim(),
          chatId: telegramChatId.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setTelegramStatus("✅ Test alert sent to Telegram chat!");
        toast.success("Test alert sent to Telegram!");
      } else {
        setTelegramStatus(`❌ Dispatch failed: ${data.error || "Unknown error"}`);
        toast.error("Telegram dispatch failed");
      }
    } catch (err: unknown) {
      const msg = getErrorMessage(err);
      setTelegramStatus(`❌ Network error: ${msg}`);
      toast.error(msg);
    } finally {
      setTelegramTesting(false);
    }
  };

  // Generic Webhook State
  const [genericWebhookUrl, setGenericWebhookUrl] = useState(
    localStorage.getItem("heimdall_generic_webhook") || ""
  );
  const [genericTesting, setGenericTesting] = useState(false);
  const [genericStatus, setGenericStatus] = useState<string | null>(null);

  const handleTestGenericWebhook = async () => {
    if (!genericWebhookUrl.trim()) {
      setGenericStatus("Please enter a Generic Webhook URL first.");
      toast.error("Please enter a Generic Webhook URL");
      return;
    }
    setGenericTesting(true);
    setGenericStatus(null);
    try {
      localStorage.setItem("heimdall_generic_webhook", genericWebhookUrl.trim());
      const res = await fetch("/api/v1/channels/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "generic", webhookUrl: genericWebhookUrl.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        setGenericStatus(
          "✅ Test alert successfully dispatched to generic webhook endpoint!"
        );
        toast.success("Test payload delivered to generic webhook!");
      } else {
        setGenericStatus(
          `❌ Dispatch failed: ${data.message || data.error || "Unknown error"}`
        );
        toast.error("Generic webhook dispatch failed");
      }
    } catch (err: unknown) {
      const msg = getErrorMessage(err);
      setGenericStatus(`❌ Network error: ${msg}`);
      toast.error(msg);
    } finally {
      setGenericTesting(false);
    }
  };

  // Webhook Conduit & Alert Dispatch Simulator
  const [simScenario, setSimScenario] = useState<"critical" | "warning" | "info">("critical");
  const [simTarget, setSimTarget] = useState<"discord" | "telegram" | "generic">("generic");
  const [simServiceName, setSimServiceName] = useState("Crystal Auth Gateway");
  const [simCustomTitle, setSimCustomTitle] = useState("");
  const [simCustomMessage, setSimCustomMessage] = useState("");
  const [simIsRunning, setSimIsRunning] = useState(false);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);

  const handleRunSimulation = async () => {
    setSimIsRunning(true);
    setSimResult(null);
    try {
      const body: SimulationRequest = {
        type: simTarget,
        severity: simScenario,
        serviceName: simServiceName.trim() || "Crystal Sentinel",
        title: simCustomTitle.trim() || undefined,
        message: simCustomMessage.trim() || undefined,
      };

      if (simTarget === "discord") {
        if (!discordWebhookUrl.trim()) {
          toast.error("Please configure a Discord Webhook URL first");
          setSimIsRunning(false);
          return;
        }
        body.webhookUrl = discordWebhookUrl.trim();
      } else if (simTarget === "telegram") {
        if (!telegramToken.trim() || !telegramChatId.trim()) {
          toast.error("Please configure Telegram Bot Token and Chat ID first");
          setSimIsRunning(false);
          return;
        }
        body.token = telegramToken.trim();
        body.chatId = telegramChatId.trim();
      } else {
        if (!genericWebhookUrl.trim()) {
          toast.error("Please configure a Generic Webhook URL first");
          setSimIsRunning(false);
          return;
        }
        body.webhookUrl = genericWebhookUrl.trim();
      }

      const res = await fetch("/api/v1/channels/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      setSimResult(data);
      if (data.success) {
        toast.success(
          `Simulation delivered via ${simTarget.toUpperCase()} in ${data.latencyMs || 0}ms`
        );
      } else {
        toast.error(`Simulation failed: ${data.message || data.error}`);
      }
    } catch (err: unknown) {
      const msg = getErrorMessage(err);
      setSimResult({ success: false, message: msg });
      toast.error(msg);
    } finally {
      setSimIsRunning(false);
    }
  };

  // Subscribers Management
  const [subscribers, setSubscribers] = useState<SubscriberRecord[]>([]);
  const [subscriberStats, setSubscriberStats] = useState({
    total: 0,
    emailCount: 0,
    webhookCount: 0,
  });
  const [isLoadingSubscribers, setIsLoadingSubscribers] = useState(false);

  const fetchSubscribers = async () => {
    setIsLoadingSubscribers(true);
    try {
      const token = getAuthToken();
      const res = await fetch("/api/v1/subscribers", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        setSubscribers(data.subscribers || []);
        setSubscriberStats({
          total: data.total || 0,
          emailCount: data.emailCount || 0,
          webhookCount: data.webhookCount || 0,
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingSubscribers(false);
    }
  };

  const handleDeleteSubscriber = async (id: string) => {
    if (
      !confirm(
        "Revoke this subscription? The destination will no longer receive outage alerts."
      )
    ) {
      return;
    }
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/v1/subscribers/${id}`, {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        toast.success("Subscriber successfully removed");
        fetchSubscribers();
      } else {
        toast.error("Failed to delete subscriber");
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err));
    }
  };

  // Scheduled Maintenance Engine
  const [maintenanceWindows, setMaintenanceWindows] = useState<MaintenanceRecord[]>([]);
  const [isMaintModalOpen, setIsMaintModalOpen] = useState(false);
  const [maintForm, setMaintForm] = useState({
    title: "",
    description: "",
    startTime: "",
    endTime: "",
    affectedServices: [] as string[],
    status: "scheduled",
  });

  const fetchMaintenance = async () => {
    try {
      const res = await fetch("/api/v1/maintenance?includePast=true");
      if (res.ok) {
        const data = await res.json();
        const combined = [
          ...(data.active || []),
          ...(data.upcoming || []),
          ...(data.past || []),
        ];
        setMaintenanceWindows(combined);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!maintForm.title.trim()) {
      toast.error("Please enter a maintenance window title");
      return;
    }
    const startMs = new Date(maintForm.startTime).getTime();
    const endMs = new Date(maintForm.endTime).getTime();
    if (!startMs || !endMs || endMs <= startMs) {
      toast.error("End time must be after start time");
      return;
    }

    try {
      const token = getAuthToken();
      const res = await fetch("/api/v1/maintenance", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title: maintForm.title.trim(),
          description: maintForm.description.trim(),
          startTime: startMs,
          endTime: endMs,
          affectedServices: maintForm.affectedServices,
          status: maintForm.status,
        }),
      });

      if (res.ok) {
        toast.success("Maintenance window scheduled successfully");
        setIsMaintModalOpen(false);
        setMaintForm({
          title: "",
          description: "",
          startTime: "",
          endTime: "",
          affectedServices: [],
          status: "scheduled",
        });
        fetchMaintenance();
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to schedule maintenance window");
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleUpdateMaintenanceStatus = async (id: string, status: string) => {
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/v1/maintenance/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        toast.success(`Maintenance window updated to ${status}`);
        fetchMaintenance();
      } else {
        toast.error("Failed to update maintenance status");
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDeleteMaintenance = async (id: string) => {
    if (!confirm("Permanently delete this scheduled maintenance window?")) return;
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/v1/maintenance/${id}`, {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        toast.success("Maintenance window deleted");
        fetchMaintenance();
      } else {
        toast.error("Failed to delete maintenance window");
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err));
    }
  };

  useEffect(() => {
    if (activeTab === "subscribers") fetchSubscribers();
    if (activeTab === "maintenance") fetchMaintenance();
  }, [activeTab]);

  const settingsGroups: {
    heading: string;
    items: { id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }[];
  }[] = [
    {
      heading: "General",
      items: [
        { id: "status", label: "Status Page", icon: Sliders },
        { id: "groups", label: "Project Groups", icon: Layers },
      ],
    },
    {
      heading: "Alerting",
      items: [
        { id: "alerts", label: "Dispatch Channels", icon: Send },
        { id: "subscribers", label: "Subscribers", icon: Mail },
        { id: "maintenance", label: "Maintenance", icon: Wrench },
      ],
    },
    {
      heading: "System",
      items: [
        { id: "badges", label: "Badges & RSS", icon: Rss },
        { id: "advanced", label: "Engine Defaults", icon: Cpu },
        { id: "security", label: "Security & 2FA", icon: Lock },
      ],
    },
  ];

  const allTabItems = settingsGroups.flatMap((g) => g.items);

  return (
    <>
      <SEO
        title="Settings // Crystal Heimdall"
        description="Configure public status customization, poller defaults, TLS/SSL matrices, notification relays, and telemetry lifecycle."
        canonicalPath="/dashboard/settings"
        noIndex={true}
      />
      <AdminShell
        title="Settings"
        subtitle="Appearance, alerting channels, engine defaults, and security"
        actions={
          <button
            type="button"
            onClick={handleOperatorSignOut}
            className="h-9 px-3.5 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-600/35 dark:border-rose-400/40 text-rose-800 dark:text-rose-200 font-semibold text-xs inline-flex items-center gap-1.5 transition"
            title="Terminate authenticated operator session and return to public status page"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        }
      >
        {/* Mobile Horizontal Tabs */}
        <nav className="lg:hidden overflow-x-auto pb-1">
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[var(--glass-input-bg)] border border-[var(--glass-border)] backdrop-blur-xl min-w-max">
            {allTabItems.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition whitespace-nowrap ${
                  activeTab === tab.id
                    ? "glass-pill-active text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </nav>

        {/* Desktop Grouped Vertical Sidebar + Content Panel */}
        <div className="flex flex-col lg:flex-row gap-5 items-start">
          <aside className="hidden lg:block w-56 shrink-0 sticky top-20">
            <div className="glass-card rounded-2xl p-3 space-y-4">
              {settingsGroups.map((group) => (
                <div key={group.heading} className="space-y-1">
                  <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {group.heading}
                  </div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveTab(item.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-left transition ${
                          isActive
                            ? "glass-pill-active rounded-xl text-[var(--text-primary)]"
                            : "text-[var(--text-secondary)] border border-transparent hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)]"
                        }`}
                      >
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive ? "text-[var(--accent-cyan)]" : "text-[var(--text-muted)]"
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </aside>

          <div className="flex-1 min-w-0 w-full space-y-5">

        {/* TAB 1: STATUS PAGE & APPEARANCE */}
        {activeTab === "status" && (
          <div className="space-y-6">
            {/* Appearance Mode Selector (Strictly 2 Options) */}
            <section className="glass-panel p-6 sm:p-8 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[var(--glass-border)]">
                <div>
                  <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
                    Interface Appearance
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                    Choose between Dark Liquid Glass and Light Frost Glass.
                  </p>
                </div>
                <span className="glass-pill px-3 py-1 text-xs font-medium text-[var(--text-secondary)] border border-[var(--glass-border)] self-start sm:self-auto">
                  Active: {appearance === "dark" ? "Dark Liquid Glass" : "Light Frost Glass"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => handleAppearanceChange("dark")}
                  className={`p-5 rounded-2xl border text-left transition flex items-start gap-4 ${
                    appearance === "dark"
                      ? "bg-slate-900/85 dark:bg-white/10 border-cyan-500/65 dark:border-cyan-400/65 ring-2 ring-cyan-400/25 shadow-lg"
                      : "bg-[var(--glass-input-bg)] border-[var(--glass-border)] hover:border-[var(--glass-border-strong)] hover:bg-[var(--glass-surface-hover)]"
                  }`}
                >
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-950 border border-white/15 flex items-center justify-center text-cyan-300 shrink-0 shadow-inner">
                    <Moon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          appearance === "dark" ? "text-white" : "text-[var(--text-primary)]"
                        }`}
                      >
                        Dark Liquid Glass
                      </span>
                      {appearance === "dark" && (
                        <span className="badge-sky px-2 py-0.5 rounded-full text-[10px] font-semibold">
                          Active
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs leading-relaxed ${
                        appearance === "dark"
                          ? "text-slate-300"
                          : "text-[var(--text-secondary)]"
                      }`}
                    >
                      True OLED black translucency with pulsating charcoal and silver plasma waves.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleAppearanceChange("light")}
                  className={`p-5 rounded-2xl border text-left transition flex items-start gap-4 ${
                    appearance === "light"
                      ? "bg-white/90 border-sky-600/60 dark:border-sky-400/60 ring-2 ring-sky-500/20 shadow-lg"
                      : "bg-[var(--glass-input-bg)] border-[var(--glass-border)] hover:border-[var(--glass-border-strong)] hover:bg-[var(--glass-surface-hover)]"
                  }`}
                >
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-white to-sky-100 border border-slate-300/80 dark:border-slate-200 flex items-center justify-center text-amber-600 shrink-0 shadow-inner">
                    <Sun className="w-5 h-5" />
                  </div>
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          appearance === "light" ? "text-slate-900" : "text-[var(--text-primary)]"
                        }`}
                      >
                        Light Frost Glass
                      </span>
                      {appearance === "light" && (
                        <span className="badge-emerald px-2 py-0.5 rounded-full text-[10px] font-semibold">
                          Active
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs leading-relaxed ${
                        appearance === "light"
                          ? "text-slate-600"
                          : "text-[var(--text-secondary)]"
                      }`}
                    >
                      Airy pearl-white frosted surfaces with crisp high-contrast typography and soft sky tints.
                    </p>
                  </div>
                </button>
              </div>
            </section>

            {/* Status Page Customizer */}
            <section className="glass-panel p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--glass-border)]">
                <div>
                  <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
                    Status Page Customizer
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                    Configure the title, description, maintenance announcement banner, SLA display, and footer.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSaveStatusSettings}
                  disabled={isSavingStatus}
                  className="btn-primary px-5 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-2 self-start sm:self-auto"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSavingStatus ? "Saving…" : "Save Settings"}</span>
                </button>
              </div>

              {/* Form Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Status Page Title
                  </label>
                  <input
                    type="text"
                    value={statusSettings.page_title}
                    onChange={(e) =>
                      setStatusSettings({ ...statusSettings, page_title: e.target.value })
                    }
                    placeholder="Uptime Tracker For Crystal Studio Labs"
                    className="glass-input w-full p-3 text-sm"
                  />
                  <span className="text-[11px] text-[var(--text-muted)] block">
                    Displayed in browser title bar and main status header
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Status Page Subtitle
                  </label>
                  <input
                    type="text"
                    value={statusSettings.page_description}
                    onChange={(e) =>
                      setStatusSettings({
                        ...statusSettings,
                        page_description: e.target.value,
                      })
                    }
                    placeholder="Continuous Multi-Point Health Monitoring & Incident Status"
                    className="glass-input w-full p-3 text-sm"
                  />
                  <span className="text-[11px] text-[var(--text-muted)] block">
                    Subtitle displayed under the hero banner
                  </span>
                </div>
              </div>

              {/* Brand Accent Color Palette */}
              <div className="glass-card p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      Brand Accent Palette
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Select your organization&apos;s signature accent highlight color.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[var(--text-muted)] uppercase">
                    Current: {statusSettings.accent_color || "emerald"}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
                  {[
                    {
                      id: "emerald",
                      label: "Emerald",
                      swatch: "bg-emerald-500",
                      active: "border-emerald-600/50 dark:border-emerald-400/50 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200",
                    },
                    {
                      id: "cyan",
                      label: "Electric Cyan",
                      swatch: "bg-cyan-500",
                      active: "border-cyan-600/50 dark:border-cyan-400/50 bg-cyan-500/15 text-cyan-800 dark:text-cyan-200",
                    },
                    {
                      id: "amber",
                      label: "Amber",
                      swatch: "bg-amber-500",
                      active: "border-amber-600/50 dark:border-amber-400/50 bg-amber-500/15 text-amber-800 dark:text-amber-200",
                    },
                    {
                      id: "violet",
                      label: "Violet",
                      swatch: "bg-purple-500",
                      active: "border-purple-600/50 dark:border-purple-400/50 bg-purple-500/15 text-purple-800 dark:text-purple-200",
                    },
                    {
                      id: "rose",
                      label: "Rose",
                      swatch: "bg-rose-500",
                      active: "border-rose-600/50 dark:border-rose-400/50 bg-rose-500/15 text-rose-800 dark:text-rose-200",
                    },
                  ].map((color) => (
                    <button
                      key={color.id}
                      type="button"
                      onClick={() =>
                        setStatusSettings({ ...statusSettings, accent_color: color.id })
                      }
                      className={`p-2.5 rounded-full border text-xs font-semibold flex items-center justify-center gap-2 transition ${
                        (statusSettings.accent_color || "emerald") === color.id
                          ? color.active
                          : "border-[var(--glass-border)] bg-[var(--glass-input-bg)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${color.swatch} shrink-0`} />
                      <span className="truncate">{color.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Announcement Banner */}
              <div className="glass-card p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      Live Announcement Banner
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Display scheduled maintenance, emergency broadcast, or operational notice.
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[var(--glass-input-bg)] border border-[var(--glass-border)] self-start sm:self-auto">
                    {(
                      [
                        { id: "none", label: "Off" },
                        { id: "info", label: "Info" },
                        { id: "warning", label: "Warning" },
                        { id: "critical", label: "Outage" },
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() =>
                          setStatusSettings({ ...statusSettings, announcement_type: mode.id })
                        }
                        className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                          statusSettings.announcement_type === mode.id
                            ? mode.id === "critical"
                              ? "bg-rose-600 text-white"
                              : mode.id === "warning"
                              ? "bg-amber-400 text-slate-950"
                              : mode.id === "info"
                              ? "bg-cyan-400 text-slate-950"
                              : "glass-pill-active text-[var(--text-primary)]"
                            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={statusSettings.announcement_banner}
                  onChange={(e) =>
                    setStatusSettings({
                      ...statusSettings,
                      announcement_banner: e.target.value,
                    })
                  }
                  placeholder="e.g. All core systems nominal. Scheduled database index maintenance completed with zero downtime."
                  className="glass-input w-full p-3 text-sm resize-none"
                />

                {statusSettings.announcement_type !== "none" &&
                  statusSettings.announcement_banner && (
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[11px] font-medium text-[var(--text-muted)] block">
                        Live Banner Preview
                      </span>
                      <div
                        className={`p-3.5 rounded-2xl border flex items-start gap-3 ${
                          statusSettings.announcement_type === "critical"
                            ? "glass-notice-critical text-rose-900 dark:text-rose-100"
                            : statusSettings.announcement_type === "warning"
                            ? "glass-notice-warning text-amber-900 dark:text-amber-100"
                            : "glass-notice-info text-cyan-900 dark:text-cyan-100"
                        }`}
                      >
                        {statusSettings.announcement_type === "critical" ? (
                          <Flame className="w-4 h-4 shrink-0 mt-0.5" />
                        ) : statusSettings.announcement_type === "warning" ? (
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                        )}
                        <div className="text-xs sm:text-sm">
                          <span className="font-semibold capitalize mr-2">
                            {statusSettings.announcement_type} notice:
                          </span>
                          <span>{statusSettings.announcement_banner}</span>
                        </div>
                      </div>
                    </div>
                  )}
              </div>

              {/* Display Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() =>
                    setStatusSettings({
                      ...statusSettings,
                      show_sla: !statusSettings.show_sla,
                    })
                  }
                  className={`p-4 rounded-2xl border flex items-center justify-between text-left transition cursor-pointer ${
                    statusSettings.show_sla
                      ? "bg-emerald-500/10 border-emerald-500/40"
                      : "bg-[var(--glass-input-bg)] border-[var(--glass-border)] hover:bg-[var(--glass-surface-hover)]"
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <span className="text-sm font-semibold text-[var(--text-primary)] block">
                      Display 30-Day Fleet SLA
                    </span>
                    <span className="text-xs text-[var(--text-secondary)] block">
                      Show calculated uptime percentage on public page
                    </span>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 ml-3 ${
                      statusSettings.show_sla
                        ? "badge-emerald"
                        : "glass-pill text-[var(--text-muted)] border border-[var(--glass-border)]"
                    }`}
                  >
                    {statusSettings.show_sla ? "Enabled" : "Disabled"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setStatusSettings({
                      ...statusSettings,
                      show_incidents: !statusSettings.show_incidents,
                    })
                  }
                  className={`p-4 rounded-2xl border flex items-center justify-between text-left transition cursor-pointer ${
                    statusSettings.show_incidents
                      ? "bg-emerald-500/10 border-emerald-500/40"
                      : "bg-[var(--glass-input-bg)] border-[var(--glass-border)] hover:bg-[var(--glass-surface-hover)]"
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <span className="text-sm font-semibold text-[var(--text-primary)] block">
                      Display Incident History
                    </span>
                    <span className="text-xs text-[var(--text-secondary)] block">
                      Show recent incidents and outage ledger
                    </span>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 ml-3 ${
                      statusSettings.show_incidents
                        ? "badge-emerald"
                        : "glass-pill text-[var(--text-muted)] border border-[var(--glass-border)]"
                    }`}
                  >
                    {statusSettings.show_incidents ? "Enabled" : "Disabled"}
                  </span>
                </button>
              </div>

              {/* Footer & Support URL */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Custom Footer Text
                  </label>
                  <input
                    type="text"
                    value={statusSettings.footer_text}
                    onChange={(e) =>
                      setStatusSettings({ ...statusSettings, footer_text: e.target.value })
                    }
                    placeholder="Crystal Studio Labs • Autonomous Reliability Sentinel"
                    className="glass-input w-full p-3 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Organization Support URL
                  </label>
                  <input
                    type="text"
                    value={statusSettings.support_url}
                    onChange={(e) =>
                      setStatusSettings({ ...statusSettings, support_url: e.target.value })
                    }
                    placeholder="https://github.com/Crystal-Studio-Labs"
                    className="glass-input w-full p-3 text-sm font-mono"
                  />
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: GROUPS & ENVIRONMENTS */}
        {activeTab === "groups" && (
          <section className="glass-panel p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--glass-border)]">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                  <Layers className="w-4 h-4" />
                  <span>Project &amp; Environment Namespaces</span>
                </div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  Project &amp; Environment Groups
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                  Configure custom environments, project clusters, and microservice tiers. Changes cascade dynamically to dashboard filters and SVG badges.
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={fetchGroups}
                  disabled={isLoadingGroups}
                  className="btn-secondary p-2.5"
                  title="Refresh groups"
                  aria-label="Refresh groups"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${isLoadingGroups ? "animate-spin text-cyan-700 dark:text-cyan-400" : ""}`}
                  />
                </button>

                <button
                  type="button"
                  onClick={handleOpenCreateGroup}
                  className="btn-primary px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create New Group</span>
                </button>
              </div>
            </div>

            {isLoadingGroups ? (
              <div className="p-12 text-center text-sm text-[var(--text-secondary)]">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto text-cyan-700 dark:text-cyan-400 mb-2" />
                Loading project groups…
              </div>
            ) : groups.length === 0 ? (
              <div className="p-10 rounded-2xl border border-dashed border-[var(--glass-border)] text-center space-y-3">
                <FolderPlus className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
                <p className="text-sm text-[var(--text-secondary)]">No project groups created yet.</p>
                <button
                  type="button"
                  onClick={handleOpenCreateGroup}
                  className="btn-primary px-4 py-2 text-xs font-semibold"
                >
                  Create First Group
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {groups.map((g) => {
                  const envClass =
                    g.environment === "production"
                      ? "badge-emerald"
                      : g.environment === "staging"
                      ? "badge-purple"
                      : g.environment === "development"
                      ? "badge-purple"
                      : "badge-sky";

                  return (
                    <div
                      key={g.id}
                      className="glass-card overflow-hidden flex flex-col justify-between"
                    >
                      <div
                        className="h-1.5 w-full"
                        style={{ backgroundColor: g.color || "#06b6d4" }}
                      />

                      <div className="p-5 space-y-3.5 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: g.color || "#06b6d4" }}
                              />
                              <h3 className="font-semibold text-[var(--text-primary)] text-sm truncate">
                                {g.name}
                              </h3>
                            </div>
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold capitalize ${envClass}`}
                            >
                              {g.environment}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenEditGroup(g)}
                              className="p-1.5 rounded-full bg-[var(--glass-input-bg)] border border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
                              title="Edit group"
                              aria-label="Edit group"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteGroup(g)}
                              disabled={
                                g.name.toLowerCase() === "production" && groups.length <= 1
                              }
                              className={`p-1.5 rounded-full bg-[var(--glass-input-bg)] border border-[var(--glass-border)] transition ${
                                g.name.toLowerCase() === "production" && groups.length <= 1
                                  ? "text-[var(--text-muted)] opacity-50 cursor-not-allowed"
                                  : "text-rose-700 dark:text-rose-400 hover:bg-rose-500/15 hover:border-rose-600/35 dark:hover:border-rose-400/35"
                              }`}
                              title="Delete group"
                              aria-label="Delete group"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2 min-h-[2rem]">
                          {g.description || "Active sentinel environment namespace."}
                        </p>

                        <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-[var(--glass-border)]">
                          <div className="p-2.5 rounded-xl bg-[var(--glass-input-bg)] border border-[var(--glass-border)]">
                            <span className="text-[10px] text-[var(--text-muted)] block">
                              Targets
                            </span>
                            <span className="font-mono tabular-nums font-semibold text-xs text-[var(--text-primary)]">
                              {g.service_count} {g.service_count === 1 ? "service" : "services"}
                            </span>
                          </div>

                          <div className="p-2.5 rounded-xl bg-[var(--glass-input-bg)] border border-[var(--glass-border)]">
                            <span className="text-[10px] text-[var(--text-muted)] block">
                              30d Uptime
                            </span>
                            <span
                              className={`font-mono tabular-nums font-semibold text-xs ${
                                g.avg_uptime >= 99.0
                                  ? "text-emerald-700 dark:text-emerald-300"
                                  : g.avg_uptime >= 95.0
                                  ? "text-amber-700 dark:text-amber-300"
                                  : "text-rose-700 dark:text-rose-300"
                              }`}
                            >
                              {g.avg_uptime}%
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">
                          <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                            {g.healthy_count} OK
                          </span>
                          {g.warning_count > 0 && (
                            <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                              <span className="w-1.5 h-1.5 bg-amber-500 rounded-full" />
                              {g.warning_count} Warn
                            </span>
                          )}
                          {g.critical_count > 0 && (
                            <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
                              <span className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-pulse" />
                              {g.critical_count} Down
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="px-5 py-3 border-t border-[var(--glass-border)] bg-[var(--glass-input-bg)]/50">
                        <button
                          type="button"
                          onClick={() => {
                            setBadgeScope("group");
                            setSelectedBadgeGroup(g.name);
                            setActiveTab("badges");
                          }}
                          className="btn-secondary w-full py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                        >
                          <Shield className="w-3.5 h-3.5 text-cyan-700 dark:text-cyan-400" />
                          <span>Get Project Badge</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: DYNAMIC SVG BADGES HUB */}
        {activeTab === "badges" && (
          <section className="glass-panel p-6 sm:p-8 space-y-6">
            <div className="pb-4 border-b border-[var(--glass-border)] space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <Shield className="w-4 h-4" />
                <span>Embeddable SVG Status Shields &amp; Markdown Generator</span>
              </div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                Dynamic SVG Badges Hub
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                Generate real-time SVG status &amp; uptime badges for projects, services, or the entire fleet. Badges hyperlink to{" "}
                <span className="font-mono text-emerald-700 dark:text-emerald-300">
                  https://crystal-heimdall.vercel.app/
                </span>
                .
              </p>
            </div>

            {/* Badge Customizer Controls */}
            <div className="glass-card p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Scope */}
              <div className="space-y-2.5">
                <label className="text-xs font-semibold text-[var(--text-primary)] block">
                  1. Select Badge Scope
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "fleet", label: "Fleet-Wide" },
                      { id: "group", label: "Project Group" },
                      { id: "service", label: "Service" },
                    ] as const
                  ).map((scope) => (
                    <button
                      type="button"
                      key={scope.id}
                      onClick={() => handleScopeChange(scope.id)}
                      className={`py-2 px-2 rounded-full text-xs font-semibold border transition text-center ${
                        badgeScope === scope.id
                          ? "bg-cyan-500/15 border-cyan-600/45 dark:border-cyan-400/45 text-cyan-800 dark:text-cyan-200"
                          : "bg-[var(--glass-input-bg)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {scope.label}
                    </button>
                  ))}
                </div>

                {badgeScope === "group" && (
                  <div className="pt-1 space-y-1">
                    <label className="text-xs text-[var(--text-secondary)] block">
                      Select Project Group
                    </label>
                    <select
                      value={selectedBadgeGroup || groups[0]?.name || "Production"}
                      onChange={(e) => handleSelectBadgeGroup(e.target.value)}
                      className="glass-input w-full p-2.5 text-xs"
                    >
                      {groups.length === 0 ? (
                        <option value="Production">Production (Default)</option>
                      ) : (
                        groups.map((g) => (
                          <option key={g.id} value={g.name}>
                            {g.name} ({g.environment} • {g.service_count} services)
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                )}

                {badgeScope === "service" && (
                  <div className="pt-1 space-y-1">
                    <label className="text-xs text-[var(--text-secondary)] block">
                      Select Monitored Service
                    </label>
                    <select
                      value={selectedBadgeService || allServices[0]?.id || ""}
                      onChange={(e) => handleSelectBadgeService(e.target.value)}
                      className="glass-input w-full p-2.5 text-xs"
                    >
                      {allServices.length === 0 ? (
                        <option value="">No services registered</option>
                      ) : (
                        allServices.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} [{s.group_name || "Production"}]
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                )}
              </div>

              {/* Metric & Label */}
              <div className="space-y-2.5">
                <label className="text-xs font-semibold text-[var(--text-primary)] block">
                  2. Metric &amp; Custom Label
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "status", label: "Status" },
                      { id: "uptime", label: "Uptime %" },
                      { id: "latency", label: "Latency ms" },
                    ] as const
                  ).map((m) => (
                    <button
                      type="button"
                      key={m.id}
                      onClick={() => setBadgeMetric(m.id)}
                      className={`py-2 px-2 rounded-full text-xs font-semibold border transition text-center ${
                        badgeMetric === m.id
                          ? "bg-emerald-500/15 border-emerald-600/45 dark:border-emerald-400/45 text-emerald-800 dark:text-emerald-200"
                          : "bg-[var(--glass-input-bg)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div className="pt-1 space-y-1">
                  <label className="text-xs text-[var(--text-secondary)] block">
                    Custom Label Override (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder={
                      badgeScope === "fleet"
                        ? "Fleet Status"
                        : badgeScope === "group"
                        ? selectedBadgeGroup || "Project Status"
                        : "Service Status"
                    }
                    value={badgeCustomLabel}
                    onChange={(e) => setBadgeCustomLabel(e.target.value)}
                    className="glass-input w-full p-2.5 text-xs"
                  />
                </div>
              </div>

              {/* Style & Pulse */}
              <div className="space-y-2.5">
                <label className="text-xs font-semibold text-[var(--text-primary)] block">
                  3. Badge Style &amp; Live Pulse
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "flat-square", label: "Square" },
                      { id: "pill", label: "Pill" },
                      { id: "flat", label: "Flat" },
                    ] as const
                  ).map((s) => (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => setBadgeStyle(s.id)}
                      className={`py-2 px-2 rounded-full text-xs font-semibold border transition text-center ${
                        badgeStyle === s.id
                          ? "bg-purple-500/15 border-purple-600/45 dark:border-purple-400/45 text-purple-800 dark:text-purple-200"
                          : "bg-[var(--glass-input-bg)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--glass-input-bg)] border border-[var(--glass-border)]">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Radar Beacon Pulse Animation
                  </span>
                  <button
                    type="button"
                    onClick={() => setBadgePulse(!badgePulse)}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition ${
                      badgePulse
                        ? "badge-emerald"
                        : "glass-pill text-[var(--text-muted)] border-[var(--glass-border)]"
                    }`}
                  >
                    {badgePulse ? "Pulsing" : "Off"}
                  </button>
                </div>
              </div>

              {/* Color Override */}
              <div className="space-y-2.5">
                <label className="text-xs font-semibold text-[var(--text-primary)] block">
                  4. Color Theme Override
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { id: "", label: "Auto", color: "#10b981" },
                    { id: "emerald", label: "Emerald", color: "#10b981" },
                    { id: "cyan", label: "Cyan", color: "#06b6d4" },
                    { id: "violet", label: "Violet", color: "#8b5cf6" },
                    { id: "amber", label: "Amber", color: "#f59e0b" },
                    { id: "rose", label: "Rose", color: "#ef4444" },
                  ].map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() => setBadgeColor(c.id)}
                      className={`py-2 px-2.5 rounded-full text-xs font-semibold border transition flex items-center justify-center gap-1.5 ${
                        badgeColor === c.id
                          ? "border-cyan-500/50 bg-[var(--glass-surface-elevated)] text-[var(--text-primary)] shadow-sm"
                          : "bg-[var(--glass-input-bg)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span
                        className="inline-block w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: c.color }}
                      />
                      <span>{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Redirect Destination */}
              <div className="md:col-span-2 space-y-1.5 pt-4 border-t border-[var(--glass-border)]">
                <label className="text-xs font-semibold text-[var(--text-primary)] block">
                  5. On-Click Redirect Destination
                </label>
                <input
                  type="url"
                  value={badgeRedirectUrl}
                  onChange={(e) => setBadgeRedirectUrl(e.target.value)}
                  placeholder="https://crystal-heimdall.vercel.app/"
                  className="glass-input w-full p-2.5 text-xs font-mono text-emerald-700 dark:text-emerald-300"
                />
                <p className="text-[11px] text-[var(--text-muted)]">
                  Clicking the SVG badge in any browser or Markdown viewer navigates directly to this URL.
                </p>
              </div>
            </div>

            {/* Live Badge Preview & Code Snippets */}
            {(() => {
              const origin =
                typeof window !== "undefined"
                  ? window.location.origin
                  : "https://crystal-heimdall.vercel.app";
              const canonicalOrigin =
                typeof window !== "undefined" &&
                window.location.hostname !== "localhost" &&
                window.location.hostname !== "127.0.0.1"
                  ? window.location.origin
                  : "https://crystal-heimdall.vercel.app";

              const effectiveServiceId =
                selectedBadgeService || (allServices.length > 0 ? allServices[0].id : "");
              const effectiveGroupName =
                selectedBadgeGroup || (groups.length > 0 ? groups[0].name : "Production");

              let path = "/api/v1/badges/fleet/status.svg";
              if (badgeScope === "group") {
                path = `/api/v1/badges/project/${encodeURIComponent(effectiveGroupName)}/status.svg`;
              } else if (badgeScope === "service") {
                path = effectiveServiceId
                  ? `/api/v1/badges/service/${encodeURIComponent(effectiveServiceId)}/status.svg`
                  : "/api/v1/badges/fleet/status.svg";
              }

              const matchedService = allServices.find((s) => s.id === effectiveServiceId);
              const displayLabel =
                badgeCustomLabel.trim() ||
                (badgeScope === "fleet"
                  ? "Fleet Status"
                  : badgeScope === "group"
                  ? effectiveGroupName
                  : matchedService
                  ? matchedService.name
                  : "Service Status");

              const params = new URLSearchParams();
              if (badgeMetric !== "status") params.set("metric", badgeMetric);
              if (badgeCustomLabel.trim()) params.set("label", badgeCustomLabel.trim());
              if (badgeStyle && badgeStyle !== "flat-square") params.set("style", badgeStyle);
              if (badgePulse) params.set("pulse", "true");
              if (badgeColor) params.set("color", badgeColor);

              const defaultRedirect =
                badgeScope === "service" && effectiveServiceId
                  ? `https://crystal-heimdall.vercel.app/service/${effectiveServiceId}`
                  : "https://crystal-heimdall.vercel.app/";
              const cleanRedirect = badgeRedirectUrl.trim() || defaultRedirect;

              if (cleanRedirect !== "https://crystal-heimdall.vercel.app/") {
                params.set("link", cleanRedirect);
              }

              const qs = params.toString();
              const badgeSvgUrl = `${origin}${path}${qs ? `?${qs}` : ""}`;
              const snippetBadgeSvgUrl = `${canonicalOrigin}${path}${qs ? `?${qs}` : ""}`;

              const markdownSnippet = `[![${displayLabel}](${snippetBadgeSvgUrl})](${cleanRedirect})`;
              const htmlSnippet = `<a href="${cleanRedirect}" target="_blank" rel="noopener noreferrer">\n  <img src="${snippetBadgeSvgUrl}" alt="${displayLabel}" />\n</a>`;

              return (
                <div className="space-y-5">
                  {/* Live Badge Preview */}
                  <div className="glass-card p-6 border-emerald-500/35 bg-emerald-500/5 flex flex-col items-center justify-center gap-3">
                    <span className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider">
                      Live Interactive Shield Preview
                    </span>

                    <div className="px-6 py-4 rounded-2xl bg-slate-950/90 dark:bg-black/55 border border-white/10 flex items-center justify-center min-h-[52px]">
                      <a
                        href={cleanRedirect}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block hover:opacity-90 transition-transform active:scale-95"
                        title={`Click badge to test redirect to ${cleanRedirect}`}
                      >
                        <img
                          key={badgeSvgUrl}
                          src={badgeSvgUrl}
                          alt={displayLabel}
                          className="h-6 w-auto block max-w-full"
                          onError={(e) => {
                            const target = e.currentTarget as HTMLImageElement;
                            const fallbackUrl = `https://crystal-heimdall.vercel.app${path}${
                              qs ? `?${qs}` : ""
                            }`;
                            if (target.src !== fallbackUrl) {
                              target.src = fallbackUrl;
                            }
                          }}
                        />
                      </a>
                    </div>

                    <div className="inline-flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate max-w-full">
                        Click the badge above to test redirect to {cleanRedirect}
                      </span>
                    </div>
                  </div>

                  {/* Snippets */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="glass-card p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                          <Code2 className="w-3.5 h-3.5 text-cyan-700 dark:text-cyan-400" />
                          GitHub README Markdown
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy("md-badge", markdownSnippet)}
                          className="btn-secondary px-3 py-1 text-[11px] font-semibold"
                        >
                          {copiedKey === "md-badge" ? "Copied" : "Copy MD"}
                        </button>
                      </div>
                      <pre className="p-3.5 rounded-xl bg-slate-950/90 dark:bg-black/55 border border-slate-800/80 dark:border-white/10 text-[11px] text-slate-200 font-mono overflow-x-auto">
                        {markdownSnippet}
                      </pre>
                    </div>

                    <div className="glass-card p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                          HTML Link &amp; Image Embed
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy("html-badge", htmlSnippet)}
                          className="btn-secondary px-3 py-1 text-[11px] font-semibold"
                        >
                          {copiedKey === "html-badge" ? "Copied" : "Copy HTML"}
                        </button>
                      </div>
                      <pre className="p-3.5 rounded-xl bg-slate-950/90 dark:bg-black/55 border border-slate-800/80 dark:border-white/10 text-[11px] text-slate-200 font-mono overflow-x-auto">
                        {htmlSnippet}
                      </pre>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* RSS Feed */}
            <div className="glass-card p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--glass-border)]">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  <Rss className="w-4 h-4" />
                  <span>Public Incident RSS 2.0 Feed Syndication</span>
                </div>
                <a
                  href="/api/v1/rss"
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Open Feed XML</span>
                </a>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                External monitoring dashboards, Slack integrations, and reader clients can subscribe directly to this endpoint:
              </p>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={`${window.location.origin}/api/v1/rss`}
                  className="glass-input w-full p-2.5 text-xs font-mono text-amber-800 dark:text-amber-300"
                />
                <button
                  type="button"
                  onClick={() => handleCopy("rss-feed", `${window.location.origin}/api/v1/rss`)}
                  className="btn-secondary px-4 py-2.5 text-xs font-semibold shrink-0"
                >
                  {copiedKey === "rss-feed" ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: ADVANCED ENGINE & RETENTION */}
        {activeTab === "advanced" && (
          <section className="glass-panel p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--glass-border)]">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                  <Cpu className="w-4 h-4" />
                  <span>Core Engine Specification &amp; Probe Defaults</span>
                </div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  Engine &amp; Advanced Poller Settings
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                  Configure polling timeouts, retry backoffs, SSL certificate monitoring thresholds, and telemetry lifecycle.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveAdvancedSettings}
                disabled={isSavingAdvanced}
                className="btn-primary px-5 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-2 self-start sm:self-auto"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSavingAdvanced ? "Saving…" : "Save Engine Config"}</span>
              </button>
            </div>

            {/* Section 1 */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-700 dark:text-cyan-300 pb-2 border-b border-[var(--glass-border)]">
                <Clock className="w-4 h-4" />
                <span>1. Poller Heartbeat &amp; Backoff Intervals</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Default Interval (sec)
                  </label>
                  <input
                    type="number"
                    min="10"
                    max="86400"
                    value={advancedSettings.default_poll_interval}
                    onChange={(e) =>
                      setAdvancedSettings({
                        ...advancedSettings,
                        default_poll_interval: e.target.value,
                      })
                    }
                    className="glass-input w-full p-2.5 text-sm font-mono tabular-nums"
                  />
                  <span className="text-[11px] text-[var(--text-muted)] block">
                    Global probe frequency (Default: 60s)
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Timeout Threshold (sec)
                  </label>
                  <input
                    type="number"
                    min="2"
                    max="120"
                    value={advancedSettings.default_timeout}
                    onChange={(e) =>
                      setAdvancedSettings({
                        ...advancedSettings,
                        default_timeout: e.target.value,
                      })
                    }
                    className="glass-input w-full p-2.5 text-sm font-mono tabular-nums"
                  />
                  <span className="text-[11px] text-[var(--text-muted)] block">
                    Connection &amp; TLS handshake timeout
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Max Retry Attempts
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={advancedSettings.max_retries}
                    onChange={(e) =>
                      setAdvancedSettings({
                        ...advancedSettings,
                        max_retries: e.target.value,
                      })
                    }
                    className="glass-input w-full p-2.5 text-sm font-mono tabular-nums"
                  />
                  <span className="text-[11px] text-[var(--text-muted)] block">
                    Failures before opening incident
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Resend Cooldown (min)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="1440"
                    value={advancedSettings.resend_interval}
                    onChange={(e) =>
                      setAdvancedSettings({
                        ...advancedSettings,
                        resend_interval: e.target.value,
                      })
                    }
                    className="glass-input w-full p-2.5 text-sm font-mono tabular-nums"
                  />
                  <span className="text-[11px] text-[var(--text-muted)] block">
                    Repeat rate for continuing outages
                  </span>
                </div>
              </div>
            </div>

            {/* Section 2 */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300 pb-2 border-b border-[var(--glass-border)]">
                <Shield className="w-4 h-4" />
                <span>2. TLS / SSL Certificate Validation Matrix</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Certificate Expiry Alert Window (days)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={advancedSettings.ssl_warning_days}
                    onChange={(e) =>
                      setAdvancedSettings({
                        ...advancedSettings,
                        ssl_warning_days: e.target.value,
                      })
                    }
                    className="glass-input w-full p-2.5 text-sm font-mono tabular-nums"
                  />
                  <span className="text-[11px] text-[var(--text-muted)] block">
                    Warn proactively when cert expires within N days (Default: 30)
                  </span>
                </div>

                <label className="glass-card p-4 flex items-center justify-between cursor-pointer gap-3">
                  <div className="space-y-0.5">
                    <span className="text-sm font-semibold text-[var(--text-primary)] block">
                      Ignore Invalid / Self-Signed SSL
                    </span>
                    <span className="text-xs text-[var(--text-secondary)] block">
                      Permit self-signed certificates and hostname mismatches without failing probes
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={advancedSettings.ignore_ssl_errors}
                    onChange={(e) =>
                      setAdvancedSettings({
                        ...advancedSettings,
                        ignore_ssl_errors: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-amber-500 cursor-pointer shrink-0"
                  />
                </label>
              </div>
            </div>

            {/* Section 3 */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 pb-2 border-b border-[var(--glass-border)]">
                <Server className="w-4 h-4" />
                <span>3. HTTP Protocol Specifications &amp; Assertions</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Default HTTP Method
                  </label>
                  <select
                    value={advancedSettings.default_http_method}
                    onChange={(e) =>
                      setAdvancedSettings({
                        ...advancedSettings,
                        default_http_method: e.target.value,
                      })
                    }
                    className="glass-input w-full p-2.5 text-sm font-mono"
                  >
                    <option value="GET">GET</option>
                    <option value="POST">POST</option>
                    <option value="HEAD">HEAD</option>
                    <option value="PUT">PUT</option>
                    <option value="PATCH">PATCH</option>
                  </select>
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Custom User-Agent Header
                  </label>
                  <input
                    type="text"
                    value={advancedSettings.user_agent}
                    onChange={(e) =>
                      setAdvancedSettings({ ...advancedSettings, user_agent: e.target.value })
                    }
                    className="glass-input w-full p-2.5 text-sm font-mono"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Accepted HTTP Status Codes
                  </label>
                  <input
                    type="text"
                    value={advancedSettings.accepted_status_codes}
                    onChange={(e) =>
                      setAdvancedSettings({
                        ...advancedSettings,
                        accepted_status_codes: e.target.value,
                      })
                    }
                    placeholder="200-299, 301, 302"
                    className="glass-input w-full p-2.5 text-sm font-mono tabular-nums"
                  />
                  <span className="text-[11px] text-[var(--text-muted)] block">
                    Ranges and comma-separated codes treated as healthy
                  </span>
                </div>

                <label className="glass-card p-4 flex items-center justify-between cursor-pointer gap-3">
                  <div className="space-y-0.5">
                    <span className="text-sm font-semibold text-[var(--text-primary)] block">
                      Follow HTTP Redirects
                    </span>
                    <span className="text-xs text-[var(--text-secondary)] block">
                      Follow 301/302 redirects up to 5 hops
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={advancedSettings.follow_redirects}
                    onChange={(e) =>
                      setAdvancedSettings({
                        ...advancedSettings,
                        follow_redirects: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-emerald-500 cursor-pointer shrink-0"
                  />
                </label>
              </div>
            </div>

            {/* Section 4 */}
            <div className="space-y-4 pt-4 border-t border-[var(--glass-border)]">
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                <Database className="w-4 h-4" />
                <span>4. Data Retention Policy &amp; Maintenance Center</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Telemetry Retention (days)
                  </label>
                  <input
                    type="number"
                    min="7"
                    max="365"
                    value={advancedSettings.telemetry_retention_days}
                    onChange={(e) =>
                      setAdvancedSettings({
                        ...advancedSettings,
                        telemetry_retention_days: e.target.value,
                      })
                    }
                    className="glass-input w-full p-2.5 text-sm font-mono tabular-nums"
                  />
                  <span className="text-[11px] text-[var(--text-muted)] block">
                    Purge heartbeats older than N days
                  </span>
                </div>

                <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      handlePurgeAction("purge_resolved_incidents", "Purge Incidents")
                    }
                    disabled={isPurging}
                    className="glass-card p-4 hover:border-amber-500/45 flex flex-col items-center justify-center gap-2 text-center transition"
                  >
                    <Trash2 className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      Purge Resolved Incidents
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePurgeAction("prune_telemetry", "Prune Telemetry")}
                    disabled={isPurging}
                    className="glass-card p-4 hover:border-cyan-500/45 flex flex-col items-center justify-center gap-2 text-center transition"
                  >
                    <Layers className="w-4 h-4 text-cyan-700 dark:text-cyan-400" />
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      Prune Old Telemetry
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePurgeAction("vacuum", "Vacuum Database")}
                    disabled={isPurging}
                    className="glass-card p-4 hover:border-emerald-500/45 flex flex-col items-center justify-center gap-2 text-center transition"
                  >
                    <Database className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      Vacuum Database
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 5: NOTIFICATION DISPATCH */}
        {activeTab === "alerts" && (
          <div className="space-y-6">
            <section className="glass-panel p-6 space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                <Send className="w-4 h-4" />
                <span>Outbound Notification Conduits &amp; Alerts</span>
              </div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                Notification Dispatch Conduits
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                Configure direct webhooks and bot conduits to dispatch instant incident alerts when services degrade or go down.
              </p>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Discord */}
              <div className="glass-panel p-6 space-y-5 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-[#5865F2]/15 border border-[#5865F2]/35 flex items-center justify-center text-[#5865F2]">
                      <MessageSquare className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-[var(--text-primary)] text-sm">
                        Discord Relay
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Rich embeds with severity &amp; traces
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Discord Webhook URL
                    </label>
                    <div className="relative">
                      <input
                        type={showDiscord ? "text" : "password"}
                        placeholder="https://discord.com/api/webhooks/..."
                        value={discordWebhookUrl}
                        onChange={(e) => setDiscordWebhookUrl(e.target.value)}
                        className="glass-input w-full p-2.5 pr-10 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowDiscord(!showDiscord)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        aria-label="Toggle webhook visibility"
                      >
                        {showDiscord ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {discordStatus && (
                    <div className="p-3 rounded-xl bg-[var(--glass-input-bg)] border border-[var(--glass-border)] text-xs text-[var(--text-secondary)]">
                      {discordStatus}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleTestDiscord}
                  disabled={discordTesting}
                  className="btn-secondary w-full py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-2 border-[#5865F2]/40 text-indigo-700 dark:text-indigo-300"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{discordTesting ? "Dispatching…" : "Send Test Discord"}</span>
                </button>
              </div>

              {/* Telegram */}
              <div className="glass-panel p-6 space-y-5 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-[#229ED9]/15 border border-[#229ED9]/35 flex items-center justify-center text-[#229ED9]">
                      <Send className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-[var(--text-primary)] text-sm">
                        Telegram Bot
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Instant mobile push notifications
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[var(--text-secondary)] block">
                        Telegram Bot Token
                      </label>
                      <div className="relative">
                        <input
                          type={showTelegramToken ? "text" : "password"}
                          placeholder="123456789:ABCdefGhIJKlmNoPQRstuVWxyz"
                          value={telegramToken}
                          onChange={(e) => setTelegramToken(e.target.value)}
                          className="glass-input w-full p-2.5 pr-10 text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => setShowTelegramToken(!showTelegramToken)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          aria-label="Toggle token visibility"
                        >
                          {showTelegramToken ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[var(--text-secondary)] block">
                        Target Chat ID
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 987654321"
                        value={telegramChatId}
                        onChange={(e) => setTelegramChatId(e.target.value)}
                        className="glass-input w-full p-2.5 text-xs font-mono"
                      />
                    </div>
                  </div>

                  {telegramStatus && (
                    <div className="p-3 rounded-xl bg-[var(--glass-input-bg)] border border-[var(--glass-border)] text-xs text-[var(--text-secondary)]">
                      {telegramStatus}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleTestTelegram}
                  disabled={telegramTesting}
                  className="btn-secondary w-full py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-2 border-sky-600/40 dark:border-sky-400/40 text-sky-700 dark:text-sky-300"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{telegramTesting ? "Dispatching…" : "Send Test Telegram"}</span>
                </button>
              </div>

              {/* Generic Webhook */}
              <div className="glass-panel p-6 space-y-5 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-600/30 dark:border-emerald-400/35 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                      <Webhook className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-[var(--text-primary)] text-sm">
                        Generic Webhook
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Slack, n8n, Zapier &amp; custom relays
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Webhook Endpoint URL
                    </label>
                    <input
                      type="text"
                      placeholder="https://hooks.slack.com/... or https://n8n.internal/..."
                      value={genericWebhookUrl}
                      onChange={(e) => setGenericWebhookUrl(e.target.value)}
                      className="glass-input w-full p-2.5 text-xs font-mono"
                    />
                    <span className="text-[11px] text-[var(--text-muted)] block">
                      Receives standard structured JSON incident alerts
                    </span>
                  </div>

                  {genericStatus && (
                    <div className="p-3 rounded-xl bg-[var(--glass-input-bg)] border border-[var(--glass-border)] text-xs text-[var(--text-secondary)]">
                      {genericStatus}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleTestGenericWebhook}
                  disabled={genericTesting}
                  className="btn-secondary w-full py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-2 border-emerald-600/40 dark:border-emerald-400/40 text-emerald-700 dark:text-emerald-300"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{genericTesting ? "Dispatching…" : "Send Test Webhook"}</span>
                </button>
              </div>
            </div>

            {/* Simulator */}
            <section className="glass-panel p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--glass-border)]">
                <div>
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-700 dark:text-cyan-300 mb-1">
                    <Terminal className="w-4 h-4" />
                    <span>In-Browser Webhook Conduit &amp; Alert Simulator</span>
                  </div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    Diagnostic Incident Payload Simulator
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                    Safely fire simulated payloads against your external channels without triggering fleet alarms or skewing SLA metrics.
                  </p>
                </div>

                <span className="glass-pill px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)] border border-[var(--glass-border)] self-start sm:self-auto">
                  Zero-Impact Sandbox
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      1. Simulation Severity &amp; Scenario
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: "critical", label: "Critical", active: "badge-rose" },
                          { id: "warning", label: "Degraded", active: "badge-amber" },
                          { id: "info", label: "Recovered", active: "badge-emerald" },
                        ] as const
                      ).map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSimScenario(s.id)}
                          className={`py-2 rounded-full text-xs font-semibold border transition ${
                            simScenario === s.id
                              ? s.active
                              : "bg-[var(--glass-input-bg)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      2. Target Dispatch Conduit
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: "generic", label: "Webhook" },
                          { id: "discord", label: "Discord" },
                          { id: "telegram", label: "Telegram" },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setSimTarget(t.id)}
                          className={`py-2 rounded-full text-xs font-semibold border transition ${
                            simTarget === t.id
                              ? "bg-cyan-500/15 border-cyan-600/45 dark:border-cyan-400/45 text-cyan-800 dark:text-cyan-200"
                              : "bg-[var(--glass-input-bg)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      3. Simulated Target Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Crystal Auth Gateway"
                      value={simServiceName}
                      onChange={(e) => setSimServiceName(e.target.value)}
                      className="glass-input w-full p-2.5 text-sm"
                    />
                  </div>

                  <div className="space-y-2">
                    <input
                      type="text"
                      placeholder="Optional title override"
                      value={simCustomTitle}
                      onChange={(e) => setSimCustomTitle(e.target.value)}
                      className="glass-input w-full p-2.5 text-xs"
                    />
                    <textarea
                      rows={2}
                      placeholder="Optional details override"
                      value={simCustomMessage}
                      onChange={(e) => setSimCustomMessage(e.target.value)}
                      className="glass-input w-full p-2.5 text-xs resize-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleRunSimulation}
                    disabled={simIsRunning}
                    className="btn-cyan w-full py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {simIsRunning
                        ? "Executing Simulation…"
                        : "Dispatch Conduit Simulation"}
                    </span>
                  </button>
                </div>

                {/* Output Console */}
                <div className="glass-card p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-[var(--glass-border)]">
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">
                        Simulator Console
                      </span>
                      {simResult && (
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                              simResult.success ? "badge-emerald" : "badge-rose"
                            }`}
                          >
                            {simResult.success ? "HTTP 200 Delivered" : "Delivery Failed"}
                          </span>
                          {simResult.latencyMs !== undefined && (
                            <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                              {simResult.latencyMs}ms
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {simResult ? (
                      <div className="space-y-3">
                        <p
                          className={`text-xs font-medium ${
                            simResult.success
                              ? "text-emerald-700 dark:text-emerald-300"
                              : "text-rose-700 dark:text-rose-300"
                          }`}
                        >
                          {simResult.message}
                        </p>
                        {simResult.simulatedPayload !== undefined && (
                          <div className="space-y-1">
                            <span className="text-[11px] text-[var(--text-muted)] block">
                              Dispatched Payload
                            </span>
                            <pre className="p-3.5 rounded-xl bg-slate-950/90 dark:bg-black/55 border border-slate-800/80 dark:border-white/10 text-[11px] font-mono text-slate-200 overflow-x-auto leading-relaxed">
                              {JSON.stringify(simResult.simulatedPayload, null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="py-12 text-center space-y-2">
                        <Radio className="w-8 h-8 text-[var(--text-muted)] mx-auto animate-pulse" />
                        <p className="text-xs text-[var(--text-secondary)]">
                          Simulator idle. Click Dispatch Conduit Simulation to test webhook round-trip.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[var(--glass-border)] text-[11px] text-[var(--text-muted)]">
                    Safe testing conduit • No false incidents recorded • No sirens triggered
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 6: SUBSCRIBERS */}
        {activeTab === "subscribers" && (
          <section className="glass-panel p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--glass-border)]">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <Mail className="w-4 h-4" />
                  <span>Public Outage &amp; Incident Subscribers</span>
                </div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  Incident Notification Subscribers
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                  Monitor and manage external users and engineering teams subscribed to public outage and recovery broadcasts.
                </p>
              </div>

              <button
                type="button"
                onClick={fetchSubscribers}
                disabled={isLoadingSubscribers}
                className="btn-secondary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    isLoadingSubscribers ? "animate-spin text-emerald-700 dark:text-emerald-400" : ""
                  }`}
                />
                <span>Refresh List</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="glass-card p-5 space-y-1">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Active Subscribers
                </span>
                <div className="text-3xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                  {subscriberStats.total}
                </div>
              </div>
              <div className="glass-card p-5 space-y-1">
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  Email Notifications
                </span>
                <div className="text-3xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                  {subscriberStats.emailCount}
                </div>
              </div>
              <div className="glass-card p-5 space-y-1">
                <span className="text-xs font-medium text-cyan-700 dark:text-cyan-300">
                  Webhook Relays
                </span>
                <div className="text-3xl font-bold font-mono tabular-nums text-cyan-700 dark:text-cyan-300">
                  {subscriberStats.webhookCount}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Registered Subscriber Conduits ({subscribers.length})
              </h3>

              {subscribers.length === 0 ? (
                <div className="glass-card p-10 text-center space-y-2">
                  <Mail className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    No subscribers registered yet
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Visitors can subscribe directly on the public Status Page via Email or Webhook.
                  </p>
                </div>
              ) : (
                <div className="glass-card divide-y divide-[var(--glass-border)] overflow-hidden">
                  {subscribers.map((sub) => (
                    <div
                      key={sub.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                              sub.type === "email" ? "badge-emerald" : "badge-sky"
                            }`}
                          >
                            {sub.type}
                          </span>
                          <span className="font-semibold text-[var(--text-primary)] truncate max-w-sm sm:max-w-md">
                            {sub.target}
                          </span>
                          <span className="glass-pill px-2 py-0.5 text-[10px] text-[var(--text-secondary)] border border-[var(--glass-border)]">
                            Scope: {sub.scope}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] flex items-center gap-2">
                          <span>ID: {sub.id}</span>
                          <span>•</span>
                          <span>Registered: {new Date(sub.createdAt).toLocaleDateString()}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteSubscriber(sub.id)}
                        className="px-3 py-1.5 rounded-full bg-rose-500/10 hover:bg-rose-500/20 border border-rose-600/30 dark:border-rose-400/30 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 self-end sm:self-auto transition"
                        title="Revoke subscription"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Revoke</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 7: MAINTENANCE PLANNER */}
        {activeTab === "maintenance" && (
          <section className="glass-panel p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--glass-border)]">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  <Wrench className="w-4 h-4" />
                  <span>Scheduled Maintenance Engine &amp; Calendar</span>
                </div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  Maintenance Windows &amp; Downtime Planner
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                  Schedule upcoming updates, suppress siren alarms during maintenance, and publish iCalendar (.ics) sync feeds.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsMaintModalOpen(true)}
                className="px-4 py-2.5 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto transition shadow-lg shadow-amber-500/20"
              >
                <Plus className="w-4 h-4" />
                <span>Plan Maintenance Window</span>
              </button>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Configured Maintenance Windows ({maintenanceWindows.length})
              </h3>

              {maintenanceWindows.length === 0 ? (
                <div className="glass-card p-10 text-center space-y-2">
                  <Calendar className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    No maintenance windows scheduled
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Plan maintenance windows in advance to announce updates on the Status Page and auto-suppress alarm sirens.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {maintenanceWindows.map((m) => {
                    const isActive = m.status === "in_progress";
                    const isUpcoming = m.status === "scheduled";

                    return (
                      <div
                        key={m.id}
                        className={`glass-card p-5 space-y-3 text-xs ${
                          isActive
                            ? "border-amber-500/45 bg-amber-500/8"
                            : isUpcoming
                            ? "border-sky-500/45 bg-sky-500/8"
                            : "opacity-75"
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--glass-border)]">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                                isActive
                                  ? "badge-amber"
                                  : isUpcoming
                                  ? "badge-sky"
                                  : "glass-pill text-[var(--text-secondary)] border border-[var(--glass-border)]"
                              }`}
                            >
                              {m.status.replace("_", " ")}
                            </span>
                            <h4 className="font-semibold text-[var(--text-primary)] text-sm">
                              {m.title}
                            </h4>
                          </div>

                          <div className="flex items-center gap-2 self-end sm:self-auto">
                            <a
                              href={`/api/v1/maintenance/${m.id}/ics`}
                              download
                              className="btn-secondary px-3 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                              title="Download RFC 5545 iCalendar (.ics)"
                            >
                              <Download className="w-3 h-3" />
                              <span>.ics</span>
                            </a>

                            {isActive && (
                              <button
                                type="button"
                                onClick={() => handleUpdateMaintenanceStatus(m.id, "completed")}
                                className="btn-primary px-3 py-1 text-[11px] font-semibold"
                              >
                                Complete
                              </button>
                            )}

                            {isUpcoming && (
                              <button
                                type="button"
                                onClick={() => handleUpdateMaintenanceStatus(m.id, "in_progress")}
                                className="px-3 py-1 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-600/40 dark:border-amber-400/40 text-amber-800 dark:text-amber-200 text-[11px] font-semibold transition"
                              >
                                Start Now
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleDeleteMaintenance(m.id)}
                              className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-500/10 transition"
                              title="Delete maintenance window"
                              aria-label="Delete maintenance window"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {m.description && (
                          <p className="text-[var(--text-secondary)] text-xs sm:text-sm leading-relaxed">
                            {m.description}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
                          <div>
                            <span className="text-[var(--text-muted)] mr-1">Window:</span>
                            <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                              {new Date(m.startTime).toLocaleString()} →{" "}
                              {new Date(m.endTime).toLocaleString()}
                            </span>
                          </div>
                          {m.affectedServices && m.affectedServices.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[var(--text-muted)]">Targets:</span>
                              {m.affectedServices.map((svc) => (
                                <span
                                  key={svc}
                                  className="glass-pill px-2 py-0.5 text-[11px] border border-[var(--glass-border)]"
                                >
                                  {svc}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 8: ACCESS & SECURITY */}
        {activeTab === "security" && (
          <section className="glass-panel p-6 sm:p-8 border-emerald-500/30 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-600/25 dark:border-emerald-400/25 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                <Shield className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                Security &amp; 2FA-Only Operator Access
              </h2>
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Crystal Heimdall strictly isolates operator commands behind direct Two-Factor Authentication (2FA Only). There are no master passcodes and no GitHub OAuth dependencies. Operators authenticate directly using a rolling 6-digit Time-based One-Time Password (RFC 6238 TOTP) from their paired authenticator app. Dummy bypass codes such as{" "}
              <code className="text-rose-700 dark:text-rose-300 font-mono font-bold px-1.5 py-0.5 rounded-md bg-rose-500/10">
                000000
              </code>{" "}
              are strictly rejected.
            </p>

            <div className="glass-card glass-notice-critical p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-rose-800 dark:text-rose-200 inline-flex items-center gap-1.5">
                  <Lock className="w-4 h-4" />
                  <span>Active 2FA Operator Session</span>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Session token stored securely in localStorage. Terminating your session revokes all operator control deck access immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOperatorSignOut}
                className="px-5 py-2.5 rounded-full bg-rose-700 hover:bg-rose-600 dark:bg-rose-600 dark:hover:bg-rose-500 text-white font-semibold text-xs inline-flex items-center justify-center gap-2 transition shrink-0 shadow-lg shadow-rose-500/20"
                title="Terminate operator session"
              >
                <LogOut className="w-4 h-4" />
                <span>Terminate Session</span>
              </button>
            </div>
          </section>
        )}

        {/* CREATE / EDIT PROJECT GROUP MODAL */}
        {isGroupModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-md overflow-y-auto"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsGroupModalOpen(false);
            }}
          >
            <div className="glass-modal max-w-lg w-full p-6 sm:p-7 space-y-5 relative">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--glass-border)]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-cyan-500/15 border border-cyan-600/30 dark:border-cyan-400/30 flex items-center justify-center text-cyan-700 dark:text-cyan-400">
                    <FolderPlus className="w-4 h-4" />
                  </div>
                  <h3 className="font-semibold text-base text-[var(--text-primary)]">
                    {editingGroup ? "Edit Project Group" : "Create Project Group"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsGroupModalOpen(false)}
                  className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] transition"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveGroup} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Group / Project Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={groupForm.name}
                    onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })}
                    placeholder="e.g. Campus Relay, KrishiSetu, Internal APIs"
                    className="glass-input w-full p-2.5 text-sm"
                  />
                  {editingGroup && (
                    <p className="text-[11px] text-amber-800 dark:text-amber-300">
                      Renaming will cascade update all linked services automatically.
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Environment Tier
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        { id: "production", label: "Prod" },
                        { id: "staging", label: "Staging" },
                        { id: "development", label: "Dev" },
                        { id: "edge", label: "Edge" },
                      ] as const
                    ).map((env) => (
                      <button
                        type="button"
                        key={env.id}
                        onClick={() => setGroupForm({ ...groupForm, environment: env.id })}
                        className={`py-2 rounded-full text-xs font-semibold border transition text-center ${
                          groupForm.environment === env.id
                            ? "bg-cyan-500/15 border-cyan-600/45 dark:border-cyan-400/45 text-cyan-800 dark:text-cyan-200"
                            : "bg-[var(--glass-input-bg)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {env.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Accent Color
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      "#10b981",
                      "#06b6d4",
                      "#3b82f6",
                      "#8b5cf6",
                      "#f59e0b",
                      "#ec4899",
                      "#f43f5e",
                      "#64748b",
                    ].map((col) => (
                      <button
                        type="button"
                        key={col}
                        onClick={() => setGroupForm({ ...groupForm, color: col })}
                        className={`w-7 h-7 rounded-full border-2 transition ${
                          groupForm.color.toLowerCase() === col.toLowerCase()
                            ? "border-[var(--text-primary)] scale-110 shadow-md"
                            : "border-transparent opacity-80 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: col }}
                        aria-label={`Select color ${col}`}
                      />
                    ))}
                    <input
                      type="text"
                      value={groupForm.color}
                      onChange={(e) => setGroupForm({ ...groupForm, color: e.target.value })}
                      placeholder="#06b6d4"
                      className="glass-input w-24 p-1.5 font-mono text-xs text-center"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Description (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={groupForm.description}
                    onChange={(e) =>
                      setGroupForm({ ...groupForm, description: e.target.value })
                    }
                    placeholder="Short description of this environment or project scope…"
                    className="glass-input w-full p-2.5 text-sm resize-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--glass-border)]">
                  <button
                    type="button"
                    onClick={() => setIsGroupModalOpen(false)}
                    className="btn-secondary px-4 py-2 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingGroup}
                    className="btn-primary px-5 py-2 text-xs font-semibold"
                  >
                    {isSavingGroup
                      ? "Saving…"
                      : editingGroup
                      ? "Update Group"
                      : "Create Group"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* SCHEDULE MAINTENANCE WINDOW MODAL */}
        {isMaintModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-md overflow-y-auto"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsMaintModalOpen(false);
            }}
          >
            <div className="glass-modal max-w-lg w-full p-6 sm:p-7 space-y-5 relative">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--glass-border)]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-amber-500/15 border border-amber-600/30 dark:border-amber-400/30 flex items-center justify-center text-amber-700 dark:text-amber-400">
                    <Wrench className="w-4 h-4" />
                  </div>
                  <h3 className="font-semibold text-base text-[var(--text-primary)]">
                    Plan Maintenance Window
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMaintModalOpen(false)}
                  className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] transition"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateMaintenance} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Window Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. LibSQL Cluster Upgrade & Storage Migration"
                    value={maintForm.title}
                    onChange={(e) => setMaintForm({ ...maintForm, title: e.target.value })}
                    className="glass-input w-full p-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Contextual Description
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Brief description of the maintenance activity visible to visitors"
                    value={maintForm.description}
                    onChange={(e) =>
                      setMaintForm({ ...maintForm, description: e.target.value })
                    }
                    className="glass-input w-full p-2.5 text-sm resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Start Date &amp; Time *
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={maintForm.startTime}
                      onChange={(e) =>
                        setMaintForm({ ...maintForm, startTime: e.target.value })
                      }
                      className="glass-input w-full p-2.5 text-xs font-mono tabular-nums"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      End Date &amp; Time *
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={maintForm.endTime}
                      onChange={(e) =>
                        setMaintForm({ ...maintForm, endTime: e.target.value })
                      }
                      className="glass-input w-full p-2.5 text-xs font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)] block">
                    Initial Window Status
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setMaintForm({ ...maintForm, status: "scheduled" })}
                      className={`py-2 rounded-full border text-xs font-semibold transition ${
                        maintForm.status === "scheduled"
                          ? "badge-sky"
                          : "bg-[var(--glass-input-bg)] border-[var(--glass-border)] text-[var(--text-secondary)]"
                      }`}
                    >
                      Scheduled
                    </button>
                    <button
                      type="button"
                      onClick={() => setMaintForm({ ...maintForm, status: "in_progress" })}
                      className={`py-2 rounded-full border text-xs font-semibold transition ${
                        maintForm.status === "in_progress"
                          ? "badge-amber"
                          : "bg-[var(--glass-input-bg)] border-[var(--glass-border)] text-[var(--text-secondary)]"
                      }`}
                    >
                      In Progress Now
                    </button>
                  </div>
                </div>

                <div className="pt-3 flex items-center justify-end gap-2 border-t border-[var(--glass-border)]">
                  <button
                    type="button"
                    onClick={() => setIsMaintModalOpen(false)}
                    className="btn-secondary px-4 py-2 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 transition"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Window</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
          </div>
        </div>
      </AdminShell>
    </>
  );
}
