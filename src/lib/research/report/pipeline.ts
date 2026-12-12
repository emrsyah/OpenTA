/**
 * The research report pipeline (Mendalam, or Format "Laporan + chart"). Fixed steps, not
 * agent-decided, so the numbers on the page always describe one known paper set:
 *
 *   1. plan      model → 1–4 English search queries (or "chat": hand back to the tool agent)
 *   2. search    all queries in parallel, fused by rank           (catalog, no model)
 *   3. screen    model keeps the candidates that are on topic
 *   4. build     attributes + supervisors → report blocks          (SQL + pure code)
 *   5. write     model streams the prose from FACTS and PAPERS; gaps are proposed in
 *                parallel and their counts recomputed from the data
 */
import { generateText, Output, streamText } from "ai";
import { z } from "zod";
import { getModel, STRUCTURED_CALL } from "@/lib/ai/model";
import type { AnswerDepth, AnswerFormat } from "../answer-options";
import { FORMAT_INSTRUCTION } from "../answer-options";
import { KIND_LABEL } from "../catalog-meta";
import type { SearchFilters } from "../types";
import {
  buildReport,
  countMentions,
  formatMetric,
  type PaperAttributesRow,
} from "./build";
import {
  gatherCandidates,
  loadAbstracts,
  loadAttributes,
  loadSupervisors,
} from "./data";
import type { Report, ReportExtra, ResearchStep } from "./schema";

export type PipelineEvent =
  | { type: "research_step"; step: ResearchStep }
  | { type: "report"; report: Report }
  | { type: "answer_start" }
  | { type: "answer_token"; content: string }
  | { type: "report_extra"; extra: ReportExtra };

export interface PipelineInput {
  question: string;
  /** Earlier turns, oldest first. */
  history: Array<{ role: "user" | "assistant"; content: string }>;
  scope: SearchFilters;
  depth: AnswerDepth;
  format: AnswerFormat;
  signal?: AbortSignal;
  emit: (event: PipelineEvent) => void;
}

export type PipelineResult =
  | { kind: "chat" }
  | { kind: "report"; answer: string; report: Report };

const LIMITS = {
  cepat: { queries: 2, screen: 60, relevant: 30 },
  mendalam: { queries: 3, screen: 120, relevant: 60 },
} as const;

/** Papers described in full to the writer; the rest only count in the blocks. */
const WRITER_PAPERS = 30;

// ── 1. Plan ──────────────────────────────────────────────────────────

const planSchema = z.object({
  mode: z
    .enum(["report", "chat"])
    .describe(
      "report: the user asks what Telkom University theses say about a topic (methods, results, trends, datasets, supervisors, gaps, a literature overview). chat: greetings, questions about you, or a follow-up that only rephrases, explains or reformats the previous answer.",
    ),
  queries: z
    .array(z.string())
    .describe(
      "For report: 2 to 3 concise English search queries for the topic, the first one the most direct, the others synonyms or sub-topics. Empty for chat.",
    ),
  year_from: z
    .number()
    .int()
    .nullable()
    .describe("Only if the user names a start year."),
  year_to: z
    .number()
    .int()
    .nullable()
    .describe("Only if the user names an end year."),
});

async function plan(input: PipelineInput) {
  const recent = input.history
    .slice(-4)
    .map(
      (t) =>
        `${t.role === "user" ? "User" : "Assistant"}: ${t.content.slice(0, 400)}`,
    )
    .join("\n");
  const { output } = await generateText({
    model: getModel(),
    ...STRUCTURED_CALL,
    abortSignal: input.signal,
    output: Output.object({ schema: planSchema }),
    system:
      "You route questions for a thesis search tool over the Telkom University catalog. Decide the mode and write English search queries.",
    prompt: `${recent ? `Conversation so far:\n${recent}\n\n` : ""}Question: ${input.question}`,
  });
  return {
    ...output,
    queries: [
      ...new Set(output.queries.map((q) => q.trim()).filter(Boolean)),
    ].slice(0, LIMITS[input.depth].queries),
  };
}

// ── 3. Screen ────────────────────────────────────────────────────────

