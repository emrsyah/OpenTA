/**
 * Saring: checks each candidate's abstract against the project's criteria, one model call
 * per batch. The model gives met + quote per criterion; quotes are checked against the
 * abstract here, and the suggestion is derived by rule (suggestionOf), never by the model,
 * so "2 dari 3 kriteria wajib terbukti" always matches the badge.
 */
import { generateText, Output } from "ai";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  criterionChecks,
  type Decision,
  type Met,
  reviewCriteria,
  reviewPapers,
} from "@/db/schema/review";
import { DEFAULT_MODEL, getModel, STRUCTURED_CALL } from "@/lib/ai/model";
import { getPapers } from "@/lib/research/search";
import {
  isCheckedKind,
  NOTE_SKIPPED,
  NOTE_UNREADABLE,
  readableAbstract,
  SLOTS,
} from "./shared";

export const BATCH = 6;
const CALL_TIMEOUT_MS = 60_000;
const PROMPT_VERSION = 2;

const screenSchema = z.object({
  papers: z.array(
    z.object({
      paper: z.number().int().describe("The paper's number, P1 = 1."),
      checks: z.array(
        z.object({
          criterion: z
            .number()
            .int()
            .describe("The criterion's number, C1 = 1."),
          met: z
            .enum(["yes", "partial", "no"])
            .describe(
              "yes: the abstract clearly says so. partial: it says something close or only part of it. no: it does not, or says the opposite.",
            ),
          quote: z
            .string()
            .describe(
              "For yes and partial: the exact words from the abstract that show it, copied character for character, at most 25 words. Empty for no.",
            ),
          note: z
            .string()
            .describe(
              "For partial and no: one short sentence in Indonesian saying what is missing. Empty for yes.",
            ),
        }),
      ),
    }),
  ),
});

const SYSTEM = `You screen thesis abstracts for a student's literature review. For every paper, decide for every criterion whether its abstract shows the criterion is met. Judge only from the abstract, never from the title alone or from what the thesis probably does. Quote the abstract exactly.`;

