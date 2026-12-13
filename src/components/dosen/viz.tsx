/**
 * Small charts for Dosen pembimbing (DESIGN.md "Pola bersama", "Profil dosen"): plain
 * HTML/CSS on the viz-* tokens, like the report blocks. Mini charts have one series:
 * the latest (or highest) bar is viz-1, the rest viz-seq-2. Two-series charts always
 * carry a legend and direct labels (viz-2 is only 2.5:1 on white).
 */
import { Legend } from "@/components/beranda/report/blocks";
import type { Heatmap } from "@/lib/research/lecturers/aggregate";
import { SEQ_LEGEND, type SeqLevel } from "@/lib/research/lecturers/seq";
import { cn } from "@/lib/utils";

const fmt = (n: number) => n.toLocaleString("id-ID");

/** Columns per year; the last one is viz-1. Labelled for screen readers as a sentence. */
export function Sparkline({
  values,
  years,
  label,
  className,
}: {
  values: number[];
  years: number[];
  /** What one unit is, e.g. "TA di topik ini". */
  label: string;
  className?: string;
}) {
  const max = Math.max(1, ...values);
  const last = values.length - 1;
  return (
    <span
      role="img"
      aria-label={`${label} per tahun: ${years.map((y, i) => `${y} ${values[i]}`).join(", ")}`}
      className={cn("flex h-7 items-end gap-[3px]", className)}
    >
      {values.map((v, i) => (
        <span
          key={years[i]}
          className={cn(
            "w-1.5 rounded-t-[2px]",
            v === 0 ? "bg-viz-track" : i === last ? "bg-viz-1" : "bg-viz-seq-2",
          )}
          style={{ height: v === 0 ? 2 : `${Math.max(12, (v / max) * 100)}%` }}
        />
      ))}
    </span>
  );
}