// Array limits are enforced in code: some providers drop minItems/maxItems from the schema.
const screenSchema = z.object({
  relevant: z
    .array(z.number().int())
    .describe("Numbers of the papers that are about the question's topic."),
});

async function screen(
  input: PipelineInput,
  lines: string[],
): Promise<number[]> {
  const { output } = await generateText({
    model: getModel(),
    ...STRUCTURED_CALL,
    abortSignal: input.signal,
    output: Output.object({ schema: screenSchema }),
    system:
      "You screen search results for a literature review. Keep a paper only if its topic is what the question asks about, so its methods and results can answer it. Drop papers that only share a word or a general technique.",
    prompt: `Question: ${input.question}\n\nPapers:\n${lines.join("\n")}`,
  });
  return output.relevant;
}

// ── 5a. Gaps and follow-ups ──────────────────────────────────────────

const gapsSchema = z.object({
  gaps: z
    .array(
      z.object({
        title: z
          .string()
          .describe("At most 40 characters, Indonesian, sentence case."),
        description: z
          .string()
          .describe(
            "One sentence in Indonesian: what these papers have not covered yet.",
          ),
        terms: z
          .array(z.string())
          .describe(
            "2 to 4 specific words (Indonesian or English) that a paper covering this gap would contain, e.g. 'multimodal', 'bahasa jawa'. Not the topic itself.",
          ),
        query: z
          .string()
          .describe(
            "An Indonesian question the student can ask next to explore the gap.",
          ),
      }),
    )
    .describe("3 or 4 gaps."),
  follow_ups: z
    .array(z.string())
    .describe(
      "3 Indonesian follow-up questions a student would ask next about these papers.",
    ),
});
// Array limits are enforced in code: some providers drop minItems/maxItems from the schema.

async function proposeGaps(
  input: PipelineInput,
  report: Report,
  attributes: Map<number, PaperAttributesRow>,
): Promise<ReportExtra> {
  if (report.papers.length < 3) return { gaps: null, followUps: null };
  const lines = report.papers.slice(0, 40).map((p) => {
    const a = attributes.get(p.id);
    return `- ${p.title} (${p.year ?? "?"}). Metode: ${a?.methods.join(", ") || "-"}. Data: ${a?.dataSource ?? "-"}`;
  });
  const { output } = await generateText({
    model: getModel(),
    ...STRUCTURED_CALL,
    abortSignal: input.signal,
    output: Output.object({ schema: gapsSchema }),
    system:
      "You help an Indonesian student find a thesis topic. From the papers below, propose research gaps: specific angles that these papers rarely or never cover (a data type, a language, a method, an evaluation, an application). Base every gap on what the list shows. Plain Indonesian, no em dashes.",
    prompt: `Question: ${input.question}\n\nPapers on this topic:\n${lines.join("\n")}`,
  });
  const relevant = report.papers.length;
  const gaps = output.gaps
    .slice(0, 6)
    .map((g) => ({
      title: g.title.slice(0, 60),
      description: g.description,
      query: g.query,
      count: countMentions(g.terms.slice(0, 4), report.papers, attributes),
    }))
    // A "gap" most of the set already covers is not a gap: drop it rather than mislabel it.
    .filter((g) => g.count <= Math.max(2, Math.floor(relevant * 0.2)))
    .sort((a, b) => a.count - b.count)
    .slice(0, 3);
  return {
    gaps: gaps.length ? gaps : null,
    followUps: output.follow_ups.length ? output.follow_ups.slice(0, 3) : null,
  };
}

// ── 5b. Writer ───────────────────────────────────────────────────────

const WRITER_SYSTEM = `You write the text of a research report for an Indonesian university student, from a fixed set of theses in the Telkom University catalog.

Write Markdown in Indonesian:
1. First line: "# " followed by one sentence stating the main finding (at most 90 characters, no citation).
2. A summary paragraph of 2 to 4 sentences, with no label or heading before it (the page titles it). It is the direct answer to the student's question: what the papers show, with the key numbers and citations, as if the student read only this paragraph. Do not describe how the answer was made (no "pertanyaan ini dijawab dengan…", "dari hasil pencarian…", "jawaban di bawah…").
3. Then 1 to 3 sections, each a "## " short heading and 1 or 2 paragraphs, adding detail and evidence.

Rules:
- Cite papers as [N] with the numbers from PAPERS. Every claim about a paper needs a citation. Never cite a number that is not in PAPERS.
- Use numbers only from FACTS or from a paper's "Angka". Never compute new statistics.
- The page also shows charts, a comparison table and a supervisor list, built from the same FACTS. Never mention the page, its charts, tables or layout, and never say what is or is not repeated. Do not restate those as lists or tables; write about the findings.
- Write about the research, not about yourself, the search or the report.
- If few papers are relevant, say so plainly and do not stretch the evidence.
- Plain words, short sentences, no em dashes, no bold.`;

