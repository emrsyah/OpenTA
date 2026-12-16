/**
 * The answer page as an OpenUI Lang program (https://www.openui.com). The model writes
 * `root = Page(...)` and one statement per block; it only picks blocks and their settings
 * and writes the prose. Every number a data block shows is resolved from the paper set
 * (compose.ts → resolveBlock), on the server to validate and in the browser to render, so
 * the browser can re-slice the same data when the student interacts (focus a method,
 * switch the metric) without another model call.
 *
 * Client-safe and React-free: the server builds its prompt and parser from these specs,
 * the browser builds its renderers from the same specs (components/beranda/report/genui).
 */
import {
  createLibrary,
  createParser,
  type DefinedComponent,
  defineComponent,
  type ElementNode,
  split,
  tokenize,
} from "@openuidev/lang-core";
import { z } from "zod";
import type { BlockSpec } from "../compose";
import { TABLE_COLUMNS } from "../schema";

export const METRIC_KEYS = [
  "akurasi",
  "F1",
  "presisi",
  "recall",
  "AUC",
] as const;

const ask = z
  .string()
  .describe(
    "Optional. One short Indonesian question the student would ask next after seeing this block; shown as a button that asks it.",
  );

// ── Props, in positional order (required first) ─────────────────────

export const PROPS = {
  Text: z
    .object({
      markdown: z
        .string()
        .describe("Indonesian prose, 1 to 3 short paragraphs, citing [N]."),
      heading: z
        .string()
        .describe("Short heading. Leave it out for the first block."),
    })
    .partial({ heading: true }),
  Note: z.object({
    markdown: z
      .string()
      .describe("One or two sentences: a caveat about the evidence."),
  }),
  Figures: z.object({
    ids: z.array(z.string()).describe("1 to 4 ids from FIGURES."),
  }),
  Methods: z
    .object({
      limit: z.number().describe("How many methods to show, 3 to 8."),
      ask,
    })
    .partial(),
  Trend: z
    .object({
      split: z
        .string()
        .describe("A method from METHODS to split each year by."),
      ask,
    })
    .partial(),
  Metric: z.object({ metric: z.enum(METRIC_KEYS), ask }).partial({ ask: true }),
  Table: z
    .object({
      title: z.string().describe("What the table compares, Indonesian."),
      papers: z.array(z.number()).describe("2 to 8 paper numbers."),
      columns: z.array(z.enum(TABLE_COLUMNS)),
      ask,
    })
    .partial({ columns: true, ask: true }),
  Papers: z.object({
    title: z.string().describe("Why these papers, Indonesian."),
    papers: z.array(z.number()).describe("1 to 6 paper numbers."),
  }),
  Quote: z.object({ paper: z.number().describe("A paper number.") }),
  Supervisors: z.object({ ask }).partial(),
  ResearchTypes: z.object({}),
  Gaps: z.object({}),
} as const;

export type LeafName = keyof typeof PROPS;
export type ComponentName = LeafName | "Row" | "Page";

/** What each block is for; read by the model next to its signature. */
const DESCRIPTION: Record<ComponentName, string> = {
  Page: "The answer page. headline: one Indonesian sentence stating the main finding, sentence case, at most 90 characters, no citation.",
  Text: "Prose. The first block is always Text without heading: the direct answer in 2 to 4 sentences with the key numbers and citations. Later Text explains what a block above means or adds evidence; never describes a chart or table itself.",
  Note: "A short caveat, e.g. few relevant papers or results that cannot be compared. At most one.",
  Figures:
    "1 to 4 headline numbers picked by id from FIGURES. For 'berapa banyak / seberapa umum'.",
  Methods:
    "Bar chart of papers per method. For 'metode apa yang dipakai'. The student can click a bar to highlight that method across the page.",
  Trend:
    "Columns of papers per year, optionally split by one method. For trends and 'makin populer?'.",
  Metric:
    "Each paper's reported value of one metric, grouped by method, with medians. For 'akurasi/hasil terbaik'. Only metrics in METRICS with per-method rows.",
  Table:
    "Comparison of chosen papers. columns from: methods, data (dataset), metric (most reported metric), year, findings. For 'bandingkan' and 'dataset apa'.",
  Papers:
    "Cards for a few papers with their main finding. For 'paper mana yang…' or what to read first.",
  Quote:
    "One paper's own finding sentence, as a quote. For one striking result.",
  Supervisors:
    "Lecturers who supervised the most of these papers. For 'siapa pembimbing'.",
  ResearchTypes:
    "Counts per research type (eksperimen, pengembangan sistem, survei…).",
  Gaps: "Research gaps in these papers, each with how many papers touch it. For 'topik/celah riset'.",
  Row: "Two of Methods, Trend, Supervisors, ResearchTypes side by side. Use it when two such blocks follow each other.",
};

