/**
 * The research pipeline behind every answer (Cepat and Mendalam differ only in LIMITS and
 * how compact the composed page is). Fixed steps, not agent-decided, so the numbers on the
 * page always describe one known paper set:
 *
 *   1. plan      model → 1–4 English search queries (or "chat": hand back to the tool agent)
 *   2. search    all queries in parallel, fused by rank           (catalog, no model)
 *   3. screen    model keeps the candidates that are on topic
 *   4. build     attributes + supervisors → report blocks          (SQL + pure code)
 *   5. compose   model streams an OpenUI Lang page (genui/catalog.ts), each block checked
 *                against the data; BAB 2 and Sitasi use the plain writer. Gaps are proposed in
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
  type Analysis,
  analyse,
  type BuildInput,
  buildReport,
  countMentions,
  formatMetric,
  type PaperAttributesRow,
} from "./build";
import {
  allowedNumbers,
  composeSystem,
  cutSentences,
  dataText,
  fallbackCharts,
  paperLine,
  resolveBlock,
  salvageChart,
  unknownNumbers,
} from "./compose";
import {
  gatherCandidates,
  loadAbstracts,
  loadAttributes,
  loadSupervisors,
} from "./data";
import {
  elementToSpec,
  leafBlocks,
  parseProgram,
  programMarkdown,
} from "./genui/catalog";
import { createPageChecker } from "./genui/checker";
import { packDataset, unpackAnalysis } from "./genui/dataset";
import type { LayoutBlock, Report, ReportExtra, ResearchStep } from "./schema";

export type PipelineEvent =
  | { type: "research_step"; step: ResearchStep }
  | { type: "report"; report: Report }
  /** The composed blocks so far (null: composing failed, show the fixed layout). */
  | {
      type: "report_layout";
      headline: string | null;
      layout: LayoutBlock[] | null;
    }
  /** The text block being written grew. */
  | { type: "report_text"; index: number; markdown: string }
  /** More of the generated page's program, as the model writes it. */
  | { type: "report_ui"; delta: string }
  /** A statement that replaces one the model wrote (a dropped or repaired block). */
  | { type: "report_ui_patch"; patch: string }
  /** The program streamed so far is void (it was fenced); start again from "". */
  | { type: "report_ui_reset" }
  /** The finished program, patches merged in. */
  | { type: "report_program"; program: string | null }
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
  /**
   * The student's profile as one line (profile/suggestions.ts). Read by the writing steps
   * only, never by planning or screening, so it cannot change which papers are found.
   */
  student?: Promise<string | null>;
  /**
   * The conversation's latest report: a follow-up about the same papers gets a new page
   * over them without searching again.
   */
  previous?: Report | null;
}

/**
 * Append the student line to a system prompt; unchanged when there is none. The line is a
 * promise so its DB read runs during planning and search instead of before the stream starts.
 */
async function withStudent(
  system: string,
  input: PipelineInput,
): Promise<string> {
  const student = await input.student;
  return student ? `${system}\n\n${student}` : system;
}

export type PipelineResult =
  | { kind: "chat" }
  | { kind: "report"; answer: string; report: Report };

const LIMITS = {
  cepat: { queries: 2, screen: 60, relevant: 30 },
  mendalam: { queries: 3, screen: 120, relevant: 60 },
} as const;

const GAPS_TIMEOUT_MS = 25_000;

/** Papers described in full to the writer; the rest only count in the blocks. */
const WRITER_PAPERS = 30;

// ── 1. Plan ──────────────────────────────────────────────────────────

