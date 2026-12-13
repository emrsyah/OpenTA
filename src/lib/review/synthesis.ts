/**
 * Sintesis: one model call over the cards of the included papers (the matrix, with the
 * student's own edits) gives themes, findings that differ, a BAB 2 outline, and a method
 * family + data source per paper. Every paper number is checked here and turned into a
 * catalog id; the gap map counts are computed from those groups, never by the model.
 */
import { generateText, Output } from "ai";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  reviewPapers,
  reviewSyntheses,
  type SynthesisContent,
} from "@/db/schema/review";
import { DEFAULT_MODEL, getModel, STRUCTURED_CALL } from "@/lib/ai/model";
import { getMatrix, type Matrix } from "./matrix";
import { displayTitle } from "./shared";

export const MIN_PAPERS = 3;
const MAX_PAPERS = 60;
const CALL_TIMEOUT_MS = 120_000;

const refs = z
  .array(z.number().int())
  .describe("Paper numbers (P1 = 1) that support this, from the cards only.");

const synthesisSchema = z.object({
  themes: z
    .array(
      z.object({
        title: z.string().describe("Short Indonesian title, sentence case."),
        summary: z
          .string()
          .describe(
            "2 to 3 Indonesian sentences on what these papers show together. Only what the cards say.",
          ),
        papers: refs,
      }),
    )
    .describe("3 to 6 themes that run across several papers."),
  conflicts: z
    .array(
      z.object({
        question: z
          .string()
          .describe(
            "The question the papers answer differently, in Indonesian.",
          ),
        sides: z
          .array(z.object({ claim: z.string(), papers: refs }))
          .describe("Exactly two sides, each a short Indonesian claim."),
        cause: z
          .string()
          .nullable()
          .describe(
            "A likely reason visible in the cards (different data, metric, setting), or null.",
          ),
      }),
    )
    .describe(
      "0 to 3 places where papers truly report different results. Empty when they agree.",
    ),
  outline: z
    .array(
      z.object({
        title: z.string().describe("Subsection title for BAB 2, Indonesian."),
        note: z
          .string()
          .nullable()
          .describe("One short sentence on what to write there, or null."),
        papers: refs,
      }),
    )
    .describe(
      "4 to 7 subsections of a BAB 2 (tinjauan pustaka) built from these papers.",
    ),
  methods: z
    .array(z.object({ label: z.string(), papers: refs }))
    .describe(
      "Method families, 2 to 7, each paper in exactly one (its main method), e.g. 'Transformer (IndoBERT, RoBERTa)', 'Machine learning klasik'.",
    ),
  data: z
    .array(z.object({ label: z.string(), papers: refs }))
    .describe(
      "Where the data comes from (the platform or kind of source, not its size or the app's name), 2 to 7, each paper in exactly one, e.g. 'Ulasan Google Play', 'Twitter / X', 'Survei pengguna', 'Citra medis'.",
    ),
});

type Raw = z.infer<typeof synthesisSchema>;

/** The card the model reads for each paper: what the matrix holds, the student's edits included. */
export function cardsOf(m: Matrix): string[] {
  return m.rows.map((r, i) => {
    const lines = [`P${i + 1}. ${displayTitle(r.title)} (${r.year ?? "t.t."})`];
    for (const c of m.columns) {
      const cell = r.cells[c.id];
      if (cell?.value && cell.status !== "not_in_abstract") {
        lines.push(`   ${c.label}: ${cell.value}`);
      }
    }
    return lines.join("\n");
  });
}

/**
 * Paper numbers in prose ("[P3]", "[P3, P5]", "P3") become "[#catalogId]" markers that
 * the page shows as citation chips; a number that is not a paper is dropped.
 */
