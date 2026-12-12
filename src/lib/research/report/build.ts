/**
 * Pure aggregation: a fixed, ordered paper set + its stored attributes → report blocks.
 * No I/O and no model calls, so every number on the report is reproducible from the DB.
 *
 * Data facts this relies on (probed 12 Dec 2026, "deteksi hoaks", 100 candidates):
 * - every thesis has a paper_attributes row; methods are free text as written
 *   ("CNN", "Convolutional Neural Network (CNN)"), so they are normalised here;
 * - key figure values mix scales ("56%" → 56, "0.89" → 0.89), so bounded metrics are
 *   converted to a 0–1 fraction before any median;
 * - a figure is not linked to a method, so it is attributed only when its text names the
 *   method or the paper names exactly one method;
 * - data_source is a sentence, not a dataset name: it is shown per paper, never counted.
 */
import type { EnrichOutput } from "../enrich";
import { REPORT_VERSION, type Report, type ReportPaper } from "./schema";

export interface PaperAttributesRow {
  researchType: string;
  problem: string;
  methods: string[];
  dataSource: string | null;
  findings: string | null;
  keyFigures: EnrichOutput["key_figures"];
  keywords: string[];
}

export interface SupervisorRow {
  catalogId: number;
  name: string;
  /** Theses this lecturer supervised in the whole catalog. */
  total: number;
}

export interface BuildInput {
  depth: Report["run"]["depth"];
  format: string;
  queries: string[];
  found: number;
  screened: boolean;
  /** Relevant papers, best first. Their position + 1 is the citation number. */
  papers: Array<Omit<ReportPaper, "n">>;
  attributes: Map<number, PaperAttributesRow>;
  supervisors: SupervisorRow[];
}

// ── Text keys ────────────────────────────────────────────────────────

