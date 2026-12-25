import React, { useEffect, useState } from "react";

const SPLASH_SESSION_KEY = "heimdall_splash_shown_v1";

/**
 * Lightweight, cross-platform OLED black branded splash screen.
 * Displays cleanly once per session on Web, Android PWA, and iOS PWA launch
 * (including the prominent Crystal Studio Labs signature), then smoothly fades out.
 */
export default function SplashScreen() {
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return sessionStorage.getItem(SPLASH_SESSION_KEY) !== "1";
    } catch {
      return false;
    }
  });
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!visible) return;

    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    } catch {
      // Ignore storage failures in restricted browsing modes
    }

    const fadeTimer = window.setTimeout(() => setFading(true), 650);
    const removeTimer = window.setTimeout(() => setVisible(false), 1150);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(removeTimer);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-label="Launching Crystal Heimdall by Crystal Studio Labs"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-between py-14 px-6 bg-[#000000] transition-opacity duration-500 ease-out ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Subtle monochrome + emerald plasma ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute top-[34%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[360px] h-[360px] rounded-full bg-white/[0.06] blur-[90px]" />
        <div className="absolute top-[44%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[260px] h-[260px] rounded-full bg-emerald-500/[0.14] blur-[80px]" />
      </div>

      {/* Top spacer for balanced vertical centering */}
      <div className="h-10" aria-hidden="true" />

      {/* Center Logo & App Name */}
      <div className="relative z-10 flex flex-col items-center text-center gap-5">
        <div className="relative">
          <div className="absolute -inset-2 rounded-[32px] bg-emerald-500/15 blur-xl animate-pulse" />
          <img
            src="/icon-192.png?v=9"
            alt="Crystal Heimdall"
            width={108}
            height={108}
            className="relative w-[108px] h-[108px] rounded-[26px] object-cover ring-1 ring-white/20 shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
          />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            Crystal Heimdall
          </h1>
          <p className="text-sm text-zinc-400">
            Autonomous Reliability Sentinel
          </p>
        </div>
        <div className="mt-2 h-[3px] w-28 rounded-full bg-white/10 overflow-hidden">
          <div className="h-full w-full origin-left bg-gradient-to-r from-white/70 via-emerald-300 to-emerald-500 animate-pulse" />
        </div>
      </div>

      {/* Bottom Organization Signature */}
      <div className="relative z-10 flex flex-col items-center gap-1 text-center">
        <span className="text-[11px] font-medium tracking-[0.28em] text-zinc-500 uppercase">
          From
        </span>
        <span className="text-base font-bold tracking-[0.22em] uppercase bg-gradient-to-r from-white via-emerald-200 to-emerald-400 bg-clip-text text-transparent">
          Crystal Studio Labs
        </span>
      </div>
    </div>
  );
}
