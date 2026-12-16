/**
 * The answer report: typed blocks computed from the catalog (never written by the model),
 * streamed to the client and stored in `messages.report`. Client-safe.
 *
 * Every number here comes from SQL over a fixed paper set (src/lib/research/report/build.ts).
 * The model only writes the prose and proposes research gaps; gap counts are recomputed here.
 */
import { z } from "zod";

export const REPORT_VERSION = 1;

const paper = z.object({
  /** Citation number used in the prose: [n]. */
  n: z.number().int(),
  id: z.number().int(),
  title: z.string(),
  authors: z.array(z.string()),
  year: z.number().int().nullable(),
  kind: z.string(),
  abstract: z.string().nullable(),
  accessLink: z.string().nullable(),
  // Reference panel details. Optional: reports stored before these existed still parse.
  supervisors: z.array(z.string()).optional(),
  methods: z.array(z.string()).optional(),
  data: z.string().nullable().optional(),
  metric: z
    .object({ display: z.string(), quote: z.string() })
    .nullable()
    .optional(),
});

const figure = z.object({
  value: z.string(),
  label: z.string(),
  note: z.string(),
});

const countRow = z.object({ label: z.string(), count: z.number().int() });

const metricRow = z.object({
  method: z.string(),
  /** One point per paper: the highest value it reports for this method, as a 0–1 fraction. */
  values: z.array(z.number()),
  median: z.number(),
});

const tableRow = z.object({
  n: z.number().int(),
  methods: z.array(z.string()),
  data: z.string().nullable(),
  metric: z.object({ display: z.string(), quote: z.string() }).nullable(),
  findings: z.string().nullable().optional(),
});

const gap = z.object({
  title: z.string(),
  description: z.string(),
  /** Relevant papers that mention any of the gap's terms (counted here, not by the model). */
  count: z.number().int(),
  query: z.string(),
});

const trendSchema = z.object({
  /** Series A is papers using the chosen method (or all papers); B is the rest ("" = none). */
  seriesA: z.string(),
  seriesB: z.string(),
  years: z.array(
    z.object({
      year: z.number().int(),
      a: z.number().int(),
      b: z.number().int(),
    }),
  ),
});

const metricSchema = z.object({
  metric: z.string(),
  label: z.string(),
  /** "percent" renders 91,2%; "fraction" renders 0,91. */
  unit: z.enum(["percent", "fraction"]),
  papers: z.number().int(),
  rows: z.array(metricRow),
});

const supervisorRow = z.object({
  name: z.string(),
  count: z.number().int(),
  total: z.number().int(),
});

export const TABLE_COLUMNS = [
  "methods",
  "data",
  "metric",
  "year",
  "findings",
] as const;

/**
 * One block of a composed answer, as stored: the model chose it and its settings, and the
 * server resolved its data from the paper set. Text blocks are the only words the model wrote.
 */
export const layoutBlockSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("text"),
    heading: z.string().nullable(),
    markdown: z.string(),
  }),
  z.object({ type: z.literal("figures"), items: z.array(figure) }),
  z.object({
    type: z.literal("methods"),
    items: z.array(countRow),
  }),
  z.object({ type: z.literal("trend"), trend: trendSchema }),
  z.object({ type: z.literal("metric"), metric: metricSchema }),
  z.object({
    type: z.literal("table"),
    title: z.string(),
    columns: z.array(z.enum(TABLE_COLUMNS)),
    metricLabel: z.string().nullable(),
    rows: z.array(tableRow),
  }),
  z.object({
    type: z.literal("papers"),
    title: z.string(),
    items: z.array(
      z.object({ n: z.number().int(), finding: z.string().nullable() }),
    ),
  }),
  z.object({
    type: z.literal("quote"),
    n: z.number().int(),
    text: z.string(),
  }),
  z.object({ type: z.literal("supervisors"), items: z.array(supervisorRow) }),
  z.object({ type: z.literal("research_types"), items: z.array(countRow) }),
  /** Filled from `gaps` once they are proposed. */
  z.object({ type: z.literal("gaps") }),
]);
export type LayoutBlock = z.infer<typeof layoutBlockSchema>;

/** One paper's stored attributes (build.ts PaperAttributesRow), shipped so the page can re-slice. */
const attributesRow = z.object({
  researchType: z.string(),
  problem: z.string(),
  methods: z.array(z.string()),
  dataSource: z.string().nullable(),
  findings: z.string().nullable(),
  keyFigures: z.array(
    z.object({
      metric: z.string(),
      label: z.string(),
      value: z.number(),
      display: z.string(),
      context: z.string().nullable(),
      quote: z.string(),
    }),
  ),
  keywords: z.array(z.string()),
});

/**
 * The inputs of analyse() for the relevant papers only, so the browser computes exactly
 * what the server computed (and more slices of it) without another request.
 */
export const datasetSchema = z.object({
  /** By catalog id. */
  attributes: z.record(z.string(), attributesRow),
  supervisors: z.array(
    z.object({
      catalogId: z.number().int(),
      name: z.string(),
      total: z.number().int(),
    }),
  ),
});
export type Dataset = z.infer<typeof datasetSchema>;

export const reportSchema = z.object({
  version: z.literal(REPORT_VERSION),
  run: z.object({
    depth: z.enum(["cepat", "mendalam"]),
    format: z.string(),
    queries: z.array(z.string()),
    /** Unique catalog rows returned by all searches. */
    found: z.number().int(),
    /** Papers kept after screening (the set every block is computed over). */
    relevant: z.number().int(),
    /** False when screening failed and the set is just the top-ranked results. */
    screened: z.boolean(),
    durationMs: z.number().int().nullable(),
  }),
  papers: z.array(paper),
  figures: z.array(figure),
  methods: z.object({ items: z.array(countRow) }).nullable(),
  trend: trendSchema.nullable(),
  metric: metricSchema.nullable(),
  table: z
    .object({
      metricLabel: z.string().nullable(),
      rows: z.array(tableRow),
    })
    .nullable(),
  supervisors: z.array(supervisorRow).nullable(),
  researchTypes: z.array(countRow).nullable(),
  gaps: z.array(gap).nullable(),
  followUps: z.array(z.string()).nullable(),
  /**
   * A composed answer: the headline and the blocks the model chose, in order. Absent on
   * reports from before composing (and on BAB 2 / citation formats), which use the fixed
   * layout built from the fields above.
   */
  headline: z.string().nullable().optional(),
  layout: z.array(layoutBlockSchema).nullable().optional(),
  /**
   * A generated page: an OpenUI Lang program (genui/catalog.ts) whose data blocks are
   * resolved from `dataset`. "" while it is being composed; null when composing failed
   * (the fixed layout answers). Absent on older reports.
   */
  program: z.string().nullable().optional(),
  dataset: datasetSchema.nullable().optional(),
});

export type Report = z.infer<typeof reportSchema>;
export type ReportPaper = z.infer<typeof paper>;
export type ReportExtra = Pick<Report, "gaps" | "followUps">;

/** One row of the research steps list ("Langkah riset"). */
export const researchStepSchema = z.object({
  id: z.string(),
  label: z.string(),
  status: z.enum(["active", "done", "failed"]),
  detail: z.string().nullable(),
});
export type ResearchStep = z.infer<typeof researchStepSchema>;

/** Parse a stored or streamed report; null for older or malformed rows. */
export function parseReport(value: unknown): Report | null {
  const r = reportSchema.safeParse(value);
  return r.success ? r.data : null;
}
