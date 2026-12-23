import React, { useState, useEffect } from "react";
import { Mail, Webhook, X, CheckCircle2, Send, Bell, Smartphone } from "lucide-react";
import { useToast } from "../lib/ToastContext";

interface SubscribeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function SubscribeModal({ isOpen, onClose }: SubscribeModalProps) {
  const toast = useToast();
  const [channel, setChannel] = useState<"email" | "webhook" | "webpush">("email");
  const [target, setTarget] = useState("");
  const [scope, setScope] = useState<"all" | "critical">("all");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [subscriptionResult, setSubscriptionResult] = useState<{
    status: string;
    target: string;
    scope: string;
    token: string;
    message: string;
  } | null>(null);

  const handleResetAndClose = () => {
    setSubscriptionResult(null);
    setTarget("");
    onClose();
  };

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        setSubscriptionResult(null);
        setTarget("");
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (channel === "webpush") {
      await handleEnableWebPush();
      return;
    }

    if (!target.trim()) {
      toast.error(channel === "email" ? "Please enter a valid email address." : "Please enter a webhook URL.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/v1/subscribers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: channel,
          target: target.trim(),
          scope,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to register subscription");
      }

      setSubscriptionResult(data);
      toast.success(data.message || "Subscribed successfully!");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to subscribe to alerts.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEnableWebPush = async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      toast.error("Web Push is not supported by your current browser.");
      return;
    }

    setIsSubmitting(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        throw new Error("Notification permission denied. Please enable notifications in your browser settings.");
      }

      const registration = await navigator.serviceWorker.ready;
      const vapidRes = await fetch("/api/v1/push/vapid-public-key");
      if (!vapidRes.ok) throw new Error("Failed to retrieve push encryption key from sentinel.");
      const { publicKey } = await vapidRes.json();