/** Lowercase, no diacritics, letters and digits separated by single spaces. */
export function textKey(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function containsKey(haystackKey: string, needleKey: string): boolean {
  if (!needleKey) return false;
  return ` ${haystackKey} `.includes(` ${needleKey} `);
}

// ── Methods ──────────────────────────────────────────────────────────

/** Spelled-out names → the label students actually use. Keys are textKey()s. */
const METHOD_ALIASES: Record<string, string> = {
  "support vector machine": "SVM",
  "support vector machines": "SVM",
  svm: "SVM",
  "convolutional neural network": "CNN",
  "convolutional neural networks": "CNN",
  cnn: "CNN",
  "long short term memory": "LSTM",
  lstm: "LSTM",
  "bidirectional long short term memory": "BiLSTM",
  "bi lstm": "BiLSTM",
  bilstm: "BiLSTM",
  "k nearest neighbor": "KNN",
  "k nearest neighbors": "KNN",
  "k nearest neighbour": "KNN",
  knn: "KNN",
  "k nn": "KNN",
  "recurrent neural network": "RNN",
  rnn: "RNN",
  "gated recurrent unit": "GRU",
  gru: "GRU",
  "naive bayes": "Naive Bayes",
  "naive bayes classifier": "Naive Bayes",
  nb: "Naive Bayes",
  "random forest": "Random Forest",
  rf: "Random Forest",
  "logistic regression": "Logistic Regression",
  "decision tree": "Decision Tree",
  "term frequency inverse document frequency": "TF-IDF",
  "tf idf": "TF-IDF",
  tfidf: "TF-IDF",
  "artificial neural network": "ANN",
  ann: "ANN",
  "extreme gradient boosting": "XGBoost",
  xgboost: "XGBoost",
  "bidirectional encoder representations from transformers": "BERT",
  bert: "BERT",
  indobert: "IndoBERT",
  "indo bert": "IndoBERT",
  word2vec: "Word2Vec",
  glove: "GloVe",
  fasttext: "FastText",
  "fast text": "FastText",
};

export interface NormalisedMethod {
  key: string;
  label: string;
}

/**
 * "Convolutional Neural Network (CNN)" → {key: "cnn", label: "CNN"}.
 * Unknown names keep their own spelling; the most common spelling wins later.
 */
export function normaliseMethod(raw: string): NormalisedMethod | null {
  const name = raw.replace(/\s+/g, " ").trim();
  if (!name) return null;
  const paren = name.match(/^(.+?)\s*\(([^()]{1,16})\)$/);
  const full = paren ? paren[1].trim() : name;
  const abbr = paren ? paren[2].trim() : null;
  for (const candidate of [abbr, full, name]) {
    if (!candidate) continue;
    const alias = METHOD_ALIASES[textKey(candidate)];
    if (alias) return { key: textKey(alias), label: alias };
  }
  // "Full Name (ABBR)" with an unknown abbreviation: the abbreviation is the short label.
  const label = abbr && /[A-Z]/.test(abbr) ? abbr : full;
  const key = textKey(label);
  return key ? { key, label } : null;
}

/** Methods named by one paper, deduplicated by key. */
function paperMethods(attr: PaperAttributesRow | undefined) {
  const out = new Map<string, { label: string; spellings: string[] }>();
  for (const raw of attr?.methods ?? []) {
    const m = normaliseMethod(raw);
    if (!m) continue;
    const entry = out.get(m.key);
    if (entry) entry.spellings.push(raw);
    else out.set(m.key, { label: m.label, spellings: [raw, m.label] });
  }
  return out;
}

// ── Metrics ──────────────────────────────────────────────────────────

const BOUNDED_METRICS = {
  akurasi: { label: "Akurasi", unit: "percent" },
  F1: { label: "F1", unit: "fraction" },
  presisi: { label: "Presisi", unit: "percent" },
  recall: { label: "Recall", unit: "percent" },
  AUC: { label: "AUC", unit: "fraction" },
} as const;

type BoundedMetric = keyof typeof BOUNDED_METRICS;

function isBounded(metric: string): metric is BoundedMetric {
  return metric in BOUNDED_METRICS;
}

/** A bounded metric as a 0–1 fraction, or null when the value cannot be one. */
export function toFraction(figure: {
  value: number;
  display: string;
}): number | null {
  const v = figure.value;
  if (!Number.isFinite(v) || v < 0) return null;
  if (figure.display.includes("%")) return v <= 100 ? v / 100 : null;
  if (v <= 1) return v;
  if (v <= 100) return v / 100;
  return null;
}

const ID = "id-ID";

export function formatMetric(
  fraction: number,
  unit: "percent" | "fraction",
): string {
  if (unit === "percent") {
    return `${(fraction * 100).toLocaleString(ID, { maximumFractionDigits: 1 })}%`;
  }
  return fraction.toLocaleString(ID, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

// ── Research types ───────────────────────────────────────────────────

const RESEARCH_TYPE_LABEL: Record<string, string> = {
  eksperimen: "Eksperimen",
  pengembangan_sistem: "Pengembangan sistem",
  studi_kasus: "Studi kasus",
  kuantitatif_survei: "Survei kuantitatif",
  kualitatif: "Kualitatif",
  tinjauan_pustaka: "Tinjauan pustaka",
  perancangan_desain: "Perancangan desain",
  lainnya: "Lainnya",
};

// ── Helpers ──────────────────────────────────────────────────────────

function topCounts<T extends string>(counts: Map<T, number>, limit: number) {
  return [...counts]
    .sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))
    .slice(0, limit);
}

function bump<K>(map: Map<K, number>, key: K, by = 1) {
  map.set(key, (map.get(key) ?? 0) + by);
}

const percentOf = (part: number, whole: number) =>
  Math.round((part / Math.max(whole, 1)) * 100);

// ── Build ────────────────────────────────────────────────────────────

export function buildReport(input: BuildInput): Report {
  const papers: ReportPaper[] = input.papers.map((p, i) => ({
    ...p,
    n: i + 1,
  }));
  const relevant = papers.length;

  // Methods: one count per paper; label = alias, else the most common spelling.
  const methodCount = new Map<string, number>();
  const methodSpelling = new Map<string, Map<string, number>>();
  const methodsByPaper = new Map<number, ReturnType<typeof paperMethods>>();
  for (const p of papers) {
    const ms = paperMethods(input.attributes.get(p.id));
    methodsByPaper.set(p.id, ms);
    for (const [key, m] of ms) {
      bump(methodCount, key);
      const sp = methodSpelling.get(key) ?? new Map<string, number>();
      bump(sp, m.label);
      methodSpelling.set(key, sp);
    }
  }
  const methodLabel = (key: string) =>
    topCounts(methodSpelling.get(key) ?? new Map([[key, 1]]), 1)[0][0];
  const topMethods = topCounts(methodCount, 6).filter(([, n]) => n >= 2);
  const methods =
    topMethods.length >= 2
      ? {
          items: topMethods.map(([k, n]) => ({
            label: methodLabel(k),
            count: n,
          })),
        }
      : null;
  const leading = topMethods[0];

  // Trend: papers per year, split by whether they use the leading method.
  let trend: Report["trend"] = null;
  const withYear = papers.filter((p) => p.year);
  const years = [...new Set(withYear.map((p) => p.year as number))].sort();
  if (leading && years.length >= 3) {
    const last = years[years.length - 1];
    const first = Math.max(years[0], last - 7);
    const rows: Array<{ year: number; a: number; b: number }> = [];
    for (let y = first; y <= last; y++) rows.push({ year: y, a: 0, b: 0 });
    for (const p of withYear) {
      const row = rows.find((r) => r.year === p.year);
      if (!row) continue;
      if (methodsByPaper.get(p.id)?.has(leading[0])) row.a++;
      else row.b++;
    }
    trend = {
      seriesA: `Pakai ${methodLabel(leading[0])}`,
      seriesB: "Metode lain",
      years: rows,
    };
  }

  // Metric: the bounded metric most papers report.
  const reporters = new Map<BoundedMetric, number>();
  for (const p of papers) {
    const seen = new Set<BoundedMetric>();
    for (const f of input.attributes.get(p.id)?.keyFigures ?? []) {
      if (isBounded(f.metric) && toFraction(f) !== null) seen.add(f.metric);
    }
    for (const m of seen) bump(reporters, m);
  }
  const [metricKey, metricPapers] = topCounts(reporters, 1)[0] ?? [];
  let metric: Report["metric"] = null;
  const bestPerPaper = new Map<
    number,
    { fraction: number; display: string; quote: string }
  >();
  if (metricKey && (metricPapers ?? 0) >= 3) {
    const spec = BOUNDED_METRICS[metricKey];
    const perMethod = new Map<string, number[]>();
    for (const p of papers) {
      const attr = input.attributes.get(p.id);
      const ms = methodsByPaper.get(p.id) ?? new Map();
      const best = new Map<string, number>();
      for (const f of attr?.keyFigures ?? []) {
        if (f.metric !== metricKey) continue;
        const fraction = toFraction(f);
        if (fraction === null) continue;
        const prev = bestPerPaper.get(p.id);
        if (!prev || fraction > prev.fraction) {
          // Formatted like the charts ("86,4%"), not as the abstract wrote it ("86.38%").
          bestPerPaper.set(p.id, {
            fraction,
            display: formatMetric(fraction, spec.unit),
            quote: f.quote,
          });
        }
        const text = textKey(`${f.label} ${f.context ?? ""} ${f.quote}`);
        const named = [...ms].filter(([, m]) =>
          m.spellings.some((s: string) => containsKey(text, textKey(s))),
        );
        const owners = named.length ? named : ms.size === 1 ? [...ms] : [];
        for (const [key] of owners) {
          best.set(key, Math.max(best.get(key) ?? 0, fraction));
        }
      }
      for (const [key, v] of best) {
        const list = perMethod.get(key) ?? [];
        list.push(v);
        perMethod.set(key, list);
      }
    }
    const rows = [...perMethod]
      .filter(([, v]) => v.length >= 2)
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 5)
      .map(([key, values]) => ({
        method: methodLabel(key),
        values: values.sort((a, b) => a - b),
        median: median(values),
      }));
    metric = {
      metric: metricKey,
      label: spec.label,
      unit: spec.unit,
      papers: metricPapers ?? 0,
      rows,
    };
  }

  // Supervisors among the relevant papers.
  const supCount = new Map<string, number>();
  const supTotal = new Map<string, number>();
  const relevantIds = new Set(papers.map((p) => p.id));
  for (const s of input.supervisors) {
    if (!relevantIds.has(s.catalogId)) continue;
    bump(supCount, s.name);
    supTotal.set(s.name, s.total);
  }
  const topSup = topCounts(supCount, 4).filter(([, n]) => n >= 2);
  const supervisors = topSup.length
    ? topSup.map(([name, count]) => ({
        name,
        count,
        total: supTotal.get(name) ?? count,
      }))
    : null;

  // Research types.
  const typeCount = new Map<string, number>();
  for (const p of papers) {
    const t = input.attributes.get(p.id)?.researchType;
    if (t)
      bump(typeCount, RESEARCH_TYPE_LABEL[t] ?? RESEARCH_TYPE_LABEL.lainnya);
  }
  const types = topCounts(typeCount, 5);
  const researchTypes =
    types.length >= 2
      ? types.map(([label, count]) => ({ label, count }))
      : null;

  // Key figures (at most four, each only when its data exists).
  const figures: Report["figures"] = [
    {
      value: relevant.toLocaleString(ID),
      label: "paper relevan",
      note: input.screened
        ? `dari ${input.found.toLocaleString(ID)} hasil pencarian`
        : "hasil teratas, belum disaring",
    },
  ];
  if (leading) {
    figures.push({
      value: leading[1].toLocaleString(ID),
      label: `pakai ${methodLabel(leading[0])}`,
      note: `${percentOf(leading[1], relevant)}% dari paper relevan`,
    });
  }
  const leadRow = metric?.rows[0];
  if (metric && leadRow && leadRow.values.length >= 3) {
    figures.push({
      value: formatMetric(leadRow.median, metric.unit),
      label: `${metric.label} median ${leadRow.method}`,
      note: `dari ${leadRow.values.length} paper yang melaporkan`,
    });
  }
  if (supervisors?.[0]) {
    figures.push({
      value: supervisors[0].count.toLocaleString(ID),
      label: `dibimbing ${supervisors[0].name}`,
      note: "pembimbing paling sering",
    });
  }

  // Comparison table: the six best-ranked papers.
  const table: Report["table"] = papers.length
    ? {
        metricLabel: metric ? metric.label : null,
        rows: papers.slice(0, 6).map((p) => {
          const attr = input.attributes.get(p.id);
          const best = bestPerPaper.get(p.id);
          return {
            n: p.n,
            methods: [...(methodsByPaper.get(p.id)?.values() ?? [])]
              .slice(0, 3)
              .map((m) => m.label),
            data: attr?.dataSource ?? null,
            metric: best ? { display: best.display, quote: best.quote } : null,
          };
        }),
      }
    : null;

  // Per-paper details for the reference panel, from the same attributes as the blocks.
  const supsByPaper = new Map<number, string[]>();
  for (const s of input.supervisors) {
    if (!relevantIds.has(s.catalogId)) continue;
    const list = supsByPaper.get(s.catalogId) ?? [];
    if (!list.includes(s.name)) list.push(s.name);
    supsByPaper.set(s.catalogId, list);
  }
  const detailed: ReportPaper[] = papers.map((p) => {
    const best = bestPerPaper.get(p.id);
    return {
      ...p,
      supervisors: supsByPaper.get(p.id) ?? [],
      methods: [...(methodsByPaper.get(p.id)?.values() ?? [])]
        .slice(0, 3)
        .map((m) => m.label),
      data: input.attributes.get(p.id)?.dataSource ?? null,
      metric: best ? { display: best.display, quote: best.quote } : null,
    };
  });

  return {
    version: REPORT_VERSION,
    run: {
      depth: input.depth,
      format: input.format,
      queries: input.queries,
      found: input.found,
      relevant,
      screened: input.screened,
      durationMs: null,
    },
    papers: detailed,
    figures,
    methods,
    trend,
    metric: metric && metric.rows.length >= 2 ? metric : null,
    table,
    supervisors,
    researchTypes,
    gaps: null,
    followUps: null,
  };
}

/** How many relevant papers mention any of the terms (title, problem, methods, keywords, data). */
export function countMentions(
  terms: string[],
  papers: Array<Pick<ReportPaper, "id" | "title">>,
  attributes: Map<number, PaperAttributesRow>,
): number {
  const keys = terms.map(textKey).filter(Boolean);
  if (!keys.length) return 0;
  let n = 0;
  for (const p of papers) {
    const a = attributes.get(p.id);
    const text = textKey(
      [
        p.title,
        a?.problem,
        a?.methods.join(" "),
        a?.keywords.join(" "),
        a?.dataSource,
        a?.findings,
      ]
        .filter(Boolean)
        .join(" "),
    );
    if (keys.some((k) => containsKey(text, k))) n++;
  }
  return n;
}
