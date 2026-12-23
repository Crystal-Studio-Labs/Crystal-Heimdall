import React from "react";
import { CheckCircle2, Clock, Radio } from "lucide-react";

export interface StepperUpdate {
  status: string;
  created_at: number;
  message?: string;
}

interface IncidentStepperProps {
  currentStatus: string;
  updates?: StepperUpdate[];
  firstSeenAt?: number;
  resolvedAt?: number | null;
  compact?: boolean;
}

const STAGES = [
  { id: "investigating", label: "Investigating", stepNum: "01" },
  { id: "identified", label: "Identified", stepNum: "02" },
  { id: "monitoring", label: "Monitoring", stepNum: "03" },
  { id: "resolved", label: "Resolved", stepNum: "04" },
];

export const IncidentStepper: React.FC<IncidentStepperProps> = ({
  currentStatus,
  updates = [],
  firstSeenAt,
  resolvedAt,
  compact = false,
}) => {
  const isResolved =
    currentStatus === "resolved" ||
    Boolean(resolvedAt) ||
    updates.some((u) => u.status === "resolved");

  const hasMonitoring =
    isResolved ||
    currentStatus === "monitoring" ||
    updates.some((u) => u.status === "monitoring");

  const hasIdentified =
    hasMonitoring ||
    currentStatus === "identified" ||
    currentStatus === "acknowledged" ||
    updates.some((u) => u.status === "identified" || u.status === "acknowledged");

  const getStageState = (stageId: string): "completed" | "active" | "pending" => {
    if (stageId === "resolved") {
      return isResolved ? "completed" : hasMonitoring ? "active" : "pending";
    }
    if (stageId === "monitoring") {
      if (isResolved) return "completed";
      if (hasMonitoring) return "active";
      return "pending";
    }
    if (stageId === "identified") {
      if (hasMonitoring || isResolved) return "completed";
      if (hasIdentified) return "active";
      return "pending";
    }
    if (hasIdentified || hasMonitoring || isResolved) return "completed";
    return "active";
  };

  const getStageTime = (stageId: string): string | null => {
    if (stageId === "resolved" && resolvedAt) {
      return new Date(resolvedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }
    const match = updates
      .filter((u) => {
        if (stageId === "identified") return u.status === "identified" || u.status === "acknowledged";
        return u.status === stageId;
      })
      .sort((a, b) => b.created_at - a.created_at)[0];

    if (match) {
      return new Date(match.created_at).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    }
    if (stageId === "investigating" && firstSeenAt) {
      return new Date(firstSeenAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }
    return null;
  };

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-1.5 py-1">
        {STAGES.map((s, idx) => {
          const state = getStageState(s.id);
          return (
            <React.Fragment key={s.id}>
              <div
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 transition-all ${
                  state === "completed"
                    ? "badge-emerald"
                    : state === "active"
                    ? "badge-sky animate-pulse"
                    : "glass-pill text-[var(--text-muted)]"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    state === "completed"
                      ? "bg-emerald-400"
                      : state === "active"
                      ? "bg-cyan-400"
                      : "bg-[var(--text-muted)]/50"
                  }`}
                />
                <span>{s.label}</span>
              </div>
              {idx < STAGES.length - 1 && (
                <span className="text-[var(--text-muted)] text-[10px]">&rarr;</span>
              )}
            </React.Fragment>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 w-full my-3">
      {STAGES.map((stage) => {
        const state = getStageState(stage.id);
        const time = getStageTime(stage.id);

        return (
          <div
            key={stage.id}
            className={`rounded-2xl border p-3.5 flex flex-col justify-between transition-all ${
              state === "completed"
                ? "border-emerald-500/35 bg-emerald-500/10 text-[var(--accent-emerald)]"
                : state === "active"
                ? "border-cyan-500/45 bg-cyan-500/15 text-[var(--accent-cyan)] shadow-[0_0_24px_rgba(6,182,212,0.18)]"
                : "border-[var(--glass-border)] bg-[var(--glass-input-bg)] text-[var(--text-muted)]"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono tabular-nums text-[11px] font-medium opacity-75">
                {stage.stepNum}
              </span>
              {state === "completed" ? (
                <CheckCircle2 className="w-4 h-4 text-[var(--accent-emerald)]" />
              ) : state === "active" ? (
                <span className="relative flex items-center justify-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-cyan-400/35 animate-ping absolute" />
                  <Radio className="w-4 h-4 text-[var(--accent-cyan)] relative" />
                </span>
              ) : (
                <Clock className="w-4 h-4 opacity-50" />
              )}
            </div>

            <div>
              <div className="text-sm font-semibold tracking-tight">{stage.label}</div>
              <div className="text-[11px] mt-0.5 opacity-80">
                {time ? (
                  <span className="font-mono tabular-nums">{time} UTC</span>
                ) : state === "pending" ? (
                  "Awaiting"
                ) : (
                  "In progress"
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default IncidentStepper;