/** Blocks that fit half a row. */
export const HALF_BLOCKS = [
  "Methods",
  "Trend",
  "Supervisors",
  "ResearchTypes",
] as const satisfies readonly LeafName[];

// ── Library ──────────────────────────────────────────────────────────

export type Define<C> = (config: {
  name: string;
  props: z.ZodObject;
  description: string;
  component: C;
}) => DefinedComponent<z.ZodObject, C>;

/**
 * The page's components with renderers from `render`. The server passes no renderers
 * (prompt and parser only); the browser passes its React components.
 */
export function reportComponents<C>(
  define: Define<C>,
  render: (name: ComponentName) => C,
): DefinedComponent<z.ZodObject, C>[] {
  const leaf = Object.fromEntries(
    (Object.keys(PROPS) as LeafName[]).map((name) => [
      name,
      define({
        name,
        props: PROPS[name],
        description: DESCRIPTION[name],
        component: render(name),
      }),
    ]),
  ) as Record<LeafName, DefinedComponent<z.ZodObject, C>>;
  const row = define({
    name: "Row",
    props: z.object({
      blocks: z.array(z.union(HALF_BLOCKS.map((n) => leaf[n].ref))),
    }),
    description: DESCRIPTION.Row,
    component: render("Row"),
  });
  const page = define({
    name: "Page",
    props: z.object({
      headline: z.string(),
      blocks: z.array(
        z.union([...Object.values(leaf).map((c) => c.ref), row.ref]),
      ),
    }),
    description: DESCRIPTION.Page,
    component: render("Page"),
  });
  return [page, ...Object.values(leaf), row];
}

/** Prompt and parser library for the server (no renderers). */
export const promptLibrary = createLibrary({
  root: "Page",
  components: reportComponents<null>(
    defineComponent as unknown as Define<null>,
    () => null,
  ),
});

const EXAMPLE = `root = Page("CNN paling sering dipakai dan akurasinya paling tinggi", [answer, row, metric, why])
answer = Text("Dari 24 paper relevan, CNN paling sering dipakai [3][7] ...")
row = Row([methods, trend])
methods = Methods(6, "Kenapa CNN lebih sering dipakai daripada SVM?")
trend = Trend("CNN")
metric = Metric("akurasi")
why = Text("Akurasi tinggi CNN sebagian besar diukur di dataset kecil [7] ...", "Apa artinya untuk TA kamu")`;

const EXAMPLE_NARROW = `root = Page("IndoBERT baru banyak dipakai sejak 2022", [answer, trend, papers])
answer = Text("IndoBERT dipakai di 4 paper, semuanya terbit sejak 2022 [2][5] ...")
trend = Trend("IndoBERT", "Kenapa IndoBERT baru populer belakangan?")
papers = Papers("Paper IndoBERT yang paling dekat dengan topikmu", [2, 5, 9])`;

// ── Mapping a parsed block to a spec ─────────────────────────────────

const str = (v: unknown) => (typeof v === "string" ? v : null);
const nums = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : [];
const strs = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

/**
 * A parsed leaf block → the spec resolveBlock() understands (Note maps to text).
 * Null when a required prop is missing or the block is not a leaf.
 */
export function elementToSpec(el: ElementNode): BlockSpec | null {
  const p = el.props;
  switch (el.typeName as ComponentName) {
    case "Text":
    case "Note": {
      const markdown = str(p.markdown);
      return markdown === null
        ? null
        : { type: "text", heading: str(p.heading), markdown };
    }
    case "Figures":
      return { type: "figures", ids: strs(p.ids) };
    case "Methods":
      return {
        type: "methods",
        limit: typeof p.limit === "number" ? p.limit : 6,
      };
    case "Trend":
      return { type: "trend", split_by_method: str(p.split) };
    case "Metric": {
      const metric = METRIC_KEYS.find((k) => k === p.metric);
      return metric ? { type: "metric", metric } : null;
    }
    case "Table": {
      const title = str(p.title);
      const columns = strs(p.columns).filter(
        (c): c is (typeof TABLE_COLUMNS)[number] =>
          (TABLE_COLUMNS as readonly string[]).includes(c),
      );
      return title === null
        ? null
        : { type: "table", title, papers: nums(p.papers), columns };
    }
    case "Papers": {
      const title = str(p.title);
      return title === null
        ? null
        : { type: "papers", title, papers: nums(p.papers) };
    }
    case "Quote":
      return typeof p.paper === "number"
        ? { type: "quote", paper: p.paper }
        : null;
    case "Supervisors":
      return { type: "supervisors" };
    case "ResearchTypes":
      return { type: "research_types" };
    case "Gaps":
      return { type: "gaps" };
    default:
      return null;
  }
}

