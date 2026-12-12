/**
 * Composer choices shared by the Beranda UI and the chat agent (client-safe: no server imports).
 * Every option here changes what the agent does; nothing is shown that the backend ignores.
 */
import type { SearchFilters, WorkKind } from "./types";

export type AnswerDepth = "cepat" | "mendalam";

export const DEPTHS: Array<{
  value: AnswerDepth;
  label: string;
  description: string;
  estimate: string;
}> = [
  {
    value: "cepat",
    label: "Cepat",
    description: "10 abstrak teratas, jawaban singkat",
    estimate: "±10 dtk",
  },
  {
    value: "mendalam",
    label: "Mendalam",
    description: "Laporan dari beberapa pencarian, dengan chart",
    estimate: "±20 dtk",
  },
];

/** Agent budget per depth: tool-calling steps and papers per search call. */
export const DEPTH_BUDGET: Record<
  AnswerDepth,
  { steps: number; perSearch: number }
> = {
  cepat: { steps: 4, perSearch: 10 },
  mendalam: { steps: 10, perSearch: 10 },
};

export type AnswerFormat =
  | "otomatis"
  | "singkat"
  | "laporan"
  | "tabel"
  | "bab2"
  | "sitasi";

export const FORMATS: Array<{
  value: AnswerFormat;
  label: string;
  description?: string;
  info?: string;
}> = [
  { value: "otomatis", label: "Otomatis" },
  { value: "singkat", label: "Jawaban singkat" },
  {
    value: "laporan",
    label: "Laporan + chart",
    description: "Ringkasan, angka kunci, chart, celah riset",
  },
  { value: "tabel", label: "Tabel perbandingan" },
  {
    value: "bab2",
    label: "Draf BAB 2",
    description: "Tinjauan pustaka bersitasi",
  },
  { value: "sitasi", label: "Daftar sitasi", info: "APA · IEEE" },
];

/** Instruction appended to the system prompt. "otomatis" adds nothing. */
export const FORMAT_INSTRUCTION: Record<AnswerFormat, string | null> = {
  otomatis: null,
  laporan: null,
  singkat:
    "Answer format: a short answer. At most two short paragraphs, every claim cited. No tables, no headings.",
  tabel:
    "Answer format: a comparison table. Open with one or two sentences, then one Markdown table with one row per paper (columns: paper, method, data, main result), then a short note on what the table shows. Cite every row.",
  bab2: "Answer format: a draft literature review section (BAB 2, Tinjauan Pustaka) in formal Indonesian. Group the papers into subsections by theme with ## headings, discuss each paper in prose with citations, and end with a short paragraph on the research gap. Only use papers you actually found.",
  sitasi:
    "Answer format: a reference list. Give each paper you found in APA 7 style, then the same list in IEEE style, under the headings APA and IEEE. Use only the metadata the tools returned; do not invent DOIs, pages or publishers.",
};

/**
 * Mendalam, or an explicit "Laporan + chart", runs the report pipeline
 * (src/lib/research/report/pipeline.ts); Cepat otherwise stays with the quick tool agent.
 */
export function usesReportPipeline(depth: AnswerDepth, format: AnswerFormat) {
  return depth === "mendalam" || format === "laporan";
}

/** Report blocks each format shows next to the prose. */
export function reportBlocksFor(format: string): "all" | "table" | "none" {
  if (format === "otomatis" || format === "laporan") return "all";
  if (format === "tabel") return "table";
  return "none";
}

/** Work kinds offered in the Beranda filter (thesis kinds only: the catalog's core). */
export const FILTER_KINDS: Array<{ value: WorkKind; label: string }> = [
  { value: "skripsi", label: "Skripsi" },
  { value: "tesis", label: "Tesis" },
  { value: "disertasi", label: "Disertasi" },
  { value: "ta_d3", label: "TA D3" },
];

/** What the composer sends with a question. */
export interface AskOptions {
  depth: AnswerDepth;
  format: AnswerFormat;
  filters: SearchFilters;
}

/** Skripsi by default: most students search the S1 theses first. */
export const DEFAULT_ASK: AskOptions = {
  depth: "cepat",
  format: "otomatis",
  filters: { kinds: ["skripsi"] },
};

/** Number of filter fields in use (the badge on the Filter tool). */
export function activeFilterCount(f: SearchFilters): number {
  return [
    f.kinds?.length,
    f.yearFrom || f.yearTo,
    f.publishers?.length,
    f.supervisor?.trim(),
    f.mustMention?.length,
    f.hasLink,
  ].filter(Boolean).length;
}

/** Keep only well-formed filter fields (input from a URL or request body). */
export function cleanFilters(input: unknown): SearchFilters {
  if (!input || typeof input !== "object") return {};
  const f = input as Record<string, unknown>;
  const strings = (v: unknown) =>
    Array.isArray(v)
      ? v.filter((x): x is string => typeof x === "string" && !!x.trim())
      : undefined;
  const year = (v: unknown) =>
    typeof v === "number" && v > 1900 && v < 2100 ? v : undefined;
  const kinds = strings(f.kinds)?.filter((k) =>
    FILTER_KINDS.some((o) => o.value === k),
  ) as WorkKind[] | undefined;
  const out: SearchFilters = {
    kinds: kinds?.length ? kinds : undefined,
    yearFrom: year(f.yearFrom),
    yearTo: year(f.yearTo),
    publishers: strings(f.publishers)?.slice(0, 20),
    supervisor:
      typeof f.supervisor === "string" && f.supervisor.trim()
        ? f.supervisor.trim().slice(0, 80)
        : undefined,
    mustMention: strings(f.mustMention)?.slice(0, 8),
    hasLink: f.hasLink === true ? true : undefined,
  };
  for (const k of Object.keys(out) as Array<keyof SearchFilters>) {
    const v = out[k];
    if (v === undefined || (Array.isArray(v) && v.length === 0)) delete out[k];
  }
  return out;
}

export function isDepth(v: unknown): v is AnswerDepth {
  return v === "cepat" || v === "mendalam";
}

export function isFormat(v: unknown): v is AnswerFormat {
  return FORMATS.some((f) => f.value === v);
}