      const convertedKey = urlBase64ToUint8Array(publicKey);
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: convertedKey,
        });
      }

      const res = await fetch("/api/v1/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription: subscription.toJSON(),
          scope,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Push subscription registration failed");

      setSubscriptionResult({
        status: "subscribed",
        target: "This Browser Device (W3C Push Active)",
        scope,
        token: data.token,
        message: "Closed-browser push armed. You will receive native alert banners even when this tab is closed.",
      });
      toast.success("Native Web Push alerts armed successfully!");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to arm push notifications");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 dark:bg-black/65 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleResetAndClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="glass-modal rounded-3xl w-full max-w-md max-h-[90vh] my-auto flex flex-col overflow-hidden relative animate-in fade-in zoom-in-95 duration-150">
        {/* Top Header */}
        <div className="px-5 py-4 sm:px-6 sm:py-5 flex items-center justify-between gap-3 border-b border-[var(--glass-border)] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.65)] animate-pulse shrink-0" />
            <h2 className="font-semibold text-[var(--text-primary)] text-base tracking-tight truncate">
              Subscribe to Status Updates
            </h2>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            className="glass-pill w-8 h-8 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {subscriptionResult ? (
          /* Success Screen */
          <>
            <div className="px-5 py-5 sm:px-6 overflow-y-auto flex-1 space-y-4">
              <div className="rounded-2xl p-4 bg-emerald-500/12 border border-emerald-500/35 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-sm text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Subscription Confirmed</span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {subscriptionResult.message}
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-surface)] p-4 space-y-2.5 text-xs">
                <div className="flex justify-between items-center gap-3">
                  <span className="text-[var(--text-muted)] font-medium">Target</span>
                  <span className="text-[var(--text-primary)] font-semibold text-right break-all">
                    {subscriptionResult.target}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-3">
                  <span className="text-[var(--text-muted)] font-medium">Alert Scope</span>
                  <span className="text-cyan-700 dark:text-cyan-300 font-semibold capitalize">
                    {subscriptionResult.scope} incidents
                  </span>
                </div>
                <div className="flex justify-between items-center gap-3">
                  <span className="text-[var(--text-muted)] font-medium">Channel</span>
                  <span className="text-[var(--text-primary)] font-semibold capitalize">
                    {channel === "webpush" ? "Web Push" : channel}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                Every dispatched alert includes a 1-click unsubscribe link. You can revoke this subscription at any time.
              </p>
            </div>

            <div className="px-5 py-4 sm:px-6 border-t border-[var(--glass-border)] bg-[var(--glass-surface)] backdrop-blur-xl shrink-0">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="w-full btn-primary rounded-full py-2.5 text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </>
        ) : (
          /* Subscription Form */
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="px-5 py-5 sm:px-6 overflow-y-auto flex-1 space-y-4">
              <p className="text-[var(--text-secondary)] text-xs leading-relaxed">
                Get notified immediately via Web Push, Email, or Webhook whenever a monitored service degrades or goes offline.
              </p>

              {/* Channel Tabs */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setChannel("email")}
                  className={`rounded-2xl py-2.5 px-2 border text-xs font-medium flex flex-col sm:flex-row items-center justify-center gap-1.5 transition ${
                    channel === "email"
                      ? "bg-emerald-500/15 border-emerald-500/45 text-emerald-700 dark:text-emerald-300 shadow-sm"
                      : "bg-[var(--glass-surface)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Mail className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Email</span>
                </button>

                <button
                  type="button"
                  onClick={() => setChannel("webpush")}
                  className={`rounded-2xl py-2.5 px-2 border text-xs font-medium flex flex-col sm:flex-row items-center justify-center gap-1.5 transition ${
                    channel === "webpush"
                      ? "bg-amber-500/15 border-amber-500/45 text-amber-800 dark:text-amber-300 shadow-sm"
                      : "bg-[var(--glass-surface)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Bell className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Web Push</span>
                </button>

                <button
                  type="button"
                  onClick={() => setChannel("webhook")}
                  className={`rounded-2xl py-2.5 px-2 border text-xs font-medium flex flex-col sm:flex-row items-center justify-center gap-1.5 transition ${
                    channel === "webhook"
                      ? "bg-cyan-500/15 border-cyan-500/45 text-cyan-700 dark:text-cyan-300 shadow-sm"
                      : "bg-[var(--glass-surface)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Webhook className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                  <span>Webhook</span>
                </button>
              </div>

              {/* Web Push Explainer vs Input Form */}
              {channel === "webpush" ? (
                <div className="rounded-2xl p-4 bg-amber-500/10 border border-amber-500/30 space-y-2">
                  <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-semibold text-xs">
                    <Smartphone className="w-4 h-4 shrink-0" />
                    <span>Closed-Browser Push Notifications</span>
                  </div>
                  <p className="text-[var(--text-secondary)] text-xs leading-relaxed">
                    Arms native W3C Web Push on this device. You will receive real-time incident alerts even when this browser tab or app is completely closed.
                  </p>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Supported on Chrome, Edge, Firefox, Android, &amp; iOS 16.4+ (PWA).
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="text-xs text-[var(--text-secondary)] font-medium block">
                    {channel === "email" ? "Email Address" : "Webhook Endpoint URL"}
                  </label>
                  <input
                    type={channel === "email" ? "email" : "url"}
                    required
                    placeholder={
                      channel === "email"
                        ? "operator@crystalstudiolabs.org"
                        : "https://api.yourdomain.com/incident-webhook"
                    }
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    className={`glass-input w-full px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] ${
                      channel === "webhook" ? "font-mono" : ""
                    }`}
                  />
                </div>
              )}

              {/* Scope Selection */}
              <div className="space-y-2">
                <label className="text-xs text-[var(--text-secondary)] font-medium block">
                  Notification Scope
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setScope("all")}
                    className={`rounded-2xl p-3 border text-left transition ${
                      scope === "all"
                        ? "bg-[var(--glass-surface-elevated)] border-cyan-500/45 text-[var(--text-primary)] shadow-sm"
                        : "bg-[var(--glass-surface)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <div className="font-semibold text-xs">All Incidents</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Degraded &amp; outage notices
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setScope("critical")}
                    className={`rounded-2xl p-3 border text-left transition ${
                      scope === "critical"
                        ? "bg-rose-500/12 border-rose-500/45 text-[var(--text-primary)] shadow-sm"
                        : "bg-[var(--glass-surface)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <div className="font-semibold text-xs text-rose-600 dark:text-rose-400">
                      Critical Only
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Major total outages only
                    </div>
                  </button>
                </div>
              </div>
            </div>

            {/* Sticky Submit Footer */}
            <div className="px-5 py-4 sm:px-6 border-t border-[var(--glass-border)] bg-[var(--glass-surface)] backdrop-blur-xl shrink-0">
              <button
                type="submit"
                disabled={isSubmitting}
                className={`w-full rounded-full py-2.5 text-xs font-semibold flex items-center justify-center gap-2 transition active:scale-[0.99] disabled:opacity-60 ${
                  channel === "webpush"
                    ? "bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-[0_8px_24px_-6px_rgba(245,158,11,0.5)]"
                    : "btn-primary"
                }`}
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {isSubmitting
                    ? "Arming…"
                    : channel === "webpush"
                    ? "Arm This Device for Alerts"
                    : "Confirm Subscription"}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