/** Words only: case, punctuation and spacing do not matter, every letter and digit does. */
export function normalise(s: string) {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const MAX_QUOTE_WORDS = 40;

/**
 * The quote when its words are in the abstract. A quote cut with "…" counts when every
 * part is there, in the order given, and each part is at least two words: a single word
 * is too weak to show anything, and is also too short for the page to highlight.
 */
export function quoteIn(abstract: string, quote: string): string | null {
  const text = ` ${normalise(abstract)} `;
  const parts = quote
    .split(/\.{3}|…/)
    .map(normalise)
    .filter(Boolean);
  if (!parts.length) return null;
  const words = parts.map((p) => p.split(" ").length);
  if (words.some((n) => n < 2)) return null;
  if (words.reduce((a, b) => a + b, 0) > MAX_QUOTE_WORDS) return null;
  let from = 0;
  for (const p of parts) {
    const at = text.indexOf(` ${p} `, from);
    if (at < 0) return null;
    from = at + p.length + 1;
  }
  return quote.trim();
}

/**
 * The rule behind every suggestion: all required criteria met → include; any required one
 * not met → exclude; otherwise maybe. With no required criteria, all checked ones count.
 */
export function suggestionOf(
  checks: Array<{ met: Met; required: boolean }>,
): Exclude<Decision, "pending"> {
  const required = checks.some((c) => c.required)
    ? checks.filter((c) => c.required)
    : checks;
  if (!required.length) return "maybe";
  if (required.some((c) => c.met === "no")) return "exclude";
  if (required.every((c) => c.met === "yes")) return "include";
  return "maybe";
}

export interface ScreenResult {
  checked: number;
  remaining: number;
}

/**
 * Checks the next batch of unchecked candidates, closest first. With a slot, only ranks
 * in that lane, so lanes running side by side never take the same paper.
 */
export async function screenNext(
  projectId: number,
  signal?: AbortSignal,
  slot?: number,
): Promise<ScreenResult> {
  const criteria = (
    await db
      .select()
      .from(reviewCriteria)
      .where(eq(reviewCriteria.projectId, projectId))
      .orderBy(asc(reviewCriteria.position))
  ).filter((c) => isCheckedKind(c.kind));

  const batch = await db
    .select({ catalogId: reviewPapers.catalogId })
    .from(reviewPapers)
    .where(
      and(
        eq(reviewPapers.projectId, projectId),
        isNull(reviewPapers.suggestion),
        slot === undefined
          ? undefined
          : sql`${reviewPapers.rank} % ${SLOTS} = ${slot}`,
      ),
    )
    .orderBy(asc(reviewPapers.rank))
    .limit(BATCH);
  if (!batch.length) return { checked: 0, remaining: 0 };

  const papers = await getPapers(batch.map((b) => b.catalogId));
  const readable = papers.filter((p) => readableAbstract(p.abstract));

  const results = new Map<
    number,
    Array<{
      criterionId: number;
      met: Met;
      quote: string | null;
      note: string | null;
    }>
  >();

  // A stalled provider stream once held a call for minutes; the batch fails and stays
  // unchecked instead, so the next call picks it up again.
  const ask = async (list: typeof readable) => {
    const t0 = Date.now();
    const timeout = AbortSignal.timeout(CALL_TIMEOUT_MS);
    const { output, usage } = await generateText({
      model: getModel(),
      ...STRUCTURED_CALL,
      maxRetries: 1,
      abortSignal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      output: Output.object({ schema: screenSchema }),
      system: SYSTEM,
      prompt: [
        "Criteria:",
        ...criteria.map((c, i) => `C${i + 1}. ${c.label}`),
        "",
        "Papers:",
        ...list.map(
          (p, i) => `P${i + 1}. ${p.title}\nAbstract: ${p.abstract?.trim()}`,
        ),
      ].join("\n"),
    });
    console.log(
      `[review/screen] ${list.length} papers × ${criteria.length} criteria in ${Date.now() - t0}ms, ${usage.outputTokens ?? "?"} tokens out`,
    );
    return output.papers.flatMap((row) => {
      const paper = list[row.paper - 1];
      return paper ? [{ paper, row }] : [];
    });
  };

  if (criteria.length && readable.length) {
    const answered = await ask(readable);
    // Papers the model skipped get one more try on their own.
    const skipped = readable.filter(
      (p) => !answered.some((a) => a.paper.id === p.id),
    );
    if (skipped.length) answered.push(...(await ask(skipped)));
    for (const { paper, row } of answered) {
      if (!paper.abstract || results.has(paper.id)) continue;
      const checks = criteria.map((c, i) => {
        const given = row.checks.find((k) => k.criterion === i + 1);
        if (!given) {
          return {
            criterionId: c.id,
            met: "partial" as Met,
            quote: null,
            note: NOTE_SKIPPED,
          };
        }
        const quote =
          given.met === "no"
            ? null
            : quoteIn(paper.abstract ?? "", given.quote);
        // A "yes" needs words from the abstract to stand on.
        const met: Met = given.met === "yes" && !quote ? "partial" : given.met;
        const note =
          given.note.trim() ||
          (met !== given.met ? "Kutipannya tidak ditemukan di abstrak." : "");
        return { criterionId: c.id, met, quote, note: note || null };
      });
      results.set(paper.id, checks);
    }
  }

  const model = process.env.AGENT_MODEL || DEFAULT_MODEL;
  const rows: Array<typeof criterionChecks.$inferInsert> = [];
  const suggestions: Array<{ catalogId: number; suggestion: string }> = [];
  for (const { catalogId } of batch) {
    const paper = papers.find((p) => p.id === catalogId);
    const checks =
      results.get(catalogId) ??
      criteria.map((c) => ({
        criterionId: c.id,
        met: "partial" as Met,
        quote: null,
        note: readableAbstract(paper?.abstract)
          ? NOTE_SKIPPED
          : NOTE_UNREADABLE,
      }));
    for (const c of checks) {
      rows.push({
        projectId,
        catalogId,
        criterionId: c.criterionId,
        met: c.met,
        quote: c.quote,
        note: c.note,
        model,
        promptVersion: PROMPT_VERSION,
      });
    }
    suggestions.push({
      catalogId,
      suggestion: suggestionOf(
        checks.map((c) => ({
          met: c.met,
          required:
            criteria.find((k) => k.id === c.criterionId)?.required ?? false,
        })),
      ),
    });
  }

  // Every write in one statement each: the database is a long round trip away.
  if (rows.length) {
    await db
      .insert(criterionChecks)
      .values(rows)
      .onConflictDoUpdate({
        target: [
          criterionChecks.projectId,
          criterionChecks.catalogId,
          criterionChecks.criterionId,
        ],
        set: {
          met: sql`excluded.met`,
          quote: sql`excluded.quote`,
          note: sql`excluded.note`,
          model: sql`excluded.model`,
          promptVersion: sql`excluded.prompt_version`,
          checkedAt: sql`now()`,
        },
      });
  }
  const values = sql.join(
    suggestions.map((s) => sql`(${s.catalogId}::int, ${s.suggestion}::text)`),
    sql`, `,
  );
  const [{ remaining }] = await db.execute<{ remaining: number }>(sql`
    with updated as (
      update review_papers p set suggestion = v.suggestion
      from (values ${values}) as v(catalog_id, suggestion)
      where p.project_id = ${projectId} and p.catalog_id = v.catalog_id
      returning p.catalog_id
    ), touched as (
      update review_projects set updated_at = now() where id = ${projectId}
    )
    select (count(*) filter (where suggestion is null))::int
      - (select count(*) from updated)::int as remaining
    from review_papers where project_id = ${projectId}`);
  return { checked: batch.length, remaining: Math.max(0, remaining) };
}
