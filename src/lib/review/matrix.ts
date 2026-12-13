/**
 * Matriks: one row per included paper, one column per thing to extract.
 * Preset columns (Metode, Data, Angka kunci, Temuan) read paper_attributes: instant and
 * free. Columns the student adds are filled by the model from the abstract, with a quote
 * that must be in the abstract; a cell the student edits or confirms is stored as theirs.
 */
import { createHash } from "node:crypto";
import { generateText, Output } from "ai";
import { and, asc, eq, inArray, isNull, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  type CellStatus,
  extractionCells,
  extractionColumns,
  type PresetKey,
  paperAttributes,
  reviewPapers,
  type ValueKind,
} from "@/db/schema";
import { DEFAULT_MODEL, getModel, STRUCTURED_CALL } from "@/lib/ai/model";
import { csvTable } from "@/lib/cite";
import { ENRICH_PROMPT_VERSION, enrichAbstract } from "@/lib/research/enrich";
import { getPapers } from "@/lib/research/search";
import { quoteIn } from "./screen";
import { displayTitle, readableAbstract as readable } from "./shared";

const PROMPT_VERSION = 2;
const FILL_BATCH = 6;
const CALL_TIMEOUT_MS = 60_000;

export const PRESETS: Array<{
  preset: PresetKey;
  label: string;
  valueKind: ValueKind;
}> = [
  { preset: "methods", label: "Metode", valueKind: "list" },
  { preset: "data", label: "Data", valueKind: "text" },
  { preset: "figures", label: "Angka kunci", valueKind: "list" },
  { preset: "findings", label: "Temuan", valueKind: "text" },
];

export interface MatrixColumn {
  id: number;
  label: string;
  instruction: string | null;
  valueKind: ValueKind;
  preset: PresetKey | null;
}

export interface MatrixCell {
  value: string | null;
  quote: string | null;
  note: string | null;
  /**
   * "filling": not read yet (a model column, or a paper the catalog has not enriched).
   * "catalog": extracted when the catalog was enriched, without a quote; the student
   * can confirm it ("Tandai benar").
   */
  status: CellStatus | "filling" | "catalog";
  editedByUser: boolean;
  /** Where the value came from, for the evidence popover. */
  source: "attributes" | "model" | "student";
}

export interface MatrixRow {
  catalogId: number;
  title: string;
  authors: string[];
  year: number | null;
  kind: string;
  cells: Record<number, MatrixCell>;
}

export interface Matrix {
  columns: MatrixColumn[];
  rows: MatrixRow[];
}

/** Preset columns are made the first time the matrix is opened. */
async function ensurePresets(projectId: number) {
  await db.execute(sql`
    insert into extraction_columns (project_id, position, label, value_kind, preset)
    select ${projectId}, p.position, p.label, p.value_kind, p.preset
    from (values ${sql.join(
      PRESETS.map(
        (p, i) =>
          sql`(${i}::smallint, ${p.label}, ${p.valueKind}, ${p.preset})`,
      ),
      sql`, `,
    )}) as p(position, label, value_kind, preset)
    where not exists (
      select 1 from extraction_columns c where c.project_id = ${projectId} and c.preset is not null
    )
    on conflict do nothing`);
}

const ENRICH_BATCH = 4;

/**
 * Half the catalog is not enriched yet. When such a paper enters the matrix, enrich it
 * now with the catalog's own extractor (same prompt, same figure checks) and store it,
 * so every other feature gets it too. The Matriks tab calls this in a loop.
 */