/** Horizontal bars; the highest is viz-1. Labels left, counts right. */
export function MiniBars({
  items,
  className,
}: {
  items: Array<{ label: string; count: number; href?: string }>;
  className?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <ul className={cn("flex flex-col gap-1.5", className)}>
      {items.map((it, i) => (
        <li key={it.label} className="flex items-center gap-2">
          <span
            className="w-24 shrink-0 truncate text-tag text-ink-11"
            title={it.label}
          >
            {it.label}
          </span>
          <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-viz-track">
            <span
              className={cn(
                "block h-full rounded-full",
                i === 0 ? "bg-viz-1" : "bg-viz-seq-2",
              )}
              style={{ width: `${(it.count / max) * 100}%` }}
            />
          </span>
          <span className="w-7 shrink-0 text-right text-tag font-medium text-ink-12 tabular-nums">
            {fmt(it.count)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Mini columns per year for the strip; the latest year is viz-1, year labels below. */
export function MiniColumns({
  values,
  years,
}: {
  values: number[];
  years: number[];
}) {
  const max = Math.max(1, ...values);
  const last = values.length - 1;
  return (
    <div className="flex flex-col gap-1">
      <div
        role="img"
        aria-label={years.map((y, i) => `${y}: ${values[i]}`).join(", ")}
        className="flex h-12 items-end gap-1"
      >
        {values.map((v, i) => (
          <span
            key={years[i]}
            className={cn(
              "min-w-0 flex-1 rounded-t-[2px]",
              v === 0
                ? "bg-viz-track"
                : i === last
                  ? "bg-viz-1"
                  : "bg-viz-seq-2",
            )}
            style={{ height: v === 0 ? 2 : `${Math.max(6, (v / max) * 100)}%` }}
          />
        ))}
      </div>
      <div className="flex gap-1">
        {years.map((y) => (
          <span
            key={y}
            className="min-w-0 flex-1 text-center text-[10px] leading-3 text-ink-10 tabular-nums"
          >
            {String(y).slice(2)}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * TA per year, two series side by side: all theses (viz-1) and those on the topic in
 * context (viz-2). Numbers sit on top of every non-zero column.
 */
export function YearColumns({
  years,
  all,
  topic,
  allLabel,
  topicLabel,
}: {
  years: number[];
  all: number[];
  topic: number[] | null;
  allLabel: string;
  topicLabel: string;
}) {
  const HEIGHT = 120;
  const max = Math.max(1, ...all);
  return (
    <div className="flex flex-col gap-3">
      {topic && (
        <Legend
          items={[
            { label: allLabel, className: "bg-viz-1" },
            { label: topicLabel, className: "bg-viz-2" },
          ]}
        />
      )}
      <div className="flex items-end gap-2 border-b-[0.5px] border-line sm:gap-3">
        {years.map((y, i) => (
          <div
            key={y}
            role="img"
            aria-label={
              topic
                ? `${y}: ${allLabel} ${all[i]}, ${topicLabel} ${topic[i]}`
                : `${y}: ${all[i]} TA`
            }
            className="flex min-w-0 flex-1 items-end justify-center gap-1"
            style={{ height: HEIGHT + 20 }}
          >
            {[
              { v: all[i], cls: "bg-viz-1" },
              ...(topic ? [{ v: topic[i], cls: "bg-viz-2" }] : []),
            ].map((bar) => (
              <span
                key={bar.cls}
                className="flex w-full max-w-7 flex-col items-center justify-end gap-1"
              >
                <span className="text-tag font-medium text-ink-12 tabular-nums">
                  {bar.v || ""}
                </span>
                <span
                  className={cn("w-full rounded-t-sm", bar.cls)}
                  style={{
                    height: bar.v ? Math.max(3, (bar.v / max) * HEIGHT) : 0,
                  }}
                />
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="flex gap-2 sm:gap-3">
        {years.map((y) => (
          <span
            key={y}
            className="min-w-0 flex-1 text-center text-tag text-ink-10 tabular-nums"
          >
            {y}
          </span>
        ))}
      </div>
    </div>
  );
}

const CELL: Record<SeqLevel, string> = {
  0: "bg-viz-track text-ink-9",
  1: "bg-viz-seq-1 text-viz-seq-ink-1",
  2: "bg-viz-seq-2 text-viz-seq-ink-2",
  3: "bg-viz-seq-3 text-viz-seq-ink-3",
  4: "bg-viz-seq-4 text-viz-seq-ink-4",
};

/** Topic × year, 22px cells with their number, a legend of the four ramp steps. */
export function TopicHeatmap({ heatmap }: { heatmap: Heatmap }) {
  const rows = heatmap.other ? [...heatmap.rows, heatmap.other] : heatmap.rows;
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-[3px] text-tag tabular-nums">
          <thead>
            <tr>
              <th className="sr-only">Topik</th>
              {heatmap.years.map((y) => (
                <th
                  key={y}
                  scope="col"
                  className="w-[22px] text-center font-normal text-ink-10"
                >
                  {String(y).slice(2)}
                </th>
              ))}
              <th className="pl-2 text-right font-normal text-ink-10">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <th
                  scope="row"
                  className="max-w-44 truncate pr-2 text-left text-meta font-normal text-ink-11 sm:max-w-64"
                  title={r.label}
                >
                  {r.label}
                </th>
                {r.cells.map((c) => (
                  <td
                    key={c.year}
                    title={`${r.label}, ${c.year}: ${c.count} TA`}
                    className={cn(
                      "size-[22px] rounded-[4px] text-center font-medium",
                      CELL[c.level],
                    )}
                  >
                    {c.count}
                  </td>
                ))}
                <td className="pl-2 text-right font-medium text-ink-12">
                  {r.total}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-tag text-ink-10">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-viz-track" />0
        </span>
        {SEQ_LEGEND.map((s) => (
          <span key={s.level} className="flex items-center gap-1.5">
            <span className={cn("size-2.5 rounded-[3px]", CELL[s.level])} />
            {s.label}
          </span>
        ))}
        <span>TA per tahun</span>
      </div>
    </div>
  );
}
