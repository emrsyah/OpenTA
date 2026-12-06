import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Board 05e progress: a 4px ink-12 bar on viz-track, only for work with a real count
 * ("31 dari 42"). Without a count use <Spinner /> + a word ("Mengisi…").
 */
function Progress({
  value,
  max,
  label,
  className,
}: {
  value: number;
  max: number;
  /** What is happening, e.g. "Membaca abstrak dan mengecek kriteria". */
  label?: React.ReactNode;
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div data-slot="progress" className={cn("flex flex-col gap-2", className)}>
      {label != null && (
        <div className="flex items-baseline justify-between gap-3 text-meta">
          <span className="font-medium text-ink-12">{label}</span>
          <span className="text-ink-10 tabular-nums">
            {value.toLocaleString("id-ID")} dari {max.toLocaleString("id-ID")}
          </span>
        </div>
      )}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        className="h-1 w-full overflow-hidden rounded-[2px] bg-viz-track"
      >
        <div
          className="h-full rounded-[2px] bg-ink-12 transition-[width] duration-300 ease-snappy motion-reduce:transition-none"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/**
 * Stage segments (Literatur review project list): 4px segments for Saring, Matriks,
 * Sintesis, Tulis. Done ink-10, current viz-1, the rest viz-track.
 */
function StageSegments({
  stages,
  current,
  className,
}: {
  stages: readonly string[];
  /** 0-based index of the current stage. */
  current: number;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={`Sedang di ${stages[current] ?? ""}`}
      className={cn("flex w-40 gap-[3px]", className)}
    >
      {stages.map((stage, i) => (
        <span
          key={stage}
          className={cn(
            "h-1 flex-1 rounded-[2px]",
            i < current
              ? "bg-ink-10"
              : i === current
                ? "bg-viz-1"
                : "bg-viz-track",
          )}
        />
      ))}
    </div>
  );
}

export { Progress, StageSegments };
