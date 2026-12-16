/**
 * The composed answer: the model picks blocks from a catalog and fills only their settings
 * and its own prose; every number in a chart, table or figure is resolved here from the
 * paper set (see build.ts → analyse). Text blocks may only use numbers that appear in the
 * data; a block that uses others is rewritten once, then the offending sentences are cut.
 *
 * The layout is one streamed OpenUI Lang program (genui/catalog.ts) instead of a tool loop
 * or JSON: a cheap model makes fewer mistakes in one call, the first words arrive sooner
 * than after tool round trips, and the line format costs fewer tokens than JSON.
 */
import { z } from "zod";
import type { AnswerDepth, AnswerFormat } from "../answer-options";
import {
  type Analysis,
  formatMetric,
  type MetricKey,
  type PaperAttributesRow,
  tableRows,
} from "./build";
import { genuiPrompt, METRIC_KEYS } from "./genui/catalog";
import { type LayoutBlock, TABLE_COLUMNS } from "./schema";

// ── What a block asks for ────────────────────────────────────────────

export const blockSpecSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("text"),
    heading: z
      .string()
      .nullable()
      .describe("Short heading, or null (always null for the first block)."),
    markdown: z
      .string()
      .describe("Indonesian prose, 1 to 3 short paragraphs, citing [N]."),
  }),
  z.object({
    type: z.literal("figures"),
    ids: z.array(z.string()).describe("1 to 4 ids from FIGURES."),
  }),
  z.object({
    type: z.literal("methods"),
    limit: z.number().int().describe("How many methods to show, 3 to 8."),
  }),
  z.object({
    type: z.literal("trend"),
    split_by_method: z
      .string()
      .nullable()
      .describe("A method from METHODS to split each year by, or null."),
  }),
  z.object({
    type: z.literal("metric"),
    metric: z.enum(METRIC_KEYS).describe("A metric listed in METRICS."),
  }),
  z.object({
    type: z.literal("table"),
    title: z.string().describe("What the table compares, Indonesian."),
    papers: z.array(z.number().int()).describe("2 to 8 paper numbers."),
    columns: z.array(z.enum(TABLE_COLUMNS)),
  }),
  z.object({
    type: z.literal("papers"),
    title: z.string().describe("Why these papers, Indonesian."),
    papers: z.array(z.number().int()).describe("1 to 6 paper numbers."),
  }),
  z.object({
    type: z.literal("quote"),
    paper: z.number().int().describe("A paper number."),
  }),
  z.object({ type: z.literal("supervisors") }),
  z.object({ type: z.literal("research_types") }),
  z.object({ type: z.literal("gaps") }),
]);
export type BlockSpec = z.infer<typeof blockSpecSchema>;

const COMPOSE_RULES = `You compose the answer page for an Indonesian university student from blocks, over a fixed set of Telkom University theses. Output only an OpenUI Lang program (no Markdown fences, no prose around it).

How to choose:
- Different questions need different pages. Pick the blocks that answer this question; a block is not used because it exists. A broad overview may need six or seven blocks.
- Show, then tell. Unless the student asked for a short answer, every page has at least one chart (Methods, Trend, Metric or ResearchTypes) that shows the answer's key numbers, placed right after the opening text. Pick the chart that matches the question: which method → Methods; best result or accuracy → Metric; trend or popularity → Trend. When DATA lists counts per method or per year, a chart shows them; never list those counts in prose instead.
- Put two half-width charts in a Row when they follow each other.
- Order blocks as the student reads: the direct answer first, then the evidence, then what to do next.
- Never use the same data block type twice. Use a data block only when DATA has what it needs (e.g. no metric block without METRICS rows).
- After a data block, add a text block only when it says something the block cannot: why, what it means for the student's thesis, a caveat. Never a text block that only introduces the next block ("berikut paper yang bisa kamu baca").
- The headline states the finding, not the question's topic.

Writing text blocks (Indonesian, "kamu", plain words, short sentences):
- Cite papers as [N] with numbers from PAPERS. Every claim about a paper needs a citation. Cite at most 3 papers for one claim: the clearest examples. A count ("15 paper") already comes from DATA and needs no list of all of them.
- Use numbers only from DATA or a paper's "Angka". Never compute new statistics. Write small counts in words only if you counted them from citations you give.
- Write about the research, not about yourself, the search, the page or its blocks.
- If few papers are relevant, say so plainly and do not stretch the evidence.
- No bold, no em dashes, no lists of every paper.
- Headline and headings in sentence case: only the first word and names capitalised.`;

