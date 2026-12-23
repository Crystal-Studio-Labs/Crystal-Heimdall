import React from "react";
import { Wrench, Calendar, Clock, Download } from "lucide-react";

export interface MaintenanceItem {
  id: string;
  title: string;
  description: string;
  startTime: number;
  endTime: number;
  affectedServices: string[];
  status: "scheduled" | "in_progress" | "completed";
  createdAt: number;
}

interface MaintenanceBannerProps {
  maintenanceWindows: MaintenanceItem[];
}

export default function MaintenanceBanner({ maintenanceWindows }: MaintenanceBannerProps) {
  if (!maintenanceWindows || maintenanceWindows.length === 0) return null;

  return (
    <div className="space-y-3">
      {maintenanceWindows.map((m) => {
        const isInProgress = m.status === "in_progress";
        const startDate = new Date(m.startTime).toLocaleString();
        const endDate = new Date(m.endTime).toLocaleString();

        return (
          <div
            key={m.id}
            className={`glass-panel rounded-3xl p-5 space-y-3 transition-all border ${
              isInProgress
                ? "border-amber-500/35 bg-amber-500/10"
                : "border-sky-500/35 bg-sky-500/10"
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-[var(--glass-border)]">
              <div className="flex flex-wrap items-center gap-2.5">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    isInProgress
                      ? "bg-amber-500/20 text-[var(--accent-amber)]"
                      : "bg-sky-500/20 text-[var(--accent-cyan)]"
                  }`}
                >
                  <Wrench className={`w-4 h-4 ${isInProgress ? "animate-spin" : ""}`} />
                </div>
                <span className="font-semibold text-sm text-[var(--text-primary)] tracking-tight">
                  {isInProgress ? "Maintenance in progress" : "Scheduled maintenance"}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                    isInProgress ? "badge-amber" : "badge-sky"
                  }`}
                >
                  {isInProgress ? "Active" : "Upcoming"}
                </span>
              </div>

              {/* Add to Calendar (.ics) Pill Button */}
              <a
                href={`/api/v1/maintenance/${m.id}/ics`}
                download
                className="btn-secondary rounded-full px-3.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 self-start sm:self-auto"
                title="Download .ics file to add to Google Calendar, Apple Calendar, or Outlook"
              >
                <Calendar className="w-3.5 h-3.5 text-[var(--accent-cyan)]" />
                <span>Add to Calendar</span>
                <Download className="w-3 h-3 opacity-60" />
              </a>
            </div>

            <div className="space-y-1">
              <h4 className="font-semibold text-[var(--text-primary)] text-sm">{m.title}</h4>
              {m.description && (
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                  {m.description}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)] pt-0.5">
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Window:{" "}
                  <span className="font-mono tabular-nums text-[var(--text-primary)] font-medium">
                    {startDate} &rarr; {endDate}
                  </span>
                </span>
              </div>

              {m.affectedServices && m.affectedServices.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span>Affected:</span>
                  {m.affectedServices.map((svc) => (
                    <span
                      key={svc}
                      className="glass-pill px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)]"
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
  );
}
