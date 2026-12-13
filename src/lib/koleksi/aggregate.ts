/**
 * Pure views over the saved-paper list: filter, sort, and the "Isi koleksi" numbers.
 * Everything here is computed from real rows; nothing is estimated.
 */
import { normaliseMethod } from "@/lib/research/report/build";
import type { KeyFigure, KoleksiPaper } from "./types";

export type Sort = "saved" | "newest" | "title";

/**
 * Catalog titles often end in " - Dalam bentuk buku karya ilmiah" (the item's format),
 * sometimes cut short by the catalog's length limit (" - Dalam bentu").
 */
export function cleanTitle(title: string): string {
  return (
    title.replace(/\s+-\s+dalam\s+ben[a-z]*(?:\s.*)?$/i, "").trim() || title
  );
}

/** `null` collection = every saved paper. */
export function filterPapers(
  papers: KoleksiPaper[],
  collectionId: number | null,
  query: string,
): KoleksiPaper[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return papers.filter((p) => {
    if (collectionId !== null && !p.collectionIds.includes(collectionId))
      return false;
    if (!words.length) return true;
    const hay = fold(
      [
        p.title,
        p.authors.join(" "),
        p.note ?? "",
        p.methods.join(" "),
        p.year ?? "",
      ].join(" "),
    );
    return words.every((w) => hay.includes(w));
  });
}

function fold(s: string | number) {
  return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function sortPapers(papers: KoleksiPaper[], sort: Sort): KoleksiPaper[] {
  const out = [...papers];
  if (sort === "title")
    return out.sort((a, b) => a.title.localeCompare(b.title, "id"));
  if (sort === "newest")
    return out.sort(
      (a, b) =>
        (b.year ?? 0) - (a.year ?? 0) || b.savedAt.localeCompare(a.savedAt),
    );
  return out.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

const METRIC_LABEL: Record<string, string> = {
  akurasi: "Akurasi",
  presisi: "Presisi",
  recall: "Recall",
  F1: "F1",
  AUC: "AUC",
  MAPE: "MAPE",
  RMSE: "RMSE",
  MAE: "MAE",
  R2: "R²",
  ukuran_data: "Data",
  responden: "Responden",
};

/** "F1 0,89", "Data 12.000 tweet": key figures exactly as the abstract writes them. */
export function figureChips(figures: KeyFigure[], max = 3): string[] {
  const out: string[] = [];
  for (const f of figures) {
    const label = METRIC_LABEL[f.metric];
    if (!label) continue; // "lainnya" has no name to show beside the number
    const chip = `${label} ${f.display}`;
    if (!out.includes(chip)) out.push(chip);
    if (out.length === max) break;
  }
  return out;
}

/** Normalised method names of one paper ("Support Vector Machine (SVM)" → "SVM"). */
export function methodLabels(methods: string[]): string[] {
  const seen = new Map<string, string>();
  for (const raw of methods) {
    const m = normaliseMethod(raw);
    if (m && !seen.has(m.key)) seen.set(m.key, m.label);
  }
  return [...seen.values()];
}

export interface CountRow {
  label: string;
  count: number;
}

export interface Summary {
  count: number;
  years: { from: number; to: number } | null;
  supervisorCount: number;
  /** Papers per year, last 8 years with papers; series A = the most common kind. */
  trend: {
    seriesA: string;
    seriesB: string;
    years: Array<{ year: number; a: number; b: number }>;
    /** Papers older than the first column (left out of the chart, never merged in). */
    older: number;
    /** Papers with no year. */
    undated: number;
  } | null;
  methods: CountRow[];
  supervisors: CountRow[];
  withFigures: number;
}

function top(counts: Map<string, number>, n: number): CountRow[] {
  return [...counts]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "id"))
    .slice(0, n);
}

export function summarize(papers: KoleksiPaper[], topN = 5): Summary {
  const kinds = new Map<string, number>();
  // By normalised key, so "SVM" and "Support Vector Machine (SVM)" count once per paper.
  const methods = new Map<string, { label: string; count: number }>();
  const supervisors = new Map<string, number>();
  let withFigures = 0;
  for (const p of papers) {
    kinds.set(p.kind, (kinds.get(p.kind) ?? 0) + 1);
    const seen = new Set<string>();
    for (const raw of p.methods) {
      const m = normaliseMethod(raw);
      if (!m || seen.has(m.key)) continue;
      seen.add(m.key);
      const row = methods.get(m.key);
      if (row) row.count++;
      else methods.set(m.key, { label: m.label, count: 1 });
    }
    for (const s of new Set(p.supervisors))
      supervisors.set(s, (supervisors.get(s) ?? 0) + 1);
    if (figureChips(p.figures, 1).length) withFigures++;
  }
  const methodCounts = new Map(
    [...methods.values()].map((m) => [m.label, m.count] as const),
  );

  const dated = papers.filter((p) => p.year !== null);
  const yearSet = [...new Set(dated.map((p) => p.year as number))].sort(
    (a, b) => a - b,
  );
  let trend: Summary["trend"] = null;
  if (yearSet.length) {
    const last = yearSet[yearSet.length - 1];
    const first = Math.max(yearSet[0], last - 7);
    const [mainKind] = top(kinds, 1);
    const split = kinds.size > 1;
    const years = [];
    for (let y = first; y <= last; y++) {
      const inYear = dated.filter((p) => p.year === y);
      const a = split
        ? inYear.filter((p) => p.kind === mainKind.label).length
        : inYear.length;
      years.push({ year: y, a, b: inYear.length - a });
    }
    trend = {
      seriesA: split ? mainKind.label : "Paper",
      seriesB: split ? "Lainnya" : "",
      years,
      older: dated.filter((p) => (p.year as number) < first).length,
      undated: papers.length - dated.length,
    };
  }

  return {
    count: papers.length,
    years: yearSet.length
      ? { from: yearSet[0], to: yearSet[yearSet.length - 1] }
      : null,
    supervisorCount: supervisors.size,
    trend,
    methods: top(methodCounts, topN),
    supervisors: top(supervisors, topN),
    withFigures,
  };
}
