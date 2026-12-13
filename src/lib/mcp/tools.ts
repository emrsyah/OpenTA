/**
 * The MCP tool catalog: names, what the settings page shows, what the client's model
 * reads, and input schemas. Pure (no DB) so the schemas can be unit tested; the handlers
 * live in ./handlers.ts.
 *
 * v1 is read-only (docs/plans/2026-12-06-data-ai-architecture.md §6). Write tools
 * (save to a collection, add to a project) come later, so they are not listed at all.
 *
 * Tool descriptions are in English for the client's model; data comes back as the
 * catalog wrote it (mostly Indonesian). Search is hybrid (embedding + Indonesian
 * full text), so a query in either language works; unlike the chat agent's tool, there
 * is no "query must be English" rule.
 */
import { z } from "zod";

const thesisKinds = ["ta_d3", "skripsi", "tesis", "disertasi"] as const;

const filterShape = {
  kinds: z
    .array(z.enum(thesisKinds))
    .min(1)
    .max(4)
    .optional()
    .describe(
      "Work kinds to include: ta_d3 (D3 final project), skripsi (S1), tesis (S2), disertasi (S3). Default: all four.",
    ),
  year_from: z
    .number()
    .int()
    .min(1990)
    .max(2100)
    .optional()
    .describe("Earliest publication year."),
  year_to: z
    .number()
    .int()
    .min(1990)
    .max(2100)
    .optional()
    .describe("Latest publication year."),
  program: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .optional()
    .describe(
      'Study programme, matched as part of the name, e.g. "S1 Informatika" or "Sistem Informasi".',
    ),
};

const topic = z
  .string()
  .trim()
  .min(2)
  .max(300)
  .describe(
    "Research topic in plain words, Indonesian or English, e.g. 'deteksi hoaks berita' or 'stunting prediction'.",
  );

export const toolInput = {
  search_theses: {
    query: topic,
    ...filterShape,
    supervisor: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .optional()
      .describe("Part of a supervisor's name."),
    limit: z
      .number()
      .int()
      .min(1)
      .max(20)
      .optional()
      .describe("How many results to return (1-20, default 8)."),
  },
  get_thesis: {
    id: z
      .number()
      .int()
      .positive()
      .describe("Catalog id from search_theses or find_supervisors."),
  },
  find_supervisors: {
    topic,
    ...filterShape,
    limit: z
      .number()
      .int()
      .min(1)
      .max(10)
      .optional()
      .describe("How many lecturers to return (1-10, default 5)."),
  },
  topic_stats: {
    topic,
    ...filterShape,
  },
} as const;

export type ToolName = keyof typeof toolInput;

export interface ToolInfo {
  name: ToolName;
  /** Settings page: sentence case, Indonesian. */
  label: string;
  summary: string;
  /** For the client's model. */
  description: string;
}

export const TOOLS: ToolInfo[] = [
  {
    name: "search_theses",
    label: "Cari TA",
    summary:
      "Skripsi, TA, tesis, dan disertasi yang cocok dengan topik dan filter.",
    description:
      "Search Telkom University's catalog of final projects (D3 TA, S1 skripsi, S2 tesis, S3 disertasi) by topic, with optional filters. Returns compact cards: id, title, authors, year, kind, study programme, supervisors, an abstract excerpt, methods, and key figures quoted from the abstract. Use get_thesis for the full abstract of one result.",
  },
  {
    name: "get_thesis",
    label: "Detail TA",
    summary: "Abstrak lengkap, metode, data, temuan, dan angka kunci satu TA.",
    description:
      "Get one thesis by catalog id: full abstract, problem, methods, data source, findings and key figures, each figure with the abstract sentence it was quoted from. Use it before comparing or citing specific numbers.",
  },
  {
    name: "find_supervisors",
    label: "Cari dosen pembimbing",
    summary: "Dosen yang paling sering membimbing TA dengan topik serupa.",
    description:
      "Find lecturers who supervised theses close to a topic, ranked by how many of the best-matching theses they supervised (weighted by match rank). Returns each lecturer's matching thesis count, total supervised theses in the catalog, years, and example theses. The catalog has no expertise groups (KK) or publications, so do not infer them.",
  },
  {
    name: "topic_stats",
    label: "Statistik topik",
    summary:
      "Jumlah TA per tahun, metode, dan jenis penelitian untuk satu topik.",
    description:
      "Counts for a topic, computed from the best-matching theses: theses per year, most used methods, research types, and the median accuracy/F1 per method when abstracts report them. Use it to describe trends and gaps; the counts cover the top matches, not every thesis that mentions the words.",
  },
];

export const TOOL_NAMES = TOOLS.map((t) => t.name);

/** Read-only tools are on for a new key. */
export const DEFAULT_TOOLS: ToolName[] = [...TOOL_NAMES];

export function isToolName(value: unknown): value is ToolName {
  return typeof value === "string" && (TOOL_NAMES as string[]).includes(value);
}

/** Known tool names only, deduplicated, in catalog order. */
export function cleanToolList(value: unknown): ToolName[] | null {
  if (!Array.isArray(value)) return null;
  const wanted = new Set(value.filter(isToolName));
  return TOOL_NAMES.filter((n) => wanted.has(n));
}

/** Shared server instructions: scope and honesty rules the client's model should keep. */
export const SERVER_INSTRUCTIONS = `OpenTA searches the Telkom University library catalog of final projects (D3 TA, S1 skripsi, S2 tesis, S3 disertasi). Scope: only this catalog, not other universities or journals.
- Methods, data sources, findings and key figures were extracted from abstracts. Every key figure is quoted from its abstract; numbers from different theses use different data and are not directly comparable.
- Counts and rankings come from the best-matching theses for a query, not from every thesis in the catalog.
- When a field is null, the abstract does not state it. Say so rather than guessing.
- Cite theses by title, author and year, and give the link when there is one.`;