/** Format rules for the writer; they override the default structure above. */
const REPORT_FORMAT_RULE: Record<AnswerFormat, string | null> = {
  otomatis: null,
  laporan: null,
  singkat:
    "Format: short. Only the headline line and one paragraph of 2 to 4 sentences. No sections.",
  tabel:
    "Format: comparison. A comparison table of the papers is shown next to your text. Write the headline, a summary, and one section comparing methods, data and results across papers.",
  bab2: FORMAT_INSTRUCTION.bab2,
  sitasi: FORMAT_INSTRUCTION.sitasi,
};

function factsOf(report: Report): string[] {
  const facts = [
    `${report.run.relevant} paper relevan${report.run.screened ? ` dari ${report.run.found} hasil pencarian` : " (hasil teratas, belum disaring)"}.`,
  ];
  if (report.methods) {
    facts.push(
      `Metode (jumlah paper): ${report.methods.items.map((m) => `${m.label} ${m.count}`).join(", ")}.`,
    );
  }
  if (report.metric) {
    const m = report.metric;
    facts.push(
      `${m.label} yang dilaporkan (${m.papers} paper), median per metode: ${m.rows
        .map(
          (r) =>
            `${r.method} ${formatMetric(r.median, m.unit)} (${r.values.length} paper)`,
        )
        .join(", ")}.`,
    );
  }
  if (report.trend) {
    const t = report.trend;
    facts.push(
      `Per tahun (${t.seriesA} / ${t.seriesB}): ${t.years.map((y) => `${y.year} ${y.a}/${y.b}`).join(", ")}.`,
    );
  }
  if (report.supervisors) {
    facts.push(
      `Pembimbing paling sering: ${report.supervisors.map((s) => `${s.name} (${s.count})`).join(", ")}.`,
    );
  }
  if (report.researchTypes) {
    facts.push(
      `Jenis penelitian: ${report.researchTypes.map((r) => `${r.label} ${r.count}`).join(", ")}.`,
    );
  }
  return facts;
}

