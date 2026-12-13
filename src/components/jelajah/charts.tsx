/**
 * Small single-series charts for Jelajah (DESIGN.md shared pattern "strip insight":
 * one series in viz-1 for the highlighted bar, viz-seq-2 for the rest). Plain HTML/CSS on
 * viz tokens like the Beranda report blocks, which live in src/components/beranda and
 * are not reused here because they are bound to the report schema.
 */

import type { TopicPosition } from "@/lib/research/browse/metrics";
import type { YearCount } from "@/lib/research/browse/types";
import { formatMetric } from "@/lib/research/report/build";
import { cn } from "@/lib/utils";

const fmt = (n: number) => n.toLocaleString("id-ID");

/** Columns per year; the highest bar (or the selected years) in viz-1. */
export function YearColumns({
  years,
  height = 40,
  highlight,
  showLabels = true,
  className,
}: {
  years: YearCount[];
  height?: number;
  /** Years drawn in viz-1; default: the highest bar. */
  highlight?: (year: number) => boolean;
  showLabels?: boolean;
  className?: string;
}) {
  if (!years.length) return null;
  const max = Math.max(1, ...years.map((y) => y.count));
  const top = years.reduce((a, b) => (b.count > a.count ? b : a)).year;
  const isOn = highlight ?? ((y: number) => y === top);
  return (
    <figure className={cn("flex flex-col gap-1", className)}>
      <div
        className="flex items-end gap-1 border-b-[0.5px] border-line"
        style={{ height }}
        role="img"
        aria-label={years.map((y) => `${y.year}: ${y.count}`).join(", ")}
      >
        {years.map((y) => (
          <span
            key={y.year}
            title={`${y.year}: ${fmt(y.count)}`}
            className={cn(
              "min-w-0 flex-1 rounded-t-[2px]",
              isOn(y.year) ? "bg-viz-1" : "bg-viz-seq-2",
            )}
            style={{
              height: y.count ? Math.max(2, (y.count / max) * height) : 0,
            }}
          />
        ))}
      </div>
      {showLabels && (
        <figcaption className="flex gap-1" aria-hidden>
          {years.map((y, i) => (
            <span
              key={y.year}
              className="min-w-0 flex-1 text-center text-[11px] leading-4 text-ink-10 tabular-nums"
            >
              {i === 0 || i === years.length - 1 || years.length <= 6
                ? `’${String(y.year).slice(2)}`
                : ""}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}

/** Rows of label + bar + count, one series. */
export function CountBars({
  rows,
  className,
}: {
  rows: Array<{ label: string; count: number }>;
  className?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ul className={cn("flex flex-col gap-1.5", className)}>
      {rows.map((r, i) => (
        <li key={r.label} className="flex items-center gap-2 text-tag">
          <span
            className="w-[42%] max-w-24 shrink-0 truncate text-ink-11"
            title={r.label}
          >
            {r.label}
          </span>
          <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-viz-track">
            <span
              className={cn(
                "block h-full rounded-full",
                i === 0 ? "bg-viz-1" : "bg-viz-seq-2",
              )}
              style={{ width: `${(r.count / max) * 100}%` }}
            />
          </span>
          <span className="w-9 shrink-0 text-right font-medium text-ink-12 tabular-nums">
            {fmt(r.count)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function domain(values: number[]): [number, number] {
  const lo = Math.floor(Math.min(...values) * 20) / 20;
  const hi = Math.ceil(Math.max(...values) * 20) / 20;
  return hi - lo < 0.1 ? [Math.max(0, hi - 0.1), Math.max(hi, 0.1)] : [lo, hi];
}

/**
 * DESIGN.md "Hasil katalog" dot plot: every thesis on the topic as a dot on a viz-track
 * line, this one in viz-1 with a `raised` ring, median as a 2px ink-12 tick.
 */
export function PositionStrip({ position }: { position: TopicPosition }) {
  const [lo, hi] = domain(position.values);
  const x = (v: number) => `${((v - lo) / (hi - lo || 1)) * 100}%`;
  const label = (v: number) => formatMetric(v, position.unit);
  let selfDrawn = false;
  return (
    <figure className="flex flex-col gap-1.5">
      <div
        className="relative mx-1.5 h-7"
        role="img"
        aria-label={`${position.label} TA ini ${label(position.self)}; median topik ${label(position.median)}; ${position.values.length} TA melaporkan ${position.label.toLowerCase()}`}
      >
        <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-viz-track" />
        {position.values.map((v, i) => {
          if (!selfDrawn && v === position.self) {
            selfDrawn = true;
            return null;
          }
          return (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: sorted values of one chart
              key={i}
              className="absolute top-1/2 size-2 -translate-1/2 rounded-full bg-viz-seq-2 ring-1 ring-raised"
              style={{ left: x(v) }}
            />
          );
        })}
        <span
          className="absolute top-1/2 h-4 w-0.5 -translate-1/2 rounded-full bg-ink-12"
          style={{ left: x(position.median) }}
        />
        <span
          className="absolute top-1/2 size-3 -translate-1/2 rounded-full bg-viz-1 ring-2 ring-raised"
          style={{ left: x(position.self) }}
        />
      </div>
      <figcaption className="flex justify-between text-tag text-ink-10 tabular-nums">
        <span>{label(lo)}</span>
        <span>{label(hi)}</span>
      </figcaption>
    </figure>
  );
}
