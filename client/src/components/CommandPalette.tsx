import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Terminal,
  Activity,
  AlertTriangle,
  Sliders,
  BookOpen,
  Volume2,
  VolumeX,
  Sun,
  Moon,
  Play,
  Radio,
  Bell,
  CornerDownLeft,
} from "lucide-react";
import { isAudioMuted, setAudioMuted } from "../lib/audioAlerts";
import { setAppearanceMode } from "../lib/theme";
import { useToast } from "../lib/ToastContext";

interface CommandItem {
  id: string;
  category: "Pages" | "Actions" | "Services" | "Appearance";
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

interface CommandServiceItem {
  id: string;
  name: string;
  type: string;
  status: string;
}

export const CommandPalette: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [services, setServices] = useState<CommandServiceItem[]>([]);
  const navigate = useNavigate();
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);

  // Global keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === "/" && !isInput && !isOpen) {
        e.preventDefault();
        setIsOpen(true);
      } else if (e.key === "Escape" && isOpen) {
        e.preventDefault();
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Focus input and fetch services when opened
  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);

      fetch("/api/v1/services")
        .then((res) => res.json())
        .then((data: { services?: CommandServiceItem[] }) => {
          if (data.services) setServices(data.services);
        })
        .catch(() => {});
    }
  }, [isOpen]);

  // Build items list
  const allItems: CommandItem[] = [
    // Pages
    {
      id: "page-deck",
      category: "Pages",
      title: "Operator Command Deck",
      subtitle: "Live telemetry dashboard & service controls",
      icon: <Terminal className="w-4 h-4 text-[var(--accent-cyan)]" />,
      onSelect: () => navigate("/dashboard"),
    },
    {
      id: "page-status",
      category: "Pages",
      title: "Public Status Hub",
      subtitle: "30-day availability metrics & subscriber notices",
      icon: <Activity className="w-4 h-4 text-[var(--accent-emerald)]" />,
      onSelect: () => navigate("/status"),
    },
    {
      id: "page-incidents",
      category: "Pages",
      title: "Incident Management",
      subtitle: "Triage log, postmortems & timeline ledger",
      icon: <AlertTriangle className="w-4 h-4 text-[var(--accent-amber)]" />,
      onSelect: () => navigate("/incidents"),
    },
    {
      id: "page-settings",
      category: "Pages",
      title: "System & Dispatch Settings",
      subtitle: "Conduit configuration, alerts & appearance",
      icon: <Sliders className="w-4 h-4 text-purple-700 dark:text-purple-400" />,
      onSelect: () => navigate("/dashboard/settings"),
    },
    {
      id: "page-docs",
      category: "Pages",
      title: "Integration Docs",
      subtitle: "API references & heartbeat SDK snippets",
      icon: <BookOpen className="w-4 h-4 text-sky-700 dark:text-sky-400" />,
      onSelect: () => navigate("/docs"),
    },

    // Actions
    {
      id: "action-poll",
      category: "Actions",
      title: "Run Fleet Probe Now",
      subtitle: "Execute synthetic poller across all fleet targets",
      icon: <Play className="w-4 h-4 text-[var(--accent-cyan)]" />,
      onSelect: async () => {
        try {
          const res = await fetch("/api/v1/cron/poll", { method: "POST" });
          const data = (await res.json()) as {
            summary?: { polledCount?: number; failedCount?: number };
          };
          showToast(
            `Probe complete: ${data.summary?.polledCount || 0} checked, ${data.summary?.failedCount || 0} failed.`,
            data.summary?.failedCount ? "error" : "success"
          );
        } catch {
          showToast("Failed to trigger fleet poll", "error");
        }
      },
    },
    {
      id: "action-mute",
      category: "Actions",
      title: isAudioMuted() ? "Unmute Siren Alerts" : "Mute Siren Alerts",
      subtitle: isAudioMuted()
        ? "Enable audio alarms for critical outages"
        : "Silence all audio sirens",
      icon: isAudioMuted() ? (
        <Volume2 className="w-4 h-4 text-[var(--accent-emerald)]" />
      ) : (
        <VolumeX className="w-4 h-4 text-[var(--accent-rose)]" />
      ),
      onSelect: () => {
        const next = !isAudioMuted();
        setAudioMuted(next);
        showToast(next ? "Audio alerts muted." : "Audio alerts unmuted.", "info");
      },
    },
    {
      id: "action-webpush",
      category: "Actions",
      title: "Enable Web Push Alerts",
      subtitle: "Receive native system push alerts on this device",
      icon: <Bell className="w-4 h-4 text-[var(--accent-amber)]" />,
      onSelect: async () => {
        if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
          showToast("Web Push is not supported by this browser.", "error");
          return;
        }
        try {
          const permission = await Notification.requestPermission();
          if (permission !== "granted") {
            showToast("Permission denied for push notifications.", "error");
            return;
          }
          const reg = await navigator.serviceWorker.ready;
          const vapidRes = await fetch("/api/v1/push/vapid-public-key");
          const { publicKey } = (await vapidRes.json()) as { publicKey: string };
          const padding = "=".repeat((4 - (publicKey.length % 4)) % 4);
          const base64 = (publicKey + padding).replace(/-/g, "+").replace(/_/g, "/");
          const rawData = window.atob(base64);
          const outputArray = new Uint8Array(rawData.length);
          for (let i = 0; i < rawData.length; ++i) {
            outputArray[i] = rawData.charCodeAt(i);
          }
          let sub = await reg.pushManager.getSubscription();
          if (!sub) {
            sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: outputArray,
            });
          }
          await fetch("/api/v1/push/subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ subscription: sub.toJSON(), scope: "all" }),
          });
          showToast("Closed-browser Web Push alerts armed on this device.", "success");
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : "Failed to arm push alerts";
          showToast(message, "error");
        }
      },
    },

    // Appearance (Apple Liquid Frost Glass modes)
    {
      id: "theme-dark",
      category: "Appearance",
      title: "Dark Liquid Glass",
      subtitle: "Deep midnight slate with luminous translucent glass",
      icon: <Moon className="w-4 h-4 text-sky-700 dark:text-sky-400" />,
      onSelect: () => {
        setAppearanceMode("dark");
        showToast("Switched to Dark Liquid Glass.", "info");
      },
    },
    {
      id: "theme-light",
      category: "Appearance",
      title: "Light Frost Glass",
      subtitle: "Bright pearl canvas with crisp frosted surfaces",
      icon: <Sun className="w-4 h-4 text-amber-700 dark:text-amber-400" />,
      onSelect: () => {
        setAppearanceMode("light");
        showToast("Switched to Light Frost Glass.", "info");
      },
    },

    // Services
    ...services.map((svc) => ({
      id: `svc-${svc.id}`,
      category: "Services" as const,
      title: svc.name,
      subtitle: `${svc.type} · ${svc.status.toUpperCase()}`,
      icon: <Radio className="w-4 h-4 text-[var(--accent-cyan)]" />,
      onSelect: () => navigate(`/service/${svc.id}`),
    })),
  ];

  // Filter items by query
  const filteredItems = allItems.filter((item) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
      item.category.toLowerCase().includes(q)
    );
  });

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredItems.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex(
        (prev) => (prev - 1 + filteredItems.length) % Math.max(1, filteredItems.length)
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const selected = filteredItems[selectedIndex];
      if (selected) {
        selected.onSelect();
        setIsOpen(false);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-md flex items-start justify-center pt-16 sm:pt-24 px-4"
      onClick={() => setIsOpen(false)}
      style={{ WebkitBackdropFilter: "blur(12px)" }}
    >
      <div
        role="dialog"
        aria-label="Spotlight Command Palette"
        className="w-full max-w-xl glass-modal rounded-3xl overflow-hidden shadow-[0_32px_80px_rgba(0,0,0,0.45),inset_0_1px_0_var(--glass-highlight)]"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        style={{
          backdropFilter: "blur(32px) saturate(190%)",
          WebkitBackdropFilter: "blur(32px) saturate(190%)",
        }}
      >
        {/* Spotlight Search Bar */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--glass-border)]">
          <Search className="w-5 h-5 text-[var(--accent-cyan)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search commands, pages, or services…"
            className="w-full bg-transparent text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
          />
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="glass-pill px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors shrink-0"
          >
            Esc
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-[58vh] overflow-y-auto p-2 space-y-0.5">
          {filteredItems.length === 0 ? (
            <div className="py-10 px-6 text-center text-sm text-[var(--text-muted)]">
              No commands or services match &ldquo;{query}&rdquo;
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => {
                    item.onSelect();
                    setIsOpen(false);
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full text-left flex items-center gap-3.5 px-3.5 py-2.5 rounded-2xl transition-all duration-150 ${
                    isSelected
                      ? "bg-cyan-500/15 text-[var(--text-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--glass-surface-hover)]"
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                      isSelected
                        ? "bg-[var(--glass-surface-elevated)] border-cyan-500/35"
                        : "bg-[var(--glass-input-bg)] border-[var(--glass-border)]"
                    }`}
                  >
                    {item.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {item.title}
                      </span>
                      <span className="glass-pill px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)] shrink-0">
                        {item.category}
                      </span>
                    </div>
                    {item.subtitle && (
                      <div className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                  {isSelected && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-cyan)] shrink-0">
                      <CornerDownLeft className="w-3.5 h-3.5" />
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between px-5 py-2.5 border-t border-[var(--glass-border)] bg-[var(--glass-input-bg)] text-[11px] text-[var(--text-muted)]">
          <div className="flex items-center gap-4">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
            <span>Esc Close</span>
          </div>
          <span className="font-medium text-[var(--text-secondary)]">Crystal Heimdall</span>
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;
