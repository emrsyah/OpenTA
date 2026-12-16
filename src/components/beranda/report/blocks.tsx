"use client";

/**
 * Report blocks (DESIGN.md "Laporan jawaban", "Kartu chart"). Every number comes from the
 * report (SQL over the screened paper set); nothing here is computed from the prose.
 * Charts are plain HTML/CSS on the viz-* tokens: small, theme-aware, no chart library.
 */
import Link from "next/link";
import { Fragment, memo, type ReactNode, useId, useState } from "react";
import {
  ArrowBendDownRightIcon,
  ArrowRightIcon,
  ChartBarIcon,
  TableIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { formatMetric } from "@/lib/research/report/build";
import type {
  Report,
  ReportPaper,
  TABLE_COLUMNS,
} from "@/lib/research/report/schema";
import { cn } from "@/lib/utils";
import { citeLabel } from "./citations";

const ID = "id-ID";
const fmt = (n: number) => n.toLocaleString(ID);

// ── Shared ───────────────────────────────────────────────────────────

/** Chart card with the "Tabel" toggle: every chart has a table view (DESIGN.md 2.1). */
export function ChartCard({
  title,
  description,
  chart,
  table,
  action,
  className,
}: {
  title: string;
  description: ReactNode;
  chart: ReactNode;
  table: ReactNode;
  /** Controls next to the "Tabel" toggle (a generated page's slicers). */
  action?: ReactNode;
  className?: string;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Card className={cn("@container min-w-0", className)}>
      <CardHeader>
        <CardTitle className="text-row">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction className="flex items-center gap-1">
          {action}
          <Button
            variant="ghost"
            size="xs"
            aria-pressed={asTable}
            onClick={() => setAsTable((v) => !v)}
          >
            {asTable ? <ChartBarIcon /> : <TableIcon />}
            {asTable ? "Chart" : "Tabel"}
          </Button>
        </CardAction>
      </CardHeader>
      {asTable ? table : chart}
    </Card>
  );
}

export function DataTable({
  head,
  rows,
}: {
  head: string[];
  rows: Array<Array<ReactNode>>;
}) {
  return (
    <table className="w-full text-meta tabular-nums">
      <thead>
        <tr className="border-b-[0.5px] border-line text-left">
          {head.map((h) => (
            <th key={h} className="py-2 pr-3 font-medium text-ink-12">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static rows of one report
          <tr key={i} className="border-b-[0.5px] border-line last:border-0">
            {r.map((c, j) => (
              <td
                key={head[j]}
                className={cn("py-2 pr-3", j ? "text-ink-11" : "text-ink-12")}
              >
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ── Key figures ──────────────────────────────────────────────────────

export const KeyFigures = memo(function KeyFigures({
  figures,
  detail,
}: {
  figures: Report["figures"];
  /** What a figure was counted from; makes the number open a popover. */
  detail?: (figure: Report["figures"][number]) => ReactNode | null;
}) {
  if (!figures.length) return null;
  return (
    <Card className="grid grid-cols-2 gap-0 p-0 @xl:grid-cols-4">
      {figures.map((f, i) => (
        <div
          key={f.label}
          className={cn(
            "flex min-w-0 flex-col gap-0.5 px-5 py-4",
            i % 2 === 1 && "border-l-[0.5px] border-line",
            i >= 2 && "border-t-[0.5px] border-line @xl:border-t-0",
            i >= 1 && "@xl:border-l-[0.5px]",
          )}
        >
          <FigureValue value={f.value} detail={detail?.(f) ?? null} />
          <span
            className="line-clamp-2 text-meta font-medium text-ink-11"
            title={f.label}
          >
            {f.label}
          </span>
          <span className="text-tag text-ink-10">{f.note}</span>
        </div>
      ))}
    </Card>
  );
});

function FigureValue({ value, detail }: { value: string; detail: ReactNode }) {
  if (!detail)
    return (
      <span className="text-page font-medium text-ink-12 tabular-nums">
        {value}
      </span>
    );
  return (
    <Popover>
      <PopoverTrigger className="focus-ring -mx-1 self-start rounded-sm px-1 text-page font-medium text-ink-12 tabular-nums underline decoration-line decoration-1 underline-offset-6 transition-[text-decoration-color] duration-150 ease-snappy hover:decoration-ink-10">
        {value}
      </PopoverTrigger>
      <PopoverContent side="bottom" align="start" className="w-80">
        {detail}
      </PopoverContent>
    </Popover>
  );
}

// ── Methods: horizontal bars ─────────────────────────────────────────

export const MethodBars = memo(function MethodBars({
  methods,
  title = "Metode yang dipakai",
  description = "Jumlah paper; satu paper bisa lebih dari satu metode",
  focus = null,
  onFocus,
}: {
  methods: NonNullable<Report["methods"]>;
  title?: string;
  description?: ReactNode;
  /** The highlighted method's label; the other bars fade. */
  focus?: string | null;
  /** Makes each bar a toggle that highlights its method across the page. */
  onFocus?: (label: string) => void;
}) {
  const max = Math.max(...methods.items.map((m) => m.count));
  const row = (m: { label: string; count: number }) => (
    <>
      <span
        className="w-31 shrink-0 truncate text-meta text-ink-11"
        title={m.label}
      >
        {m.label}
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <span
          className="h-3.5 origin-left rounded-r-sm bg-viz-1 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-300 motion-safe:ease-snappy"
          style={{ width: `${(m.count / max) * 85}%` }}
        />
        <span className="text-meta font-medium text-ink-12 tabular-nums">
          {m.count}
        </span>
      </span>
    </>
  );
  return (
    <ChartCard
      title={title}
      description={description}
      chart={
        <ul className="flex flex-col gap-2.5">
          {methods.items.map((m) => (
            <li
              key={m.label}
              className={cn(
                "transition-opacity duration-150 ease-snappy",
                focus && focus !== m.label && "opacity-40",
              )}
            >
              {onFocus ? (
                <button
                  type="button"
                  aria-pressed={focus === m.label}
                  title={
                    focus === m.label
                      ? "Hapus sorotan"
                      : `Sorot ${m.label} di seluruh jawaban`
                  }
                  onClick={() => onFocus(m.label)}
                  className="focus-ring -mx-1 flex w-[calc(100%+0.5rem)] items-center gap-3 rounded-sm px-1 py-0.5 text-left transition-[background-color] duration-150 ease-snappy hover:bg-well aria-pressed:bg-well max-md:min-h-11"
                >
                  {row(m)}
                </button>
              ) : (
                <span className="flex items-center gap-3">{row(m)}</span>
              )}
            </li>
          ))}
        </ul>
      }
      table={
        <DataTable
          head={["Metode", "Paper"]}
          rows={methods.items.map((m) => [m.label, m.count])}
        />
      }
    />
  );
});

// ── Trend: stacked columns ───────────────────────────────────────────

export function Legend({
  items,
}: {
  items: Array<{ label: string; className: string }>;
}) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1">
      {items.map((it) => (
        <span
          key={it.label}
          className="flex items-center gap-1.5 text-tag text-ink-11"
        >
          <span className={cn("size-2.5 rounded-[3px]", it.className)} />
          {it.label}
        </span>
      ))}
    </div>
  );
}

export const TrendColumns = memo(function TrendColumns({
  trend,
  title = "Tren per tahun",
  description,
  action,
  year = null,
  onYear,
}: {
  trend: NonNullable<Report["trend"]>;
  title?: string;
  description?: ReactNode;
  action?: ReactNode;
  /** The highlighted year; the other columns fade. */
  year?: number | null;
  /** Makes each column a toggle that highlights its year across the page. */
  onYear?: (year: number) => void;
}) {
  const max = Math.max(1, ...trend.years.map((y) => y.a + y.b));
  const HEIGHT = 120;
  // No series B: one series, all papers per year.
  const split = trend.seriesB !== "";
  return (
    <ChartCard
      title={title}
      description={
        description ??
        (split
          ? `Paper per tahun, ${trend.seriesA.charAt(0).toLowerCase()}${trend.seriesA.slice(1)} dibanding yang lain`
          : "Jumlah paper per tahun")
      }
      action={action}
      chart={
        <div className="flex flex-col gap-3">
          {split && (
            <Legend
              items={[
                { label: trend.seriesA, className: "bg-viz-1" },
                { label: trend.seriesB, className: "bg-viz-2" },
              ]}
            />
          )}
          <div className="flex items-end gap-1 border-b-[0.5px] border-line @md:gap-2">
            {trend.years.map((y) => {
              const total = y.a + y.b;
              const Column = onYear && total ? "button" : "div";
              return (
                <Column
                  key={y.year}
                  {...(Column === "button"
                    ? {
                        type: "button" as const,
                        "aria-pressed": year === y.year,
                        title:
                          year === y.year
                            ? "Hapus sorotan tahun"
                            : `Sorot paper tahun ${y.year}`,
                        onClick: () => onYear?.(y.year),
                      }
                    : {})}
                  className={cn(
                    "flex min-w-0 flex-1 flex-col items-center justify-end gap-1 rounded-t-sm transition-[opacity,background-color] duration-150 ease-snappy",
                    Column === "button" &&
                      "focus-ring hover:bg-well aria-pressed:bg-well",
                    year !== null && year !== y.year && "opacity-40",
                  )}
                  style={{ height: HEIGHT + 20 }}
                >
                  <span className="text-tag font-medium text-ink-12 tabular-nums">
                    {total || ""}
                  </span>
                  <div
                    className="flex w-full max-w-9 flex-col gap-0.5 motion-safe:transition-[height] motion-safe:duration-300 motion-safe:ease-snappy"
                    style={{ height: (total / max) * HEIGHT }}
                    role="img"
                    aria-label={
                      split
                        ? `${y.year}: ${trend.seriesA} ${y.a}, ${trend.seriesB} ${y.b}`
                        : `${y.year}: ${y.a} paper`
                    }
                  >
                    {y.a > 0 && (
                      <span
                        className="w-full rounded-t-sm bg-viz-1 motion-safe:transition-[flex-grow] motion-safe:duration-300 motion-safe:ease-snappy"
                        style={{ flexGrow: y.a }}
                      />
                    )}
                    {y.b > 0 && (
                      <span
                        className={cn(
                          "w-full bg-viz-2 motion-safe:transition-[flex-grow] motion-safe:duration-300 motion-safe:ease-snappy",
                          y.a === 0 && "rounded-t-sm",
                        )}
                        style={{ flexGrow: y.b }}
                      />
                    )}
                  </div>
                </Column>
              );
            })}
          </div>
          <div className="flex gap-1 @md:gap-2">
            {trend.years.map((y, i) => {
              const crowded = trend.years.length > 7;
              // Narrow cards with many years: short labels, and every other one past 12.
              const skip =
                trend.years.length > 12 &&
                i % 2 === 1 &&
                i !== trend.years.length - 1 &&
                year !== y.year;
              return (
                <span
                  key={y.year}
                  className={cn(
                    "min-w-0 flex-1 text-center text-tag whitespace-nowrap tabular-nums",
                    year === y.year ? "font-medium text-ink-12" : "text-ink-10",
                  )}
                >
                  {crowded ? (
                    <>
                      <span
                        className={cn("@lg:hidden", skip && "invisible")}
                        aria-hidden
                      >
                        {`'${String(y.year).slice(2)}`}
                      </span>
                      <span className="sr-only @lg:not-sr-only">{y.year}</span>
                    </>
                  ) : (
                    y.year
                  )}
                </span>
              );
            })}
          </div>
        </div>
      }
      table={
        <DataTable
          head={
            split ? ["Tahun", trend.seriesA, trend.seriesB] : ["Tahun", "Paper"]
          }
          rows={trend.years.map((y) =>
            split ? [y.year, y.a, y.b] : [y.year, y.a],
          )}
        />
      }
    />
  );
});

// ── Metric: dot plot per method ──────────────────────────────────────

function domain(values: number[]): [number, number] {
  let lo = Math.floor(Math.min(...values) * 10) / 10;
  let hi = Math.ceil(Math.max(...values) * 10) / 10;
  if (hi - lo < 0.2) {
    lo = Math.max(0, hi - 0.2);
    hi = Math.min(1, lo + 0.2);
  }
  return [lo, Math.min(1, hi)];
}

export const MetricDotPlot = memo(function MetricDotPlot({
  metric,
  highlight = null,
  action,
}: {
  metric: NonNullable<Report["metric"]>;
  /** A method label whose row stays in full colour while the others fade. */
  highlight?: string | null;
  action?: ReactNode;
}) {
  const [lo, hi] = domain(metric.rows.flatMap((r) => r.values));
  const x = (v: number) => `${((v - lo) / (hi - lo || 1)) * 100}%`;
  const ticks = [lo, (lo + hi) / 2, hi];
  const tick = (v: number) =>
    metric.unit === "percent"
      ? `${Math.round(v * 100)}%`
      : v.toLocaleString(ID, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
  return (
    <ChartCard
      title={`${metric.label} yang dilaporkan, per metode`}
      description={`${metric.papers} paper melaporkan ${metric.label.toLowerCase()}. Tiap titik satu paper; garis tegak = median.`}
      action={action}
      chart={
        // Narrow cards put the method and median above a full-width track.
        <div className="flex flex-col">
          {metric.rows.map((r) => (
            <div
              key={r.method}
              className={cn(
                "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-b-[0.5px] border-line pt-2 transition-opacity duration-150 ease-snappy @md:grid-cols-[7.75rem_minmax(0,1fr)_3.5rem] @md:pt-0",
                highlight && highlight !== r.method && "opacity-40",
              )}
            >
              <span className="truncate text-meta text-ink-11" title={r.method}>
                {r.method}
              </span>
              <span className="text-right text-meta font-medium text-ink-12 tabular-nums @md:order-last">
                {formatMetric(r.median, metric.unit)}
              </span>
              <div
                className="relative col-span-2 mx-1.5 h-8 @md:col-span-1 @md:h-10"
                role="img"
                aria-label={`${r.method}: ${r.values.map((v) => formatMetric(v, metric.unit)).join(", ")}, median ${formatMetric(r.median, metric.unit)}`}
              >
                <span className="absolute inset-x-0 top-1/2 h-px bg-viz-track" />
                {r.values.map((v, i) => (
                  <span
                    // biome-ignore lint/suspicious/noArrayIndexKey: points of one row never reorder
                    key={i}
                    className="absolute top-1/2 size-2.5 -translate-1/2 rounded-full bg-viz-1 ring-2 ring-raised motion-safe:transition-[left] motion-safe:duration-300 motion-safe:ease-snappy"
                    style={{ left: x(v) }}
                  />
                ))}
                <span
                  className="absolute top-1/2 h-5 w-0.5 -translate-1/2 rounded-full bg-ink-12"
                  style={{ left: x(r.median) }}
                />
              </div>
            </div>
          ))}
          <div className="grid grid-cols-[minmax(0,1fr)] gap-x-3 @md:grid-cols-[7.75rem_minmax(0,1fr)_3.5rem]">
            <span className="hidden @md:block" />
            <div className="relative mx-1.5 h-6">
              {ticks.map((t, i) => (
                <span
                  key={t}
                  className={cn(
                    "absolute top-1.5 text-tag whitespace-nowrap text-ink-10 tabular-nums",
                    i === 0
                      ? "-translate-x-1.5"
                      : i === 2
                        ? "-translate-x-[calc(100%-0.375rem)]"
                        : "-translate-x-1/2",
                  )}
                  style={{ left: x(t) }}
                >
                  {tick(t)}
                </span>
              ))}
            </div>
          </div>
        </div>
      }
      table={
        <DataTable
          head={["Metode", "Paper", "Median", "Rentang"]}
          rows={metric.rows.map((r) => [
            r.method,
            r.values.length,
            formatMetric(r.median, metric.unit),
            `${formatMetric(Math.min(...r.values), metric.unit)} – ${formatMetric(Math.max(...r.values), metric.unit)}`,
          ])}
        />
      }
    />
  );
});

// ── Comparison table ─────────────────────────────────────────────────

function QuoteCell({ display, quote }: { display: string; quote: string }) {
  return (
    <Popover>
      <PopoverTrigger className="focus-ring -mx-1 rounded-sm px-1 text-meta font-medium text-ink-12 tabular-nums underline decoration-line decoration-1 underline-offset-4 hover:decoration-ink-10">
        {display}
      </PopoverTrigger>
      <PopoverContent side="top">
        <p className="text-tag font-medium text-ink-10">Kutipan dari abstrak</p>
        <p className="border-l-2 border-line pl-3 text-meta text-ink-11">
          {quote}
        </p>
      </PopoverContent>
    </Popover>
  );
}

type TableColumn = (typeof TABLE_COLUMNS)[number];
const DEFAULT_COLUMNS: TableColumn[] = ["methods", "data", "metric", "year"];

export const ComparisonTable = memo(function ComparisonTable({
  table,
  papers,
  relevant,
  title = "Tabel perbandingan",
  columns = DEFAULT_COLUMNS,
  dim,
  active = null,
  selection,
  action,
  footer,
}: {
  table: NonNullable<Report["table"]>;
  papers: ReportPaper[];
  relevant: number;
  title?: string;
  columns?: TableColumn[];
  /** Rows to fade (e.g. papers without the highlighted method). */
  dim?: (n: number) => boolean;
  /** The paper a citation points at: its row is marked. */
  active?: number | null;
  /** Adds a checkbox per row. */
  selection?: { selected: ReadonlySet<number>; toggle: (n: number) => void };
  action?: ReactNode;
  /** Replaces the note under the table (e.g. what to do with the chosen rows). */
  footer?: ReactNode;
}) {
  const byN = new Map(papers.map((p) => [p.n, p]));
  const label: Record<TableColumn, string> = {
    methods: "Metode",
    data: "Data",
    metric: table.metricLabel ?? "Hasil",
    year: "Tahun",
    findings: "Temuan",
  };
  const head = ["Paper", ...columns.map((c) => label[c])];
  const pick = selection ? 1 : 0;
  const cell = (
    c: TableColumn,
    r: (typeof table.rows)[number],
    year: number | null,
  ) => {
    switch (c) {
      case "methods":
        return (
          <span className="text-ink-11">{r.methods.join(", ") || "–"}</span>
        );
      case "data":
        return (
          <span
            className="line-clamp-2 text-ink-11"
            title={r.data ?? undefined}
          >
            {r.data ?? "–"}
          </span>
        );
      case "metric":
        return r.metric ? (
          <QuoteCell {...r.metric} />
        ) : (
          <span className="text-ink-10">–</span>
        );
      case "year":
        return <span className="text-ink-11 tabular-nums">{year ?? "–"}</span>;
      case "findings":
        return (
          <span
            className="line-clamp-3 text-ink-11"
            title={r.findings ?? undefined}
          >
            {r.findings ?? "–"}
          </span>
        );
    }
  };
  return (
    <Card className="@container gap-3 px-0 pb-4">
      <CardHeader className="px-5">
        <CardTitle className="text-row">{title}</CardTitle>
        <CardDescription>
          {table.rows.length} dari {fmt(relevant)} paper
        </CardDescription>
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      {/* Narrow cards: one stacked row per paper instead of a table to scroll sideways. */}
      <ul className="border-t-[0.5px] border-line @xl:hidden">
        {table.rows.map((r) => {
          const p = byN.get(r.n);
          if (!p) return null;
          return (
            <li
              key={r.n}
              data-paper={r.n}
              aria-current={active === r.n || undefined}
              className={cn(
                "flex scroll-mt-32 gap-3 border-b-[0.5px] border-line px-5 py-3 transition-opacity duration-150 ease-snappy",
                "shadow-[inset_2px_0_0_transparent] aria-current:bg-well aria-current:shadow-[inset_2px_0_0_var(--color-ink-12)]",
                selection?.selected.has(r.n)
                  ? "bg-well"
                  : active !== r.n && dim?.(r.n) && "opacity-40",
              )}
            >
              {selection && (
                <span className="-my-2.5 -ml-3 grid size-11 shrink-0 place-content-center">
                  <Checkbox
                    checked={selection.selected.has(r.n)}
                    onCheckedChange={() => selection.toggle(r.n)}
                    aria-label={`Pilih ${p.title}`}
                  />
                </span>
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex flex-col">
                  <p className="text-body font-medium text-ink-12">{p.title}</p>
                  <p className="text-tag text-ink-10">
                    {citeLabel({ ...p, year: null })} · {p.kind}
                  </p>
                </div>
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-meta">
                  {columns.map((c) => (
                    <Fragment key={c}>
                      <dt className="text-ink-10">{label[c]}</dt>
                      <dd className="min-w-0">{cell(c, r, p.year)}</dd>
                    </Fragment>
                  ))}
                </dl>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="hidden overflow-x-auto @xl:block">
        <table
          className={cn(
            "w-full text-meta",
            columns.length > 2 ? "min-w-170" : "min-w-120",
          )}
        >
          <thead>
            <tr className="h-9 border-y-[0.5px] border-line text-left">
              {pick ? (
                <th className="w-9 pl-5">
                  <span className="sr-only">Pilih</span>
                </th>
              ) : null}
              {head.map((h, i) => (
                <th
                  key={h}
                  className={cn(
                    "font-medium text-ink-12",
                    i === 0 ? (pick ? "pr-3 pl-2" : "pr-3 pl-5") : "pr-3",
                    i === head.length - 1 && "pr-5",
                  )}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r) => {
              const p = byN.get(r.n);
              if (!p) return null;
              return (
                <tr
                  key={r.n}
                  data-paper={r.n}
                  aria-current={active === r.n || undefined}
                  className={cn(
                    "border-b-[0.5px] border-line align-top transition-opacity duration-150 ease-snappy",
                    "scroll-mt-32 shadow-[inset_2px_0_0_transparent] aria-current:bg-well aria-current:shadow-[inset_2px_0_0_var(--color-ink-12)]",
                    selection?.selected.has(r.n)
                      ? "bg-well"
                      : active !== r.n && dim?.(r.n) && "opacity-40",
                  )}
                >
                  {selection && (
                    <td className="py-3 pl-5">
                      <Checkbox
                        checked={selection.selected.has(r.n)}
                        onCheckedChange={() => selection.toggle(r.n)}
                        aria-label={`Pilih ${p.title}`}
                      />
                    </td>
                  )}
                  <td
                    className={cn(
                      "w-[38%] py-2.5 pr-3",
                      selection ? "pl-2" : "pl-5",
                    )}
                  >
                    <p className="line-clamp-2 text-body font-medium text-ink-12">
                      {p.title}
                    </p>
                    <p className="text-tag text-ink-10">
                      {citeLabel({ ...p, year: null })} · {p.kind}
                    </p>
                  </td>
                  {columns.map((c, i) => (
                    <td
                      key={c}
                      className={cn(
                        "py-2.5 pr-3",
                        i === columns.length - 1 && "pr-5",
                      )}
                    >
                      {cell(c, r, p.year)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {footer ?? (
        <p className="px-5 text-tag text-ink-10">
          Kolom diisi dari abstrak
          {columns.includes("metric")
            ? "; klik angka untuk melihat kutipannya."
            : "."}
        </p>
      )}
    </Card>
  );
});

// ── People and research types ────────────────────────────────────────

export function initials(name: string) {
  const words = name
    .replace(/[,.]/g, " ")
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w));
  return ((words[0]?.[0] ?? "") + (words[1]?.[0] ?? "")).toUpperCase();
}

export const SupervisorsCard = memo(function SupervisorsCard({
  supervisors,
  relevant,
}: {
  supervisors: NonNullable<Report["supervisors"]>;
  relevant: number;
}) {
  const max = Math.max(...supervisors.map((s) => s.count));
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="text-row">
          Dosen yang sering membimbing topik ini
        </CardTitle>
        <CardDescription>Dari {fmt(relevant)} paper relevan</CardDescription>
      </CardHeader>
      <ul className="flex flex-col gap-3">
        {supervisors.map((s) => (
          <li key={s.name} className="flex items-center gap-3">
            <span className="grid size-7.5 shrink-0 place-content-center rounded-full bg-well text-tag font-medium text-ink-11">
              {initials(s.name)}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <Link
                href={`/dosen/${encodeURIComponent(s.name)}`}
                className="focus-ring truncate rounded-sm text-body font-medium text-ink-12 hover:underline"
              >
                {s.name}
              </Link>
              <span className="text-tag text-ink-10">
                {fmt(s.total)} TA dibimbing
              </span>
            </span>
            <span className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-viz-track">
              <span
                className="block h-full rounded-full bg-viz-1"
                style={{ width: `${(s.count / max) * 100}%` }}
              />
            </span>
            <span className="w-11 shrink-0 text-right text-meta font-medium text-ink-12 tabular-nums">
              {s.count} TA
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
});

export const ResearchTypesCard = memo(function ResearchTypesCard({
  types,
}: {
  types: NonNullable<Report["researchTypes"]>;
}) {
  const max = Math.max(...types.map((t) => t.count));
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="text-row">Jenis penelitian</CardTitle>
        <CardDescription>Jumlah paper</CardDescription>
      </CardHeader>
      <ul className="flex flex-col gap-3">
        {types.map((t) => (
          <li key={t.label} className="flex flex-col gap-1.5">
            <span className="flex justify-between gap-3 text-meta">
              <span className="truncate text-ink-11">{t.label}</span>
              <span className="font-medium text-ink-12 tabular-nums">
                {t.count}
              </span>
            </span>
            <span className="h-1.5 overflow-hidden rounded-full bg-viz-track">
              <span
                className="block h-full rounded-full bg-viz-1"
                style={{ width: `${(t.count / max) * 100}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
});

// ── Papers and quotes (composed answers) ─────────────────────────────

/** A few papers the answer points to, each with its own finding sentence. */
export const PaperCards = memo(function PaperCards({
  title,
  items,
  papers,
  dim,
  active = null,
  onDiscuss,
}: {
  title: string;
  items: Array<{ n: number; finding: string | null }>;
  papers: ReportPaper[];
  active?: number | null;
  dim?: (n: number) => boolean;
  /** Adds "Bahas paper ini" to each card. */
  onDiscuss?: (paper: ReportPaper) => void;
}) {
  const byN = new Map(papers.map((p) => [p.n, p]));
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="text-card-title font-medium text-ink-12">
        {title}
      </h2>
      <div className={cn("grid gap-3", items.length > 1 && "@xl:grid-cols-2")}>
        {items.map((it) => {
          const p = byN.get(it.n);
          if (!p) return null;
          return (
            <Card
              key={it.n}
              data-paper={it.n}
              aria-current={active === it.n || undefined}
              className={cn(
                "scroll-mt-32 gap-2 p-4 transition-[opacity,box-shadow] duration-150 ease-snappy aria-current:shadow-[0_0_0_2px_var(--color-ink-12)]",
                active !== it.n && dim?.(it.n) && "opacity-40",
              )}
            >
              <p className="flex items-start gap-2.5">
                <span className="mt-0.5 flex size-5.5 shrink-0 items-center justify-center rounded-full bg-control-selected text-tag font-medium text-ink-12 shadow-raised tabular-nums">
                  {p.n}
                </span>
                <span className="line-clamp-3 text-row font-medium text-ink-12">
                  {p.title}
                </span>
              </p>
              <p className="text-tag text-ink-10">
                {citeLabel(p)} · {p.kind}
              </p>
              {it.finding && (
                <p className="line-clamp-4 text-meta text-ink-11">
                  {it.finding}
                </p>
              )}
              {(p.accessLink || onDiscuss) && (
                <div className="-ml-2 flex flex-wrap gap-1">
                  {onDiscuss && (
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => onDiscuss(p)}
                    >
                      <ArrowBendDownRightIcon />
                      Bahas paper ini
                    </Button>
                  )}
                  {p.accessLink && (
                    <Button variant="ghost" size="xs" asChild>
                      <Link
                        href={p.accessLink}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ArrowRightIcon />
                        Buka paper
                      </Link>
                    </Button>
                  )}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </section>
  );
});

/** One paper's own finding, as it wrote it. */
export function PaperQuote({
  text,
  paper,
}: {
  text: string;
  paper: ReportPaper | undefined;
}) {
  return (
    <figure
      data-paper={paper?.n}
      className="scroll-mt-32 flex flex-col gap-2 border-l-2 border-ink-9 py-0.5 pl-4"
    >
      <blockquote className="text-read text-ink-12">{text}</blockquote>
      {paper && (
        <figcaption className="text-meta text-ink-10">
          [{paper.n}] {citeLabel(paper)}, {paper.title}
        </figcaption>
      )}
    </figure>
  );
}

// ── Research gaps ────────────────────────────────────────────────────

export const ResearchGaps = memo(function ResearchGaps({
  gaps,
  relevant,
  onExplore,
}: {
  gaps: NonNullable<Report["gaps"]>;
  relevant: number;
  onExplore: (query: string) => void;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 id={headingId} className="text-card-title font-medium text-ink-12">
          Celah riset yang bisa kamu ambil
        </h2>
        <p className="text-meta text-ink-10">
          Topik yang jarang muncul di {fmt(relevant)} paper ini, dihitung dari
          isinya
        </p>
      </div>
      <div className="grid gap-3 @2xl:grid-cols-3">
        {gaps.map((g) => (
          <Card key={g.title} className="gap-2 p-4">
            <p className="text-tag font-medium text-ink-10">
              {g.count} dari {fmt(relevant)} paper
            </p>
            <p className="text-row font-medium text-ink-12">{g.title}</p>
            <p className="flex-1 text-meta text-ink-11">{g.description}</p>
            <Button
              variant="ghost"
              size="xs"
              className="-ml-2 self-start"
              onClick={() => onExplore(g.query)}
            >
              <ArrowRightIcon />
              Telusuri topik ini
            </Button>
          </Card>
        ))}
      </div>
    </section>
  );
});