/** Leaf blocks of a page in reading order (a Row's blocks in place of the Row). */
export function leafBlocks(root: ElementNode | null): ElementNode[] {
  const out: ElementNode[] = [];
  const blocks = Array.isArray(root?.props.blocks) ? root.props.blocks : [];
  for (const b of blocks) {
    if (!isElement(b)) continue;
    if (b.typeName === "Row") {
      for (const c of Array.isArray(b.props.blocks) ? b.props.blocks : [])
        if (isElement(c)) out.push(c);
    } else out.push(b);
  }
  return out;
}

function isElement(v: unknown): v is ElementNode {
  return (
    typeof v === "object" &&
    v !== null &&
    (v as { type?: unknown }).type === "element"
  );
}

// ── Writing statements ───────────────────────────────────────────────

/** A value as Lang. Blocks defined by their own statement are written as references. */
function literal(v: unknown, owner: string): string {
  if (v === null || v === undefined) return "null";
  if (typeof v === "string") return JSON.stringify(v);
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v))
    return `[${v
      .filter((x) => x !== null && x !== undefined)
      .map((x) => literal(x, owner))
      .join(", ")}]`;
  if (isElement(v))
    return v.statementId && v.statementId !== owner
      ? v.statementId
      : call(v, owner);
  return "null";
}

/** `Name(arg, …)` with the props in positional order, trailing missing ones left out. */
function call(el: ElementNode, owner: string): string {
  const shape =
    el.typeName === "Row"
      ? ["blocks"]
      : el.typeName === "Page"
        ? ["headline", "blocks"]
        : Object.keys(PROPS[el.typeName as LeafName]?.shape ?? {});
  const args = shape.map((k) => el.props[k]);
  while (args.length && (args.at(-1) === undefined || args.at(-1) === null))
    args.pop();
  return `${el.typeName}(${args.map((a) => literal(a, owner)).join(", ")})`;
}

/** One statement that replaces `id` (later definitions win when the program is parsed). */
export function statement(id: string, el: ElementNode | null): string {
  return `${id} = ${el ? call(el, id) : "null"}`;
}

/**
 * The program to render: the model's text with the server's patches placed after its last
 * complete statement, so they win over what they replace while the statement being
 * written stays last (and keeps streaming).
 */
export function composeProgram(raw: string, patches: string[]): string {
  if (!patches.length) return raw;
  const cut = completeLength(raw);
  const before = raw.slice(0, cut).replace(/\s+$/, "");
  return `${before}\n${patches.join("\n")}\n${raw.slice(cut).replace(/^\s+/, "")}`;
}

/** Length of the prefix of `raw` made of complete statements (each closed by a newline). */
export function completeLength(raw: string): number {
  let cut = 0;
  for (const s of split(tokenize(raw)))
    if (s.end !== undefined && s.end < raw.length) cut = s.end + 1;
  return cut;
}

// ── Reading a finished program ───────────────────────────────────────

let parser: ReturnType<typeof createParser> | null = null;

export function parseProgram(program: string) {
  parser ??= createParser(promptLibrary.toJSONSchema(), "Page");
  return parser.parse(program);
}

/** The page as Markdown (copy, history, the next turn's context): headline and prose. */
export function programMarkdown(program: string): string {
  const root = parseProgram(program).root;
  const headline =
    typeof root?.props.headline === "string" ? root.props.headline : null;
  const parts = headline ? [`# ${headline}`] : [];
  for (const b of leafBlocks(root)) {
    const spec = elementToSpec(b);
    if (spec?.type !== "text") continue;
    parts.push(
      spec.heading ? `## ${spec.heading}\n\n${spec.markdown}` : spec.markdown,
    );
  }
  return parts.join("\n\n");
}

// ── The composer's system prompt ─────────────────────────────────────

export function genuiPrompt(rules: string, extra: string[]): string {
  return promptLibrary.prompt({
    preamble: rules,
    examples: [EXAMPLE, EXAMPLE_NARROW],
    additionalRules: [
      "Write one statement per block and reference it from Page or Row; never write a block inline.",
      "Strings use double quotes; escape quotes inside with a backslash. Write paragraphs inside one string separated by \\n\\n.",
      "Use each data block at most once. Never invent ids, method names or paper numbers that DATA and PAPERS do not list.",
      "Give at most two blocks an ask question, and only where the next question is obvious.",
      ...extra,
    ],
  });
}
