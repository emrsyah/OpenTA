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
});

const gap = z.object({
  title: z.string(),
  description: z.string(),
  /** Relevant papers that mention any of the gap's terms (counted here, not by the model). */
  count: z.number().int(),
  query: z.string(),
});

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
  trend: z
    .object({
      /** Series A is papers using the leading method; B is the rest. */
      seriesA: z.string(),
      seriesB: z.string(),
      years: z.array(
        z.object({
          year: z.number().int(),
          a: z.number().int(),
          b: z.number().int(),
        }),
      ),
    })
    .nullable(),
  metric: z
    .object({
      metric: z.string(),
      label: z.string(),
      /** "percent" renders 91,2%; "fraction" renders 0,91. */
      unit: z.enum(["percent", "fraction"]),
      papers: z.number().int(),
      rows: z.array(metricRow),
    })
    .nullable(),
  table: z
    .object({
      metricLabel: z.string().nullable(),
      rows: z.array(tableRow),
    })
    .nullable(),
  supervisors: z
    .array(
      z.object({
        name: z.string(),
        count: z.number().int(),
        total: z.number().int(),
      }),
    )
    .nullable(),
  researchTypes: z.array(countRow).nullable(),
  gaps: z.array(gap).nullable(),
  followUps: z.array(z.string()).nullable(),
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