export async function enrichIncluded(
  projectId: number,
): Promise<{ enriched: number; remaining: number }> {
  const missing = await db
    .select({ catalogId: reviewPapers.catalogId })
    .from(reviewPapers)
    .leftJoin(
      paperAttributes,
      eq(paperAttributes.catalogId, reviewPapers.catalogId),
    )
    .where(
      and(
        eq(reviewPapers.projectId, projectId),
        eq(reviewPapers.decision, "include"),
        isNull(paperAttributes.catalogId),
      ),
    )
    .orderBy(asc(reviewPapers.rank));
  const papers = (await getPapers(missing.map((m) => m.catalogId))).filter(
    (p) => readable(p.abstract),
  );
  const batch = papers.slice(0, ENRICH_BATCH);
  const model = process.env.AGENT_MODEL ?? DEFAULT_MODEL;
  const results = await Promise.allSettled(
    batch.map((p) =>
      enrichAbstract({
        title: p.title,
        abstract: p.abstract?.trim() ?? "",
        model,
      }).then((r) => ({ id: p.id, r })),
    ),
  );
  const rows = results.flatMap((x) =>
    x.status === "fulfilled"
      ? [
          {
            catalogId: x.value.id,
            researchType: x.value.r.output.research_type,
            problem: x.value.r.output.problem,
            methods: x.value.r.output.methods.slice(0, 6),
            dataSource: x.value.r.output.data_source,
            findings: x.value.r.output.findings,
            keyFigures: x.value.r.output.key_figures,
            keywords: x.value.r.output.keywords.slice(0, 8),
            language: x.value.r.output.language,
            dropped: x.value.r.dropped.length ? x.value.r.dropped : null,
            method: "on-demand",
            model,
            promptVersion: ENRICH_PROMPT_VERSION,
          },
        ]
      : [],
  );
  for (const x of results) {
    if (x.status === "rejected") {
      console.error("[review/enrich] failed:", x.reason);
    }
  }
  if (rows.length) {
    await db.insert(paperAttributes).values(rows).onConflictDoNothing();
  }
  if (batch.length && !rows.length) throw new Error("enrichment failed");
  return { enriched: rows.length, remaining: papers.length - batch.length };
}

type Attr = typeof paperAttributes.$inferSelect;

/** A preset cell straight from the enriched attributes. */
export function presetCell(preset: PresetKey, a: Attr | undefined): MatrixCell {
  const base = {
    editedByUser: false,
    source: "attributes" as const,
    note: null,
  };
  const empty: MatrixCell = {
    ...base,
    value: null,
    quote: null,
    status: "not_in_abstract",
  };
  if (!a) return empty;
  switch (preset) {
    case "methods":
      return a.methods.length
        ? {
            ...base,
            value: a.methods.join(", "),
            quote: null,
            status: "catalog",
          }
        : empty;
    case "data":
      return a.dataSource
        ? { ...base, value: a.dataSource, quote: null, status: "catalog" }
        : empty;
    case "findings":
      return a.findings
        ? { ...base, value: a.findings, quote: null, status: "catalog" }
        : empty;
    case "figures": {
      const f = a.keyFigures;
      if (!f.length) return empty;
      return {
        ...base,
        value: f.map((x) => `${x.label} ${x.display}`).join("; "),
        // Every figure was checked against its quote when the catalog was enriched.
        quote: f.map((x) => x.quote).join(" … "),
        note: "Setiap angka sudah dicek dengan kalimat aslinya di abstrak.",
        status: "verified",
      };
    }
  }
}

export async function getMatrix(projectId: number): Promise<Matrix> {
  await ensurePresets(projectId);
  const [columns, included] = await Promise.all([
    db
      .select()
      .from(extractionColumns)
      .where(eq(extractionColumns.projectId, projectId))
      .orderBy(asc(extractionColumns.position), asc(extractionColumns.id)),
    db
      .select({ catalogId: reviewPapers.catalogId })
      .from(reviewPapers)
      .where(
        and(
          eq(reviewPapers.projectId, projectId),
          eq(reviewPapers.decision, "include"),
        ),
      )
      .orderBy(asc(reviewPapers.rank)),
  ]);
  const ids = included.map((r) => r.catalogId);
  const colIds = columns.map((c) => c.id);
  const [papers, attrs, cells] = await Promise.all([
    getPapers(ids),
    ids.length
      ? db
          .select()
          .from(paperAttributes)
          .where(inArray(paperAttributes.catalogId, ids))
      : [],
    ids.length && colIds.length
      ? db
          .select()
          .from(extractionCells)
          .where(
            and(
              inArray(extractionCells.columnId, colIds),
              inArray(extractionCells.catalogId, ids),
            ),
          )
      : [],
  ]);
  const attrOf = new Map(attrs.map((a) => [a.catalogId, a]));
  const cellOf = new Map(cells.map((c) => [`${c.columnId}:${c.catalogId}`, c]));

  return {
    columns: columns.map((c) => ({
      id: c.id,
      label: c.label,
      instruction: c.instruction,
      valueKind: c.valueKind,
      preset: c.preset,
    })),
    rows: papers.map((p) => {
      const row: Record<number, MatrixCell> = {};
      for (const c of columns) {
        const stored = cellOf.get(`${c.id}:${p.id}`);
        if (stored) {
          row[c.id] = {
            value: stored.value,
            quote: stored.quote,
            note: stored.note,
            status: stored.status,
            editedByUser: stored.editedByUser,
            source: stored.editedByUser
              ? "student"
              : c.preset
                ? "attributes"
                : "model",
          };
        } else if (c.preset) {
          const a = attrOf.get(p.id);
          row[c.id] =
            a || !readable(p.abstract)
              ? presetCell(c.preset, a)
              : { ...presetCell(c.preset, a), status: "filling" };
          if (!a && !readable(p.abstract)) {
            row[c.id].note = "Abstraknya kosong atau terlalu pendek.";
          }
        } else {
          row[c.id] = {
            value: null,
            quote: null,
            note: null,
            status: "filling",
            editedByUser: false,
            source: "model",
          };
        }
      }
      return {
        catalogId: p.id,
        title: p.title,
        authors: p.authors,
        year: p.year,
        kind: p.kind,
        cells: row,
      };
    }),
  };
}