function paperLine(
  p: Report["papers"][number],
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

async function write(
  input: PipelineInput,
  report: Report,
  attributes: Map<number, PaperAttributesRow>,
): Promise<string> {
  const papers = report.papers
    .slice(0, WRITER_PAPERS)
    .map((p) => paperLine(p, attributes.get(p.id)));
  const formatRule = REPORT_FORMAT_RULE[input.format];
  const result = streamText({
    model: getModel(),
    abortSignal: input.signal,
    temperature: 0.3,
    // The facts are precomputed; hidden reasoning only delays the first word.
    providerOptions: STRUCTURED_CALL.providerOptions,
    system: [WRITER_SYSTEM, formatRule].filter(Boolean).join("\n\n"),
    messages: [
      ...input.history
        .slice(-4)
        .map((t) => ({ role: t.role, content: t.content })),
      {
        role: "user" as const,
        content: [
          `Question: ${input.question}`,
          `FACTS:\n${factsOf(report)
            .map((f) => `- ${f}`)
            .join("\n")}`,
          papers.length
            ? `PAPERS:\n${papers.join("\n")}`
            : "PAPERS: none. Say that the catalog has no thesis on this topic yet and suggest broader words.",
        ].join("\n\n"),
      },
    ],
  });
  let answer = "";
  input.emit({ type: "answer_start" });
  for await (const delta of result.textStream) {
    answer += delta;
    input.emit({ type: "answer_token", content: delta });
  }
  return answer;
}

// ── Run ──────────────────────────────────────────────────────────────

const ID = "id-ID";

export async function runReportPipeline(
  input: PipelineInput,
): Promise<PipelineResult> {
  const step = (
    id: string,
    label: string,
    status: ResearchStep["status"],
    detail: string | null = null,
  ) =>
    input.emit({ type: "research_step", step: { id, label, status, detail } });

  // 1. Plan
  const planned = await plan(input);
  if (planned.mode === "chat" || planned.queries.length === 0)
    return { kind: "chat" };
  step(
    "plan",
    "Memahami pertanyaan",
    "done",
    `${planned.queries.length} kueri pencarian`,
  );

  // 2. Search (the user's filters always win over years the model read from the question)
  step("search", "Mencari di katalog", "active");
  const filters: SearchFilters = {
    ...input.scope,
    yearFrom: input.scope.yearFrom ?? planned.year_from ?? undefined,
    yearTo: input.scope.yearTo ?? planned.year_to ?? undefined,
  };
  const { candidates, found } = await gatherCandidates(
    planned.queries,
    filters,
  );
  step(
    "search",
    "Mencari di katalog",
    "done",
    `${found.toLocaleString(ID)} paper ditemukan`,
  );

  // 3. Screen (attributes first: the problem sentence screens better than a title)
  const limits = LIMITS[input.depth];
  const pool = candidates.slice(0, limits.screen);
  step("screen", "Menyaring yang relevan", "active");
  const poolAttributes = await loadAttributes(pool.map((c) => c.id));
  let screened = true;
  let keptIds: number[];
  try {
    const lines = pool.map((c, i) => {
      const a = poolAttributes.get(c.id);
      const about = a?.problem ?? "";
      return `${i + 1}. ${c.title} | ${about}${a?.methods.length ? ` | metode: ${a.methods.join(", ")}` : ""}`;
    });
    const numbers = new Set(await screen(input, lines));
    keptIds = pool.filter((_, i) => numbers.has(i + 1)).map((c) => c.id);
  } catch (error) {
    if (input.signal?.aborted) throw error;
    console.error("[report] screening failed, using top results:", error);
    screened = false;
    keptIds = pool.slice(0, limits.relevant).map((c) => c.id);
  }
  keptIds = keptIds.slice(0, limits.relevant);
  step(
    "screen",
    "Menyaring yang relevan",
    "done",
    screened
      ? `${keptIds.length} lolos`
      : "Penyaringan gagal, memakai hasil teratas",
  );

  // 4. Build
  step("build", "Membaca atribut dan menghitung", "active");
  const byId = new Map(pool.map((c) => [c.id, c]));
  const [supervisors, abstracts] = await Promise.all([
    loadSupervisors(keptIds),
    loadAbstracts(keptIds),
  ]);
  const report = buildReport({
    depth: input.depth,
    format: input.format,
    queries: planned.queries,
    found,
    screened,
    papers: keptIds.map((id) => {
      const c = byId.get(id);
      if (!c) throw new Error(`candidate ${id} missing`);
      return {
        id,
        title: c.title,
        authors: c.authors,
        year: c.year,
        kind: KIND_LABEL[c.kind],
        abstract: abstracts.get(id) ?? null,
        accessLink: c.accessLink,
      };
    }),
    attributes: poolAttributes,
    supervisors,
  });
  const blocks = [
    report.methods,
    report.trend,
    report.metric,
    report.table,
  ].filter(Boolean).length;
  step(
    "build",
    "Membaca atribut dan menghitung",
    "done",
    blocks ? `${blocks} chart dan tabel` : "Data belum cukup untuk chart",
  );
  input.emit({ type: "report", report });

  // 5. Write, with gaps in parallel (their failure never blocks the answer)
  const gapsJob = proposeGaps(input, report, poolAttributes).catch((error) => {
    if (!input.signal?.aborted) console.error("[report] gaps failed:", error);
    return { gaps: null, followUps: null } satisfies ReportExtra;
  });
  step("write", "Menulis jawaban", "active");
  const answer = await write(input, report, poolAttributes);
  step("write", "Menulis jawaban", "done");
  const extra = await gapsJob;
  input.emit({ type: "report_extra", extra });

  return { kind: "report", answer, report: { ...report, ...extra } };
}
