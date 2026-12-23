import React from "react";
import { Link } from "react-router-dom";
import { ShieldAlert, Home, Activity } from "lucide-react";
import Navbar from "../components/Navbar";
import SEO from "../components/SEO";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen text-[var(--text-primary)] flex flex-col justify-between relative overflow-x-clip">
      <SEO
        title="Page Not Found (404) // Crystal Heimdall"
        description="The requested telemetry route or endpoint was not found on Crystal Heimdall."
        noIndex={true}
      />
      <Navbar />

      <main className="max-w-md w-full mx-auto px-4 py-16 my-auto">
        <div className="glass-panel rounded-3xl p-8 sm:p-10 text-center space-y-6 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-56 h-56 rounded-full bg-rose-500/20 blur-3xl"
          />

          <div className="relative w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-500 dark:text-rose-400 flex items-center justify-center mx-auto shadow-[0_0_28px_rgba(244,63,94,0.22)]">
            <ShieldAlert className="w-8 h-8" />
          </div>

          <div className="relative space-y-2.5">
            <span className="badge-rose rounded-full px-3 py-1 text-xs font-medium inline-block">
              Error <span className="font-mono tabular-nums">404</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] tracking-tight">
              Endpoint Not Found
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              The requested telemetry route does not exist or has been relocated to another sentinel sector.
            </p>
          </div>

          <div className="relative flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <Link
              to="/"
              className="btn-primary rounded-full w-full sm:w-auto px-5 py-2.5 text-sm font-semibold flex items-center justify-center gap-2"
            >
              <Home className="w-4 h-4" />
              <span>Return Home</span>
            </Link>

            <Link
              to="/status"
              className="btn-secondary rounded-full w-full sm:w-auto px-5 py-2.5 text-sm font-medium flex items-center justify-center gap-2"
            >
              <Activity className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
              <span>Public Status</span>
            </Link>
          </div>
        </div>
      </main>

      <footer className="hidden md:block py-6 text-center text-xs text-[var(--text-muted)] border-t border-[var(--glass-border)]">
        Uptime Tracker for Crystal Studio Labs • Sentinel Telemetry
      </footer>
    </div>
  );
}
