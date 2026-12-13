/**
 * Pure counting over a lecturer's theses (or a set of relevant theses): years, methods,
 * research types, and the topic × year heatmap. No I/O.
 */
import { RESEARCH_TYPE_LABEL } from "../enrich";
import { normaliseMethod } from "../report/build";

export interface CountRow {
  label: string;
  count: number;
}

/** Every year from `from` to `to`, inclusive. */
export function yearSpan(from: number, to: number): number[] {
  if (to < from) return [];
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

/** Counts per year, aligned with `years`; items outside the span are ignored. */
export function countByYear(
  items: Array<{ year: number | null }>,
  years: number[],
): number[] {
  const index = new Map(years.map((y, i) => [y, i]));
  const out = years.map(() => 0);
  for (const it of items) {
    const i = it.year === null ? undefined : index.get(it.year);
    if (i !== undefined) out[i]++;
  }
  return out;
}

/**
 * Methods named across theses, normalised ("Support Vector Machine (SVM)" and "SVM"
 * are one), counted once per thesis. Label = the normalised label.
 */
export function topMethods(
  methodLists: Array<readonly string[]>,
  limit: number,
): CountRow[] {
  const counts = new Map<string, CountRow>();
  for (const list of methodLists) {
    const seen = new Set<string>();
    for (const raw of list) {
      const m = normaliseMethod(raw);
      if (!m || seen.has(m.key)) continue;
      seen.add(m.key);
      const row = counts.get(m.key);
      if (row) row.count++;
      else counts.set(m.key, { label: m.label, count: 1 });
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "id"))
    .slice(0, limit);
}

/**
 * Raw method counts already grouped by SQL (one row per spelling) → merged and
 * normalised. Each spelling's count is a number of theses, and a thesis rarely names
 * the same method twice, so summing spellings is close; it can only overcount when one
 * thesis lists two spellings of one method.
 */
export function mergeMethodCounts(
  rows: Array<{ method: string; count: number }>,
  limit: number,
): CountRow[] {
  const merged = new Map<string, CountRow>();
  for (const r of rows) {
    const m = normaliseMethod(r.method);
    if (!m) continue;
    const row = merged.get(m.key);
    if (row) row.count += r.count;
    else merged.set(m.key, { label: m.label, count: r.count });
  }
  return [...merged.values()]
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "id"))
    .slice(0, limit);
}

export function researchTypeCounts(types: Array<string | null>): CountRow[] {
  const counts = new Map<string, number>();
  for (const t of types) {
    if (!t) continue;
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return [...counts]
    .map(([key, count]) => ({
      label:
        RESEARCH_TYPE_LABEL[key as keyof typeof RESEARCH_TYPE_LABEL] ?? key,
      count,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "id"));
}

// ── Heatmap ──────────────────────────────────────────────────────────

/** Sequential ramp step (DESIGN.md 2.1): 0 is its own state, then 1–2, 3–5, 6–9, 10+. */
export type SeqLevel = 0 | 1 | 2 | 3 | 4;

export function seqLevel(count: number): SeqLevel {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 9) return 3;
  return 4;
}

export const SEQ_LEGEND: Array<{ level: Exclude<SeqLevel, 0>; label: string }> =
  [
    { level: 1, label: "1–2" },
    { level: 2, label: "3–5" },
    { level: 3, label: "6–9" },
    { level: 4, label: "10+" },
  ];

export interface HeatmapRow {
  key: string;
  label: string;
  total: number;
  cells: Array<{ year: number; count: number; level: SeqLevel }>;
}

export interface Heatmap {
  years: number[];
  rows: HeatmapRow[];
  /** Theses folded into "Topik lain" (null when nothing was folded). */
  other: HeatmapRow | null;
  /** Theses with no topic tag; not drawn. */
  untagged: number;
}

function toRow(
  key: string,
  label: string,
  counts: number[],
  years: number[],
): HeatmapRow {
  return {
    key,
    label,
    total: counts.reduce((a, b) => a + b, 0),
    cells: years.map((year, i) => ({
      year,
      count: counts[i],
      level: seqLevel(counts[i]),
    })),
  };
}

/**
 * Topic × year counts. The `maxRows` topics with most theses get their own row (ties by
 * label); the rest fold into one "Topik lain" row so the grid never grows past it.
 */
export function topicYearHeatmap(
  theses: Array<{
    year: number | null;
    topicId: string | null;
    topicLabel: string | null;
  }>,
  years: number[],
  maxRows: number,
): Heatmap {
  const byTopic = new Map<string, { label: string; items: typeof theses }>();
  let untagged = 0;
  for (const t of theses) {
    if (!t.topicId) {
      untagged++;
      continue;
    }
    const entry = byTopic.get(t.topicId);
    if (entry) entry.items.push(t);
    else
      byTopic.set(t.topicId, { label: t.topicLabel ?? t.topicId, items: [t] });
  }
  const sorted = [...byTopic]
    .map(([key, v]) => ({
      key,
      label: v.label,
      counts: countByYear(v.items, years),
    }))
    .map((r) => ({ ...r, total: r.counts.reduce((a, b) => a + b, 0) }))
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, "id"));
  const shown = sorted.slice(0, maxRows);
  const rest = sorted.slice(maxRows);
  const other = rest.length
    ? toRow(
        "lainnya",
        `Topik lain (${rest.length})`,
        years.map((_, i) => rest.reduce((sum, r) => sum + r.counts[i], 0)),
        years,
      )
    : null;
  return {
    years,
    rows: shown.map((r) => toRow(r.key, r.label, r.counts, years)),
    other,
    untagged,
  };
}