export async function addColumn(
  projectId: number,
  input: { label: string; instruction: string; valueKind: ValueKind },
): Promise<number> {
  const [row] = await db.execute<{ id: number }>(sql`
    insert into extraction_columns (project_id, position, label, instruction, value_kind)
    select ${projectId}, coalesce(max(position), -1) + 1, ${input.label}, ${input.instruction}, ${input.valueKind}
    from extraction_columns where project_id = ${projectId}
    returning id`);
  return row.id;
}

export async function deleteColumn(projectId: number, columnId: number) {
  const deleted = await db
    .delete(extractionColumns)
    .where(
      and(
        eq(extractionColumns.id, columnId),
        eq(extractionColumns.projectId, projectId),
        sql`${extractionColumns.preset} is null`,
      ),
    )
    .returning({ id: extractionColumns.id });
  return deleted.length > 0;
}

/**
 * One student's answers are reused only in that student's own projects: a column's
 * label and instruction go into the prompt, so another student's text must never
 * decide what this student sees.
 */
export function cacheKey(
  userId: string,
  label: string,
  instruction: string,
  valueKind: ValueKind,
  catalogId: number,
) {
  const norm = (s: string) => s.trim().toLowerCase();
  return createHash("sha256")
    .update(
      [
        PROMPT_VERSION,
        userId,
        valueKind,
        norm(label),
        norm(instruction),
        catalogId,
      ].join("\n"),
    )
    .digest("hex")
    .slice(0, 32);
}

const fillSchema = z.object({
  papers: z.array(
    z.object({
      paper: z.number().int().describe("The paper's number, P1 = 1."),
      found: z
        .boolean()
        .describe("False when the abstract does not say it. Never guess."),
      value: z
        .string()
        .describe(
          "The answer in Indonesian, as short as possible (a few words, a number with its unit, or a comma-separated list). Empty when not found.",
        ),
      quote: z
        .string()
        .describe(
          "The exact words from the abstract the value comes from, copied character for character, at most 30 words. Empty when not found.",
        ),
      note: z
        .string()
        .describe(
          "Only when needed: one short Indonesian sentence on how the value was read (e.g. which of two numbers). Empty otherwise.",
        ),
    }),
  ),
});

const KIND_HINT: Record<ValueKind, string> = {
  text: "a short phrase",
  number: "one number as written in the abstract, with its unit",
  list: "a comma-separated list",
};

export interface FillResult {
  filled: number;
  remaining: number;
}