const FORMAT_HINT: Partial<Record<AnswerFormat, string>> = {
  singkat:
    "The student asked for a short answer: one text block, at most two blocks in total.",
  tabel:
    "The student asked for a comparison: include a table block with the most relevant papers.",
  laporan:
    "The student asked for a full report: include every data block that has meaning for the question.",
};

const QUICK_HINT =
  "Quick mode: the student wants the answer fast. A compact page of 1 to 4 blocks: the direct answer first, then only the one or two blocks that show it best.";

export function composeSystem(
  format: AnswerFormat,
  depth: AnswerDepth,
): string {
  return genuiPrompt(
    COMPOSE_RULES,
    [depth === "cepat" ? QUICK_HINT : null, FORMAT_HINT[format] ?? null].filter(
      (r): r is string => !!r,
    ),
  );
}

// ── What the model reads ─────────────────────────────────────────────

const ID = "id-ID";

export function paperLine(
  p: Analysis["papers"][number],
  a: PaperAttributesRow | undefined,
): string {
  const head = `[${p.n}] ${p.title}. ${p.authors[0] ?? "Tanpa nama"} (${p.year ?? "tanpa tahun"}), ${p.kind}.`;
  if (!a) return `${head}\n  Abstrak: ${(p.abstract ?? "-").slice(0, 600)}`;
  const figures = a.keyFigures
    .map((f) => `${f.label} ${f.display}${f.context ? ` (${f.context})` : ""}`)
    .join("; ");
  return [
    head,
    `  Masalah: ${a.problem}`,
    `  Metode: ${a.methods.join(", ") || "-"}`,
    `  Data: ${a.dataSource ?? "-"}`,
    `  Temuan: ${a.findings ?? "-"}`,
    figures ? `  Angka: ${figures}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

/** DATA for the composer: what every block can show, with the numbers text may use. */
export function dataText(a: Analysis): string {
  const run = a.input;
  const lines = [
    `PAPER SET: ${a.papers.length} paper relevan${run.screened ? ` dari ${run.found.toLocaleString(ID)} hasil pencarian` : " (hasil teratas, belum disaring)"}.`,
    `FIGURES (id: value label, note):\n${a.figures.map((f) => `- ${f.id}: ${f.value} ${f.label}, ${f.note}`).join("\n")}`,
  ];
  if (a.methodCounts.length) {
    lines.push(
      `METHODS (papers using it): ${a.methodCounts
        .slice(0, 15)
        .map((m) => `${m.label} ${m.count}`)
        .join(", ")}.`,
    );
  }
  const trend = a.trend(null);
  if (trend) {
    lines.push(
      `YEARS (papers): ${trend.years.map((y) => `${y.year} ${y.a}`).join(", ")}.`,
    );
  }
  const metricLines = a.metrics.flatMap((k) => {
    const m = a.metric(k.key);
    if (!m)
      return [
        `- ${k.key}: ${k.papers} paper melaporkan, tanpa baris per metode`,
      ];
    return [
      `- ${k.key}: ${m.papers} paper melaporkan; median per metode: ${m.rows
        .map(
          (r) =>
            `${r.method} ${formatMetric(r.median, m.unit)} (${r.values.length} paper, ${formatMetric(r.values[0], m.unit)}–${formatMetric(r.values.at(-1) ?? r.median, m.unit)})`,
        )
        .join(", ")}`,
    ];
  });
  if (metricLines.length) lines.push(`METRICS:\n${metricLines.join("\n")}`);
  if (a.supervisors) {
    lines.push(
      `SUPERVISORS (papers here / all theses supervised): ${a.supervisors.map((s) => `${s.name} ${s.count}/${s.total}`).join(", ")}.`,
    );
  }
  if (a.researchTypes) {
    lines.push(
      `RESEARCH TYPES: ${a.researchTypes.map((r) => `${r.label} ${r.count}`).join(", ")}.`,
    );
  }
  return lines.join("\n\n");
}

// ── Resolving a block ────────────────────────────────────────────────

const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, Math.round(n)));

/** Valid paper numbers in order, without repeats. */
function paperNumbers(a: Analysis, ns: number[], max: number): number[] {
  const known = new Set(a.papers.map((p) => p.n));
  return [...new Set(ns)].filter((n) => known.has(n)).slice(0, max);
}

/**
 * A block spec → the stored block with its data, or why it cannot be shown.
 * Text is resolved separately (it needs the number check).
 */
export function resolveBlock(
  spec: Exclude<BlockSpec, { type: "text" }>,
  a: Analysis,
): { ok: true; block: LayoutBlock } | { ok: false; reason: string } {
  const fail = (reason: string) => ({ ok: false as const, reason });
  switch (spec.type) {
    case "figures": {
      const items = [...new Set(spec.ids)]
        .map((id) => a.figures.find((f) => f.id === id))
        .filter((f) => f !== undefined)
        .slice(0, 4)
        .map(({ id: _id, ...f }) => f);
      return items.length
        ? { ok: true, block: { type: "figures", items } }
        : fail(`no known figure ids in ${JSON.stringify(spec.ids)}`);
    }
    case "methods": {
      const items = a.methodCounts
        .filter((m) => m.count >= 2)
        .slice(0, clamp(spec.limit || 6, 3, 8))
        .map((m) => ({ label: m.label, count: m.count }));
      return items.length >= 2
        ? { ok: true, block: { type: "methods", items } }
        : fail("fewer than two methods used by 2+ papers");
    }
    case "trend": {
      const key = spec.split_by_method
        ? a.methodKey(spec.split_by_method)
        : null;
      const trend = a.trend(key);
      return trend
        ? { ok: true, block: { type: "trend", trend } }
        : fail("papers span fewer than three years");
    }
    case "metric": {
      const metric = a.metric(spec.metric as MetricKey);
      return metric
        ? { ok: true, block: { type: "metric", metric } }
        : fail(`no per-method rows for ${spec.metric}`);
    }
    case "table": {
      const ns = paperNumbers(a, spec.papers, 8);
      if (ns.length < 2) return fail("a table needs two known papers");
      const columns = [...new Set(spec.columns)].filter((c) =>
        (TABLE_COLUMNS as readonly string[]).includes(c),
      );
      const lead = a.metrics[0];
      return {
        ok: true,
        block: {
          type: "table",
          title: spec.title.trim().slice(0, 80) || "Perbandingan paper",
          columns: columns.length
            ? columns
            : ["methods", "data", "metric", "year"],
          metricLabel: lead?.label ?? null,
          rows: tableRows(a, ns, lead?.key ?? null),
        },
      };
    }
    case "papers": {
      const ns = paperNumbers(a, spec.papers, 6);
      if (!ns.length) return fail("no known papers");
      const byN = new Map(a.papers.map((p) => [p.n, p]));
      return {
        ok: true,
        block: {
          type: "papers",
          title: spec.title.trim().slice(0, 80) || "Paper untuk dibaca",
          items: ns.map((n) => ({
            n,
            finding:
              a.input.attributes.get(byN.get(n)?.id ?? -1)?.findings ?? null,
          })),
        },
      };
    }
    case "quote": {
      const p = a.papers.find((x) => x.n === spec.paper);
      if (!p) return fail(`unknown paper ${spec.paper}`);
      const attr = a.input.attributes.get(p.id);
      const text = attr?.findings ?? attr?.keyFigures[0]?.quote ?? null;
      return text
        ? { ok: true, block: { type: "quote", n: p.n, text } }
        : fail(`paper ${p.n} has no finding to quote`);
    }
    case "supervisors":
      return a.supervisors
        ? { ok: true, block: { type: "supervisors", items: a.supervisors } }
        : fail("no supervisor with 2+ papers");
    case "research_types":
      return a.researchTypes
        ? {
            ok: true,
            block: { type: "research_types", items: a.researchTypes },
          }
        : fail("fewer than two research types");
    case "gaps":
      return a.papers.length >= 3
        ? { ok: true, block: { type: "gaps" } }
        : fail("too few papers for gaps");
  }
}

/** A chart the data cannot show as asked → props for its nearest variant it can, or null. */
export function salvageChart(
  spec: Exclude<BlockSpec, { type: "text" }>,
  a: Analysis,
): Record<string, unknown> | null {
  if (spec.type === "trend" && spec.split_by_method && a.trend(null))
    return { split: null };
  if (spec.type === "metric") {
    const other = a.metrics.find((m) => a.metric(m.key));
    return other ? { metric: other.key } : null;
  }
  return null;
}

const ASKS_RESULTS =
  /akurasi|f1|presisi|recall|auc|terbaik|paling bagus|performa|hasil/i;
const ASKS_TREND = /tren|tahun|populer|perkembangan|makin|sekarang|terbaru/i;

/**
 * Charts this paper set can show, best first for the question: what the page adds when
 * the model wrote none. Empty for a short answer or a set too small to chart.
 */
export function fallbackCharts(
  question: string,
  a: Analysis,
  format: AnswerFormat,
): Array<{ type: BlockSpec["type"]; call: string }> {
  if (format === "singkat" || a.papers.length < 3) return [];
  const metric = a.metrics.find((m) => a.metric(m.key));
  const options = [
    metric && { type: "metric" as const, call: `Metric("${metric.key}")` },
    resolveBlock({ type: "trend", split_by_method: null }, a).ok && {
      type: "trend" as const,
      call: "Trend()",
    },
    resolveBlock({ type: "methods", limit: 6 }, a).ok && {
      type: "methods" as const,
      call: "Methods(6)",
    },
    a.researchTypes && {
      type: "research_types" as const,
      call: "ResearchTypes()",
    },
  ].filter((o) => !!o);
  const first = ASKS_RESULTS.test(question)
    ? "metric"
    : ASKS_TREND.test(question)
      ? "trend"
      : "methods";
  return [
    ...options.filter((o) => o.type === first),
    ...options.filter((o) => o.type !== first),
  ];
}

// ── The number check ─────────────────────────────────────────────────

// A number not glued to letters ("Word2Vec", "YOLOv8", "F1" are names, not numbers).
const NUMBER = /(?<![\p{L}\d.,])\d+(?:[.,]\d+)*(?![\p{L}\d])/gu;

/** The values a written number can mean: "1.234" is 1234 in Indonesian, 1.234 in English. */
function readings(token: string): number[] {
  const out = new Set<number>();
  const plain = Number(token.replace(/[.,]/g, ""));
  if (Number.isFinite(plain)) out.add(plain);
  if (/^\d+[.,]\d+$/.test(token)) out.add(Number(token.replace(",", ".")));
  if (token.includes(".") && token.includes(",")) {
    out.add(Number(token.replace(/\./g, "").replace(",", ".")));
    out.add(Number(token.replace(/,/g, "")));
  }
  return [...out].filter(Number.isFinite);
}

export interface NumberCheck {
  allowed: number[];
}

/** Every number the data says, in all its readings, plus each fraction as a percent. */
export function allowedNumbers(a: Analysis, extra: string[] = []): NumberCheck {
  const texts = [dataText(a), ...extra];
  for (const p of a.papers) {
    if (p.year) texts.push(String(p.year));
    for (const f of a.input.attributes.get(p.id)?.keyFigures ?? [])
      texts.push(`${f.display} ${f.value}`, f.quote);
    const findings = a.input.attributes.get(p.id)?.findings;
    if (findings) texts.push(findings);
  }
  const allowed = new Set<number>();
  for (const t of texts)
    for (const m of t.matchAll(NUMBER))
      for (const v of readings(m[0])) {
        allowed.add(v);
        if (v <= 1) allowed.add(v * 100);
        if (v <= 100) allowed.add(v / 100);
      }
  return { allowed: [...allowed] };
}

/** Numbers in a text block that the data does not contain ([N] citations are skipped). */
export function unknownNumbers(markdown: string, check: NumberCheck): string[] {
  const text = markdown.replace(/\[\d+(?:\s*,\s*\d+)*\]/g, " ");
  const bad = new Set<string>();
  for (const m of text.matchAll(NUMBER)) {
    const values = readings(m[0]);
    // Small counts are words in disguise ("2 pendekatan"); they rarely carry a claim.
    if (values.some((v) => Number.isInteger(v) && v <= 4)) continue;
    const ok = values.some((v) =>
      check.allowed.some((x) => Math.abs(x - v) <= Math.max(0.051, x * 0.001)),
    );
    if (!ok) bad.add(m[0]);
  }
  return [...bad];
}

/** Last resort after a failed rewrite: cut every sentence that carries an unknown number. */
export function cutSentences(markdown: string, bad: string[]): string {
  return markdown
    .split(/\n{2,}/)
    .map((para) =>
      para
        .split(/(?<=[.!?])\s+/)
        .filter((s) => !bad.some((b) => s.includes(b)))
        .join(" "),
    )
    .filter((p) => p.trim())
    .join("\n\n");
}

/** The answer as Markdown (copy, history, citations): headline and text blocks only. */
export function layoutMarkdown(
  headline: string | null,
  layout: LayoutBlock[],
): string {
  const parts = headline ? [`# ${headline}`] : [];
  for (const b of layout) {
    if (b.type !== "text") continue;
    parts.push(b.heading ? `## ${b.heading}\n\n${b.markdown}` : b.markdown);
  }
  return parts.join("\n\n");
}