const planSchema = z.object({
  mode: z
    .enum(["report", "followup", "chat"])
    .describe(
      "report (the default; when unsure, choose it): the user asks what Telkom University theses say about a topic (methods, results, trends, datasets, supervisors, gaps, a literature overview), a new topic, or something the earlier papers may not cover, and a question asked again (answer it fresh). followup: only when EARLIER PAPERS is yes and the question can be answered from those same papers: explain, compare, focus on one method or year, recommend which to read, what it means for the student's thesis, or redo the answer differently. chat: only greetings, thanks or acknowledgements ('oke', 'makasih'), and questions about you or how the tool works.",
    ),
  queries: z
    .array(z.string())
    .describe(
      "For report: 2 to 3 concise English search queries for the topic, the first one the most direct, the others synonyms or sub-topics. When the question points back ('topik ini', 'tadi'), take the topic from the conversation. Empty for chat.",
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
      "You route questions for a thesis search tool over the Telkom University catalog. Decide the mode and write English search queries. Students expect an answer page with charts from real papers, so prefer report or followup over chat.",
    prompt: `${recent ? `Conversation so far:\n${recent}\n\n` : ""}EARLIER PAPERS: ${input.previous?.dataset ? `yes, ${input.previous.papers.length} papers about "${input.previous.run.queries[0] ?? ""}"` : "no"}\n\nQuestion: ${input.question}`,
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
    // The answer waits for the gaps: never let a stuck call hold it (it once hung 5 minutes).
    abortSignal: AbortSignal.any(
      [input.signal, AbortSignal.timeout(GAPS_TIMEOUT_MS)].filter(
        (s): s is AbortSignal => !!s,
      ),
    ),
    output: Output.object({ schema: gapsSchema }),
    system: await withStudent(
      "You help an Indonesian student find a thesis topic. From the papers below, propose research gaps: specific angles that these papers rarely or never cover (a data type, a language, a method, an evaluation, an application). Base every gap on what the list shows. Plain Indonesian, no em dashes.",
      input,
    ),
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
    system: await withStudent(
      [WRITER_SYSTEM, formatRule].filter(Boolean).join("\n\n"),
      input,
    ),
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

// ── 5c. Composer ─────────────────────────────────────────────────────

/** Most blocks on one composed page. */
const MAX_BLOCKS: Record<AnswerDepth, number> = { cepat: 5, mendalam: 9 };

/** Formats that are one long piece of writing keep the plain writer. */
const COMPOSED: Record<AnswerFormat, boolean> = {
  otomatis: true,
  laporan: true,
  singkat: true,
  tabel: true,
  bab2: false,
  sitasi: false,
};

const REWRITE_SYSTEM =
  "You fix one paragraph block of an Indonesian research answer. Some numbers in it are not in DATA or the papers' Angka. Rewrite the block so every number comes from DATA or the papers, or drop the claim. Keep the [N] citations, the meaning and the length. Output only the rewritten Markdown.";

/**
 * Stream the model's page (an OpenUI Lang program, genui/catalog.ts) to the browser as it
 * is written, and check every block once its statement is closed: a block whose data
 * cannot be resolved, a repeat or one past the cap is dropped, and prose with numbers the
 * data does not hold is rewritten once (then cut). Each fix is one replacement statement
 * ("patch"), sent to the browser and merged into the stored program.
 */
async function compose(
  input: PipelineInput,
  a: Analysis,
): Promise<{ headline: string | null; program: string; markdown: string }> {
  const check = allowedNumbers(a, [input.question]);
  const papers = a.papers
    .slice(0, WRITER_PAPERS)
    .map((p) => paperLine(p, a.input.attributes.get(p.id)));
  const data = dataText(a);
  const result = streamText({
    model: getModel(),
    abortSignal: input.signal,
    temperature: 0.3,
    providerOptions: STRUCTURED_CALL.providerOptions,
    system: await withStudent(composeSystem(input.format, input.depth), input),
    messages: [
      ...input.history
        .slice(-4)
        .map((t) => ({ role: t.role, content: t.content })),
      {
        role: "user" as const,
        content: [
          `Question: ${input.question}`,
          `DATA:\n${data}`,
          papers.length
            ? `PAPERS:\n${papers.join("\n")}`
            : "PAPERS: none. Answer with one Text block saying the catalog has no thesis on this topic yet, and suggest broader words.",
        ].join("\n\n"),
      },
    ],
  });

  let raw = "";
  let sent = 0;
  let lastFlush = 0;
  const flush = () => {
    if (raw.length === sent) return;
    input.emit({ type: "report_ui", delta: raw.slice(sent) });
    sent = raw.length;
    lastFlush = Date.now();
  };

  const checker = createPageChecker({
    maxBlocks: MAX_BLOCKS[input.depth],
    resolve: (spec) => resolveBlock(spec, a),
    salvage: (spec) => salvageChart(spec, a),
    fallbackCharts: fallbackCharts(input.question, a, input.format),
    unknownNumbers: (markdown) => unknownNumbers(markdown, check),
    repair: async (markdown, bad) => {
      let text = markdown;
      try {
        const out = await generateText({
          model: getModel(),
          ...STRUCTURED_CALL,
          abortSignal: input.signal,
          system: REWRITE_SYSTEM,
          prompt: `Numbers not in the data: ${bad.join(", ")}\n\nDATA:\n${data}\n\nBLOCK:\n${markdown}`,
        });
        text = out.text.trim();
      } catch (error) {
        if (input.signal?.aborted) throw error;
        console.error("[compose] rewrite failed:", error);
      }
      const still = unknownNumbers(text, check);
      if (still.length) {
        console.warn("[compose] cutting sentences with", still);
        text = cutSentences(text, still);
      }
      return text;
    },
    // The patch must follow the statement it replaces: send the text first.
    onPatch: (patch) => {
      flush();
      input.emit({ type: "report_ui_patch", patch });
    },
    warn: console.warn,
  });

  const t0 = Date.now();
  let first = 0;
  for await (const delta of result.textStream) {
    first ||= Date.now() - t0;
    raw += delta;
    checker.update(raw);
    if (Date.now() - lastFlush > 40) flush();
  }
  // Models sometimes fence the program anyway.
  const unfenced = raw.replace(/^\s*```[\w-]*\n/, "").replace(/\n```\s*$/, "");
  if (unfenced !== raw) {
    raw = unfenced;
    sent = 0;
    input.emit({ type: "report_ui_reset" });
  }
  checker.update(raw, true);
  flush();
  const streamed = Date.now() - t0;
  const program = await checker.finish(raw);
  const root = parseProgram(program).root;
  const headline =
    typeof root?.props.headline === "string"
      ? root.props.headline.trim().slice(0, 140) || null
      : null;
  const stats = checker.stats();
  console.info(
    `[compose] first ${first}ms, stream ${streamed}ms (${raw.length} chars), rewrites ${stats.rewrites} ${Date.now() - t0 - streamed}ms, ${stats.blocks} blocks, ${stats.dropped} dropped`,
  );

  // Never an empty page: fall back to the fixed layout's text answer.
  if (!leafBlocks(root).some((b) => elementToSpec(b)?.type === "text")) {
    throw new Error("composer returned no text block");
  }
  input.emit({ type: "report_program", program });
  return { headline, program, markdown: programMarkdown(program) };
}

// ── Run ──────────────────────────────────────────────────────────────

const ID = "id-ID";

/**
 * A follow-up over the papers of the conversation's latest report: the same paper set,
 * recounted from its dataset, gets a new composed page for the new question. Null when
 * there is no such report (older reports carry no dataset) or the format is not composed.
 */
async function followUpPage(
  input: PipelineInput,
): Promise<PipelineResult | null> {
  const previous = input.previous;
  if (!previous?.dataset || !COMPOSED[input.format]) return null;
  const analysis = unpackAnalysis(previous);
  if (!analysis?.papers.length) return null;
  input.emit({
    type: "research_step",
    step: {
      id: "reuse",
      label: "Memakai paper dari jawaban sebelumnya",
      status: "done",
      detail: `${analysis.papers.length} paper`,
    },
  });
  const report: Report = {
    ...previous,
    run: {
      ...previous.run,
      depth: input.depth,
      format: input.format,
      durationMs: null,
    },
    program: "",
    headline: null,
    followUps: null,
  };
  input.emit({ type: "report", report });
  input.emit({
    type: "research_step",
    step: {
      id: "write",
      label: "Menyusun jawaban",
      status: "active",
      detail: null,
    },
  });
  let answer: string;
  let composed: Pick<Report, "headline" | "program" | "dataset">;
  try {
    const page = await compose(input, analysis);
    composed = { headline: page.headline, program: page.program };
    answer = page.markdown;
  } catch (error) {
    if (input.signal?.aborted) throw error;
    console.error(
      "[report] follow-up compose failed, using the fixed layout:",
      error,
    );
    input.emit({ type: "report_program", program: null });
    composed = { headline: null, program: null, dataset: null };
    answer = await write(input, report, analysis.input.attributes);
  }
  input.emit({
    type: "research_step",
    step: {
      id: "write",
      label: "Menyusun jawaban",
      status: "done",
      detail: null,
    },
  });
  const extra: ReportExtra = { gaps: previous.gaps, followUps: null };
  input.emit({ type: "report_extra", extra });
  return {
    kind: "report",
    answer,
    report: { ...report, ...composed, ...extra },
  };
}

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
  if (planned.mode === "followup") {
    const page = await followUpPage(input);
    if (page) return page;
    console.info("[report] no earlier papers to follow up on, searching");
  }
  if (planned.mode === "chat" || planned.queries.length === 0) {
    console.info(
      `[report] planner chose chat for: ${input.question.slice(0, 80)}`,
    );
    return { kind: "chat" };
  }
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
  const buildInput: BuildInput = {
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
  };
  const analysis = analyse(buildInput);
  const report: Report = {
    ...buildReport(buildInput),
    // An empty program tells the client to wait for the page, not draw the fixed layout.
    ...(COMPOSED[input.format]
      ? { program: "", headline: null, dataset: packDataset(buildInput) }
      : {}),
  };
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
  step("write", "Menyusun jawaban", "active");
  let answer: string;
  let composed: Pick<Report, "headline" | "program" | "dataset"> = {};
  if (COMPOSED[input.format]) {
    try {
      const { headline, program, markdown } = await compose(input, analysis);
      composed = { headline, program };
      answer = markdown;
    } catch (error) {
      if (input.signal?.aborted) throw error;
      // The fixed layout still answers; the client drops the half-built page.
      console.error("[report] compose failed, using the fixed layout:", error);
      input.emit({ type: "report_program", program: null });
      composed = { headline: null, program: null, dataset: null };
      answer = await write(input, report, poolAttributes);
    }
  } else {
    answer = await write(input, report, poolAttributes);
  }
  step("write", "Menyusun jawaban", "done");
  const extra = await gapsJob;
  input.emit({ type: "report_extra", extra });

  return {
    kind: "report",
    answer,
    report: { ...report, ...composed, ...extra },
  };
}
