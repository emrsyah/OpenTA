/**
 * Bounded result metrics (akurasi, F1, …) read from key figures, for the insight strip
 * and "Posisi di topik". Values mix scales ("92%" → 92, "0.89"), so each is turned into
 * a 0–1 fraction with the report builder's toFraction; a paper counts once per metric
 * with its best value. Pure: rows in, numbers out.
 */
import { formatMetric, median, toFraction } from "../report/build";

/**
 * Labels and display units. Mirrors BOUNDED_METRICS in src/lib/research/report/build.ts,
 * which is not exported (that module belongs to the Beranda report).
 */
export const BOUNDED = {
  F1: { label: "F1", unit: "fraction" },
  akurasi: { label: "Akurasi", unit: "percent" },
  presisi: { label: "Presisi", unit: "percent" },
  recall: { label: "Recall", unit: "percent" },
  AUC: { label: "AUC", unit: "fraction" },
} as const;

export type BoundedMetric = keyof typeof BOUNDED;
export const BOUNDED_METRICS = Object.keys(BOUNDED) as BoundedMetric[];

export function isBounded(metric: string): metric is BoundedMetric {
  return metric in BOUNDED;
}

export interface MetricRow {
  paperId: number;
  metric: string;
  value: number;
  display: string;
}

/** Best fraction per paper for one metric. */
export function bestPerPaper(
  rows: MetricRow[],
  metric: BoundedMetric,
): Map<number, number> {
  const best = new Map<number, number>();
  for (const r of rows) {
    if (r.metric !== metric) continue;
    const v = toFraction(r);
    if (v === null) continue;
    const prev = best.get(r.paperId);
    if (prev === undefined || v > prev) best.set(r.paperId, v);
  }
  return best;
}

export function formatFraction(metric: BoundedMetric, v: number): string {
  return formatMetric(v, BOUNDED[metric].unit);
}

/** The metric most papers report, with its median; null when fewer than `min` do. */
export function mostReported(
  rows: MetricRow[],
  min = 3,
): {
  metric: BoundedMetric;
  label: string;
  papers: number;
  median: string;
} | null {
  let top: { metric: BoundedMetric; values: number[] } | null = null;
  for (const m of BOUNDED_METRICS) {
    const values = [...bestPerPaper(rows, m).values()];
    if (!top || values.length > top.values.length) top = { metric: m, values };
  }
  if (!top || top.values.length < min) return null;
  return {
    metric: top.metric,
    label: BOUNDED[top.metric].label,
    papers: top.values.length,
    median: formatFraction(top.metric, median(top.values)),
  };
}

/** Fewest theses (this one included) for a position chart to mean anything. */
export const MIN_PEERS = 5;

export interface TopicPosition {
  metric: BoundedMetric;
  label: string;
  unit: "percent" | "fraction";
  /** Every paper's best value on the topic, this one included, ascending. */
  values: number[];
  self: number;
  median: number;
  /** How many papers on the topic report a lower value. */
  below: number;
}

/**
 * Where one thesis's reported metric sits among theses on the same closest topic.
 * Picks the first metric (F1, akurasi, …) the thesis reports that enough peers report
 * too; null when there is none.
 */
export function topicPosition(
  rows: MetricRow[],
  selfId: number,
): TopicPosition | null {
  for (const m of BOUNDED_METRICS) {
    const best = bestPerPaper(rows, m);
    const self = best.get(selfId);
    if (self === undefined || best.size < MIN_PEERS) continue;
    const values = [...best.values()].sort((a, b) => a - b);
    return {
      metric: m,
      label: BOUNDED[m].label,
      unit: BOUNDED[m].unit,
      values,
      self,
      median: median(values),
      below: values.filter((v) => v < self).length,
    };
  }
  return null;
}