export function citeProse(text: string, ids: number[]): string {
  const id = (n: string) => ids[Number(n) - 1];
  return text
    .replace(/\[((?:\s*P?\d+\s*,?)+)\]/g, (_, inner: string) =>
      (inner.match(/\d+/g) ?? [])
        .map(id)
        .filter((x) => x !== undefined)
        .map((x) => `[#${x}]`)
        .join(""),
    )
    .replace(/\bP(\d+)\b/g, (_, n: string) =>
      id(n) !== undefined ? `[#${id(n)}]` : "",
    )
    .replace(/\s+([.,;:])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Turns paper numbers into catalog ids, dropping unknown numbers and empty groups.
 * In `exclusive` lists a paper keeps only its first group; papers left out go to
 * "Lainnya", so the gap map always counts every paper once.
 */
export function resolve(raw: Raw, ids: number[]): SynthesisContent {
  const map = (ns: number[]) => [
    ...new Set(
      ns.filter((n) => n >= 1 && n <= ids.length).map((n) => ids[n - 1]),
    ),
  ];
  const exclusive = (groups: Array<{ label: string; papers: number[] }>) => {
    const seen = new Set<number>();
    const out = groups
      .map((g) => ({
        label: g.label.trim(),
        papers: map(g.papers).filter((id) => !seen.has(id) && seen.add(id)),
      }))
      .filter((g) => g.label && g.papers.length);
    const rest = ids.filter((id) => !seen.has(id));
    if (rest.length) {
      const other = out.find((g) => /^lain/i.test(g.label));
      if (other) other.papers.push(...rest);
      else out.push({ label: "Lainnya", papers: rest });
    }
    return out;
  };
  const prose = (s: string) => citeProse(s, ids);
  return {
    themes: raw.themes
      .map((t) => ({
        title: t.title.trim(),
        summary: prose(t.summary),
        papers: map(t.papers),
      }))
      .filter((t) => t.title && t.papers.length)
      .sort((a, b) => b.papers.length - a.papers.length)
      .slice(0, 6),
    conflicts: raw.conflicts
      .map((c) => ({
        question: prose(c.question),
        sides: c.sides
          .slice(0, 2)
          .map((s) => ({ claim: prose(s.claim), papers: map(s.papers) })),
        cause: c.cause ? prose(c.cause) || null : null,
      }))
      // A difference needs two sides, each backed by a paper, and not the same papers.
      .filter(
        (c) =>
          c.question &&
          c.sides.length === 2 &&
          c.sides.every((s) => s.claim && s.papers.length) &&
          !c.sides[0].papers.every((p) => c.sides[1].papers.includes(p)),
      )
      .slice(0, 3),
    outline: raw.outline
      .map((o) => ({
        title: o.title.trim(),
        note: o.note ? prose(o.note) || null : null,
        papers: map(o.papers),
      }))
      .filter((o) => o.title)
      .slice(0, 7),
    methods: exclusive(raw.methods),
    data: exclusive(raw.data),
  };
}

export interface SynthesisView {
  id: number;
  createdAt: string;
  content: SynthesisContent;
  paperIds: number[];
}

export async function latestSynthesis(
  projectId: number,
): Promise<SynthesisView | null> {
  const [row] = await db
    .select()
    .from(reviewSyntheses)
    .where(eq(reviewSyntheses.projectId, projectId))
    .orderBy(desc(reviewSyntheses.createdAt))
    .limit(1);
  return row
    ? {
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        content: row.content,
        paperIds: row.paperIds,
      }
    : null;
}

export async function includedIds(projectId: number) {
  const rows = await db
    .select({ id: reviewPapers.catalogId })
    .from(reviewPapers)
    .where(
      and(
        eq(reviewPapers.projectId, projectId),
        eq(reviewPapers.decision, "include"),
      ),
    );
  return rows.map((r) => r.id);
}

export class TooFewPapers extends Error {}

export async function synthesise(
  projectId: number,
  question: string,
  signal?: AbortSignal,
): Promise<SynthesisView> {
  const matrix = await getMatrix(projectId);
  const rows = matrix.rows.slice(0, MAX_PAPERS);
  if (rows.length < MIN_PAPERS) throw new TooFewPapers();
  const m = { ...matrix, rows };
  const ids = rows.map((r) => r.catalogId);

  const prompt = [
    `Research question: ${question}`,
    "",
    `Paper cards (${rows.length}):`,
    ...cardsOf(m),
  ].join("\n");

  // The model now and then returns empty lists; ask once more, and never save nothing.
  let content: SynthesisContent | null = null;
  for (let attempt = 0; attempt < 2 && !content; attempt++) {
    const timeout = AbortSignal.timeout(CALL_TIMEOUT_MS);
    const t = Date.now();
    const { output, usage } = await generateText({
      model: getModel(),
      ...STRUCTURED_CALL,
      maxRetries: 1,
      abortSignal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      output: Output.object({ schema: synthesisSchema }),
      system: SYSTEM,
      prompt,
    });
    console.log(
      `[review/synthesis] ${rows.length} papers in ${Date.now() - t}ms, ${usage.outputTokens} tokens out`,
    );
    const resolved = resolve(output, ids);
    if (resolved.themes.length && resolved.outline.length) content = resolved;
  }
  if (!content) throw new Error("synthesis came back empty");

  // Every included paper, not only the ones read, so "out of date" stays right past 60.
  const allIds = matrix.rows.map((r) => r.catalogId);
  const [row] = await db
    .insert(reviewSyntheses)
    .values({
      projectId,
      paperIds: allIds,
      content,
      model: process.env.AGENT_MODEL || DEFAULT_MODEL,
    })
    .returning();
  return {
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    content,
    paperIds: allIds,
  };
}

const SYSTEM = `You help an Indonesian student synthesise the theses they included in a literature review. Work only from the paper cards; every theme, difference and subsection lists the papers behind it in "papers". A likely cause must be something the cards show (data, metric, setting), not a guess.
Writing: plain Indonesian, sentence case, no em dashes. Call them "penelitian" or "studi", never "kartu". In prose, cite a paper as [P3] right after the claim it supports.
Method and data groups are broad families (merge variants of one method), each paper in exactly one.`;