/** Fills the next batch of included papers that have no cell yet in this column. */
export async function fillColumn(
  projectId: number,
  userId: string,
  columnId: number,
  signal?: AbortSignal,
): Promise<FillResult> {
  const [column] = await db
    .select()
    .from(extractionColumns)
    .where(
      and(
        eq(extractionColumns.id, columnId),
        eq(extractionColumns.projectId, projectId),
      ),
    );
  if (!column || column.preset || !column.instruction) {
    return { filled: 0, remaining: 0 };
  }
  const instruction = column.instruction;
  const done = db
    .select({ id: extractionCells.catalogId })
    .from(extractionCells)
    .where(eq(extractionCells.columnId, columnId));
  const todo = await db
    .select({ catalogId: reviewPapers.catalogId })
    .from(reviewPapers)
    .where(
      and(
        eq(reviewPapers.projectId, projectId),
        eq(reviewPapers.decision, "include"),
        notInArray(reviewPapers.catalogId, done),
      ),
    )
    .orderBy(asc(reviewPapers.rank));
  if (!todo.length) return { filled: 0, remaining: 0 };
  const batch = todo.slice(0, FILL_BATCH).map((t) => t.catalogId);

  // The same column on the same paper in another of this student's projects: reuse it.
  const keys = new Map(
    batch.map((id) => [
      id,
      cacheKey(userId, column.label, instruction, column.valueKind, id),
    ]),
  );
  const cached = await db
    .selectDistinctOn([extractionCells.cacheKey])
    .from(extractionCells)
    .where(
      and(
        inArray(extractionCells.cacheKey, [...keys.values()]),
        eq(extractionCells.editedByUser, false),
      ),
    );
  const cachedOf = new Map(cached.map((c) => [c.cacheKey, c]));

  const rows: Array<typeof extractionCells.$inferInsert> = [];
  const ask: number[] = [];
  for (const id of batch) {
    const hit = cachedOf.get(keys.get(id) ?? "");
    if (hit) {
      rows.push({
        columnId,
        catalogId: id,
        value: hit.value,
        valueNum: hit.valueNum,
        quote: hit.quote,
        note: hit.note,
        status: hit.status === "verified" ? "needs_check" : hit.status,
        cacheKey: hit.cacheKey,
      });
    } else ask.push(id);
  }

  if (ask.length) {
    const papers = await getPapers(ask);
    const withText = papers.filter((p) => readable(p.abstract));
    const answers = new Map<
      number,
      z.infer<typeof fillSchema>["papers"][number]
    >();
    if (withText.length) {
      const timeout = AbortSignal.timeout(CALL_TIMEOUT_MS);
      const { output } = await generateText({
        model: getModel(),
        ...STRUCTURED_CALL,
        maxRetries: 1,
        abortSignal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        output: Output.object({ schema: fillSchema }),
        system:
          "You extract one piece of information from thesis abstracts for a student's literature review matrix. Answer only from each abstract, quote it exactly, and say not found rather than guess.",
        prompt: [
          `Column: ${column.label}`,
          `What to extract: ${instruction}`,
          `Answer as: ${KIND_HINT[column.valueKind]}`,
          "",
          "Papers:",
          ...withText.map(
            (p, i) => `P${i + 1}. ${p.title}\nAbstract: ${p.abstract?.trim()}`,
          ),
        ].join("\n"),
      });
      for (const a of output.papers) {
        const p = withText[a.paper - 1];
        if (p) answers.set(p.id, a);
      }
    }
    for (const id of ask) {
      const paper = papers.find((p) => p.id === id);
      const a = answers.get(id);
      const quote =
        a?.found && paper?.abstract ? quoteIn(paper.abstract, a.quote) : null;
      const value = a?.found ? a.value.trim() : "";
      const found = !!(a?.found && value);
      const num = column.valueKind === "number" ? parseNumber(value) : null;
      rows.push({
        columnId,
        catalogId: id,
        value: found ? value : null,
        valueNum: num,
        quote,
        note: !readable(paper?.abstract)
          ? "Abstraknya kosong atau terlalu pendek."
          : !a
            ? "Belum terbaca otomatis. Isi sendiri jika abstraknya menyebutkannya."
            : found && !quote
              ? "Kutipannya tidak ditemukan di abstrak; cek isinya."
              : a.note.trim() || null,
        status: found ? "needs_check" : "not_in_abstract",
        // Only a real answer is worth reusing; a skipped paper is asked again next time.
        cacheKey: a && readable(paper?.abstract) ? keys.get(id) : null,
      });
    }
  }

  if (rows.length) {
    await db.insert(extractionCells).values(rows).onConflictDoNothing();
  }
  return { filled: batch.length, remaining: todo.length - batch.length };
}

