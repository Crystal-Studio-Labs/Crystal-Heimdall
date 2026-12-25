import React, { useState } from "react";
import { X } from "lucide-react";

export interface HistoryBlock {
  date: string;
  status: "up" | "down" | "degraded" | "none" | "maintenance";
  uptimePct: number | null;
}

interface HeartbeatBarsProps {
  blocks: HistoryBlock[];
  compact?: boolean;
  showSummaryRow?: boolean;
}

export default function HeartbeatBars({
  blocks,
  compact = false,
  showSummaryRow = true,
}: HeartbeatBarsProps) {
  const [hoveredBlock, setHoveredBlock] = useState<{ block: HistoryBlock; index: number } | null>(
    null
  );
  const [tappedBlock, setTappedBlock] = useState<{ block: HistoryBlock; index: number } | null>(
    null
  );

  // Fallback: only today's block is active, prior 29 days are none
  const displayBlocks =
    blocks && blocks.length > 0
      ? blocks
      : Array.from({ length: 30 }).map((_, i) => ({
          date: `Day -${29 - i}`,
          status: (i === 29 ? "up" : "none") as HistoryBlock["status"],
          uptimePct: i === 29 ? 100 : null,
        }));

  const handleBlockClick = (e: React.MouseEvent, b: HistoryBlock, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    setTappedBlock((prev) => (prev?.index === index ? null : { block: b, index }));
  };

  const getDotClass = (status: HistoryBlock["status"]) => {
    if (status === "none") return "bg-slate-900/30 dark:bg-white/30";
    if (status === "maintenance") return "bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.6)]";
    if (status === "up") return "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]";
    if (status === "degraded") return "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]";
    return "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.65)]";
  };

  const getStatusText = (status: HistoryBlock["status"]) => {
    if (status === "none") return "Pre-registration";
    if (status === "up") return "Operational";
    if (status === "maintenance") return "Maintenance";
    if (status === "degraded") return "Degraded";
    return "Outage";
  };

  const getStatusBadgeClass = (status: HistoryBlock["status"]) => {
    if (status === "none") return "glass-pill text-[var(--text-muted)]";
    if (status === "maintenance") return "badge-sky";
    if (status === "up") return "badge-emerald";
    if (status === "degraded") return "badge-amber";
    return "badge-rose";
  };

  return (
    <div className={`relative ${compact ? "space-y-1.5 pt-0" : "space-y-2.5 pt-2"}`}>
      {/* 30-Day Rounded Bars */}
      <div
        className={`grid grid-cols-30 gap-[2px] sm:gap-[3px] py-1 -my-1 ${compact ? "h-6 sm:h-7" : "h-9 sm:h-10"}`}
        role="region"
        aria-label="30-day availability history"
      >
        {displayBlocks.map((b, i) => {
          const isUp = b.status === "up";
          const isDegraded = b.status === "degraded";
          const isMaint = b.status === "maintenance";
          const isNone = b.status === "none";
          const isHovered = hoveredBlock?.index === i;
          const isTapped = tappedBlock?.index === i;

          return (
            <div
              key={i}
              tabIndex={0}
              role="button"
              aria-label={
                isNone
                  ? `${b.date}: No telemetry (pre-registration)`
                  : `${b.date}: ${
                      b.uptimePct !== null ? `${b.uptimePct}% uptime` : "Active"
                    } (${b.status})`
              }
              onClick={(e) => handleBlockClick(e, b, i)}
              onMouseEnter={() => setHoveredBlock({ block: b, index: i })}
              onMouseLeave={() => setHoveredBlock(null)}
              onFocus={() => setHoveredBlock({ block: b, index: i })}
              onBlur={() => setHoveredBlock(null)}
              className={`rounded-[4px] transition-all duration-150 cursor-pointer outline-none ${
                compact ? "h-4 sm:h-[18px]" : "h-7 sm:h-8"
              } self-center ${
                isNone
                  ? "bg-slate-900/[0.08] dark:bg-white/[0.09] hover:bg-slate-900/[0.16] dark:hover:bg-white/[0.18]"
                  : isMaint
                  ? "bg-sky-500/85 hover:bg-sky-400"
                  : isUp
                  ? "bg-emerald-500/90 hover:bg-emerald-400"
                  : isDegraded
                  ? "bg-amber-400/90 hover:bg-amber-300"
                  : "bg-rose-500/90 hover:bg-rose-400"
              } ${
                isHovered || isTapped
                  ? "scale-110 -translate-y-0.5 z-10 ring-2 ring-[var(--accent-cyan)] shadow-[0_6px_14px_rgba(0,0,0,0.28)]"
                  : ""
              }`}
            />
          );
        })}
      </div>

      {/* Floating Frosted Glass Tooltip (Desktop Hover) */}
      {hoveredBlock && !tappedBlock && (
        <div
          className="absolute -top-12 -translate-x-1/2 px-3.5 py-1.5 glass-panel rounded-full text-xs flex items-center gap-2 pointer-events-none z-30 whitespace-nowrap shadow-[0_12px_28px_rgba(0,0,0,0.3)]"
          style={{
            left: `${Math.min(Math.max((hoveredBlock.index / Math.max(1, displayBlocks.length - 1)) * 100, 18), 82)}%`,
            backdropFilter: "blur(24px) saturate(180%)",
            WebkitBackdropFilter: "blur(24px) saturate(180%)",
          }}
        >
          <span className={`w-2 h-2 rounded-full shrink-0 ${getDotClass(hoveredBlock.block.status)}`} />
          <span className="text-[var(--text-secondary)] font-mono tabular-nums">
            {hoveredBlock.block.date}
          </span>
          <span className="text-[var(--text-primary)] font-mono tabular-nums font-semibold">
            {hoveredBlock.block.uptimePct !== null
              ? `${hoveredBlock.block.uptimePct}%`
              : "No data"}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${getStatusBadgeClass(
              hoveredBlock.block.status
            )}`}
          >
            {getStatusText(hoveredBlock.block.status)}
          </span>
        </div>
      )}

      {/* Touch Tap Inspector Pill */}
      {tappedBlock && (
        <div
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className="px-3.5 py-2 glass-panel rounded-2xl text-xs flex items-center justify-between gap-2 z-20"
        >
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <span className={`w-2 h-2 rounded-full shrink-0 ${getDotClass(tappedBlock.block.status)}`} />
            <span className="text-[var(--text-primary)] font-mono tabular-nums font-medium truncate">
              {tappedBlock.block.date}
            </span>
            <span className="text-[var(--accent-cyan)] font-mono tabular-nums font-semibold">
              {tappedBlock.block.uptimePct !== null
                ? `${tappedBlock.block.uptimePct}% uptime`
                : "No data"}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${getStatusBadgeClass(
                tappedBlock.block.status
              )}`}
            >
              {getStatusText(tappedBlock.block.status)}
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setTappedBlock(null);
            }}
            className="glass-pill w-6 h-6 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
            title="Close day inspection"
            aria-label="Close day inspection"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Legend & Timeline Boundaries */}
      {showSummaryRow && (
        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-0.5 select-none">
          <span>30 days ago</span>
          {!compact ? (
            <div className="hidden sm:flex items-center gap-3.5 text-[11px]">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 inline-block" />
                <span>Operational</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500 dark:bg-amber-400 inline-block" />
                <span>Degraded</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
                <span>Outage</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-slate-900/25 dark:bg-white/25 inline-block" />
                <span>No data</span>
              </span>
            </div>
          ) : (
            <span className="text-[10px]">
              {(() => {
                const activeCount = displayBlocks.filter((b) => b.status !== "none").length;
                if (activeCount === 1) return "Registered today";
                if (activeCount > 1) return `${activeCount} days monitored`;
                return "No data";
              })()}
            </span>
          )}
          <span>Today</span>
        </div>
      )}
    </div>
  );
}