/** "92,5%" → 92.5, "1.200 data" → 1200, "p = 0,001" → 0.001. */
export function parseNumber(s: string): number | null {
  // A minus right after a letter is a hyphen ("COVID-19"), not a sign.
  const m = s.match(/(?<![\p{L}\d])-?\d[\d.,]*/u);
  if (!m) return null;
  let n = m[0].replace(/[.,]$/, "");
  const zero = /^-?0[.,]/.test(n); // "0,875" and "0.875" are always decimals
  if (n.includes(",") && n.includes(".")) {
    // Both separators: the last one is the decimal mark.
    n =
      n.lastIndexOf(",") > n.lastIndexOf(".")
        ? n.replace(/\./g, "").replace(",", ".")
        : n.replace(/,/g, "");
  } else if (/^-?\d+,\d+$/.test(n) && (zero || !/,\d{3}$/.test(n))) {
    n = n.replace(",", ".");
  } else if (!zero && /^-?\d{1,3}(\.\d{3})+$/.test(n)) {
    n = n.replace(/\./g, "");
  } else {
    n = n.replace(/,/g, "");
  }
  const v = Number(n);
  return Number.isFinite(v) ? v : null;
}

/** The student edits or confirms a cell; it becomes theirs and is never overwritten. */
export async function updateCell(
  projectId: number,
  columnId: number,
  catalogId: number,
  patch: { value?: string | null; verified?: boolean },
): Promise<boolean> {
  const [column] = await db
    .select()
    .from(extractionColumns)
    .where(
      and(
        eq(extractionColumns.id, columnId),
        eq(extractionColumns.projectId, projectId),
      ),
    );
  if (!column) return false;
  const [paper] = await db
    .select({ id: reviewPapers.catalogId })
    .from(reviewPapers)
    .where(
      and(
        eq(reviewPapers.projectId, projectId),
        eq(reviewPapers.catalogId, catalogId),
      ),
    );
  if (!paper) return false;

  // A preset cell has no row until now: start from the attributes.
  let current: MatrixCell | null = null;
  const [stored] = await db
    .select()
    .from(extractionCells)
    .where(
      and(
        eq(extractionCells.columnId, columnId),
        eq(extractionCells.catalogId, catalogId),
      ),
    );
  if (stored) {
    current = {
      value: stored.value,
      quote: stored.quote,
      note: stored.note,
      status: stored.status,
      editedByUser: stored.editedByUser,
      source: "model",
    };
  } else if (column.preset) {
    const [a] = await db
      .select()
      .from(paperAttributes)
      .where(eq(paperAttributes.catalogId, catalogId));
    current = presetCell(column.preset, a);
  }

  const edited = patch.value !== undefined;
  const value = edited ? patch.value?.trim() || null : (current?.value ?? null);
  const next = {
    columnId,
    catalogId,
    value,
    valueNum:
      column.valueKind === "number" && value ? parseNumber(value) : null,
    quote: edited ? null : (current?.quote ?? null),
    note: edited ? null : (current?.note ?? null),
    status: (value ? "verified" : "not_in_abstract") as CellStatus,
    editedByUser: true,
    cacheKey: stored?.cacheKey ?? null,
    updatedAt: new Date(),
  };
  await db
    .insert(extractionCells)
    .values(next)
    .onConflictDoUpdate({
      target: [extractionCells.columnId, extractionCells.catalogId],
      set: {
        value: next.value,
        valueNum: next.valueNum,
        quote: next.quote,
        note: next.note,
        status: next.status,
        editedByUser: true,
        updatedAt: next.updatedAt,
      },
    });
  return true;
}

/** CSV with a header row; values quoted per RFC 4180. */
export function toCsv(m: Matrix): string {
  return csvTable(
    ["Judul", "Penulis", "Tahun", ...m.columns.map((c) => c.label)],
    m.rows.map((r) => [
      displayTitle(r.title),
      r.authors.join("; "),
      r.year,
      ...m.columns.map((c) => {
        const cell = r.cells[c.id];
        return cell?.status === "not_in_abstract" ? "" : (cell?.value ?? "");
      }),
    ]),
  );
}
