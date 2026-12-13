/**
 * Review projects: create (criteria + candidate search), list, read, decide.
 * Every read and write takes the user id and checks ownership in the same query.
 */
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  criterionChecks,
  type Decision,
  type Met,
  reviewCriteria,
  reviewPapers,
  reviewProjects,
} from "@/db/schema/review";
import { getPapers, search } from "@/lib/research/search";
import type { PaperCard, SearchFilters, WorkKind } from "@/lib/research/types";
import { type CriterionInput, displayTitle, isCheckedKind } from "./shared";

/** Candidates kept per project: enough for a thesis review, few enough to screen. */
export const CANDIDATES = 80;
const PER_QUERY = 100;
const RRF_K = 60;

export interface CreateInput {
  userId: string;
  title: string;
  question: string;
  criteria: CriterionInput[];
  queries: string[];
  origin: { kind: string; ref?: string | null };
}

export function filtersOf(criteria: CriterionInput[]): SearchFilters {
  const filters: SearchFilters = {};
  for (const c of criteria) {
    if (c.kind === "year") {
      if (c.yearFrom) filters.yearFrom = c.yearFrom;
      if (c.yearTo) filters.yearTo = c.yearTo;
    }
    if (c.kind === "type" && c.kinds?.length) {
      filters.kinds = c.kinds as WorkKind[];
    }
  }
  return filters;
}

/** All queries in parallel, fused by rank (reciprocal rank fusion). */
async function findCandidates(queries: string[], filters: SearchFilters) {
  const results = await Promise.all(
    queries.map((query) =>
      search({ query, filters, limit: PER_QUERY, withoutAbstracts: true }),
    ),
  );
  const fused = new Map<number, number>();
  const titles = new Map<number, string>();
  for (const { items } of results) {
    items.forEach((p, i) => {
      fused.set(p.id, (fused.get(p.id) ?? 0) + 1 / (RRF_K + i + 1));
      titles.set(p.id, p.title);
    });
  }
  // The catalog holds some theses more than once (a printed copy "Dalam bentuk buku"
  // next to the digital one): keep the best-ranked copy of each title.
  const seen = new Set<string>();
  return [...fused.entries()]
    .sort((a, b) => b[1] - a[1])
    .filter(([id]) => {
      const key = titleKey(titles.get(id) ?? String(id));
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, CANDIDATES)
    .map(([id, score]) => ({ id, score }));
}

export function titleKey(title: string) {
  return displayTitle(title)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export async function createProject(input: CreateInput): Promise<number> {
  const queries = input.queries.length ? input.queries : [input.question];
  const candidates = await findCandidates(queries, filtersOf(input.criteria));

  return db.transaction(async (tx) => {
    const [project] = await tx
      .insert(reviewProjects)
      .values({
        userId: input.userId,
        title: input.title,
        question: input.question,
        origin: input.origin,
        queries,
      })
      .returning({ id: reviewProjects.id });
    await tx.insert(reviewCriteria).values(
      input.criteria.map((c, i) => ({
        projectId: project.id,
        position: i,
        label: c.label,
        kind: c.kind,
        required: c.required,
        filter:
          c.kind === "year"
            ? {
                yearFrom: c.yearFrom ?? undefined,
                yearTo: c.yearTo ?? undefined,
              }
            : c.kind === "type"
              ? { kinds: c.kinds ?? [] }
              : null,
      })),
    );
    if (candidates.length) {
      await tx.insert(reviewPapers).values(
        candidates.map((c, i) => ({
          projectId: project.id,
          catalogId: c.id,
          addedVia: "search",
          rank: i + 1,
          retrievalScore: c.score,
        })),
      );
    }
    return project.id;
  });
}

export interface ProjectSummary {
  id: number;
  title: string;
  question: string;
  updatedAt: Date;
  counts: Record<Decision, number>;
  unchecked: number;
  synthesised: boolean;
}

export async function listProjects(userId: string): Promise<ProjectSummary[]> {
  const rows = await db
    .select({
      id: reviewProjects.id,
      title: reviewProjects.title,
      question: reviewProjects.question,
      updatedAt: reviewProjects.updatedAt,
      pending: sql<number>`count(${reviewPapers.catalogId}) filter (where ${reviewPapers.decision} = 'pending')::int`,
      include: sql<number>`count(${reviewPapers.catalogId}) filter (where ${reviewPapers.decision} = 'include')::int`,
      maybe: sql<number>`count(${reviewPapers.catalogId}) filter (where ${reviewPapers.decision} = 'maybe')::int`,
      exclude: sql<number>`count(${reviewPapers.catalogId}) filter (where ${reviewPapers.decision} = 'exclude')::int`,
      unchecked: sql<number>`count(${reviewPapers.catalogId}) filter (where ${reviewPapers.suggestion} is null)::int`,
      synthesised: sql<boolean>`exists (select 1 from review_syntheses s where s.project_id = ${reviewProjects.id})`,
    })
    .from(reviewProjects)
    .leftJoin(reviewPapers, eq(reviewPapers.projectId, reviewProjects.id))
    .where(eq(reviewProjects.userId, userId))
    .groupBy(reviewProjects.id)
    .orderBy(sql`${reviewProjects.updatedAt} desc`);
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    question: r.question,
    updatedAt: r.updatedAt,
    counts: {
      pending: r.pending,
      include: r.include,
      maybe: r.maybe,
      exclude: r.exclude,
    },
    unchecked: r.unchecked,
    synthesised: r.synthesised,
  }));
}

export async function ownedProject(id: number, userId: string) {
  const [project] = await db
    .select()
    .from(reviewProjects)
    .where(and(eq(reviewProjects.id, id), eq(reviewProjects.userId, userId)));
  return project ?? null;
}

export interface ReviewCheck {
  criterionId: number;
  met: Met;
  quote: string | null;
  note: string | null;
}

export interface ReviewItem {
  paper: PaperCard;
  rank: number;
  decision: Decision;
  suggestion: Exclude<Decision, "pending"> | null;
  note: string | null;
  decidedAt: string | null;
  checks: ReviewCheck[];
}

export interface ReviewCriterionView {
  id: number;
  label: string;
  kind: CriterionInput["kind"];
  required: boolean;
  /** Checked in abstracts (topic/method/free); year/type are catalog filters. */
  checked: boolean;
}

export interface ReviewView {
  id: number;
  title: string;
  question: string;
  createdAt: string;
  updatedAt: string;
  criteria: ReviewCriterionView[];
  items: ReviewItem[];
}

export async function getReview(
  id: number,
  userId: string,
): Promise<ReviewView | null> {
  const project = await ownedProject(id, userId);
  if (!project) return null;
  const [criteria, papers, checks] = await Promise.all([
    db
      .select()
      .from(reviewCriteria)
      .where(eq(reviewCriteria.projectId, id))
      .orderBy(asc(reviewCriteria.position)),
    db
      .select()
      .from(reviewPapers)
      .where(eq(reviewPapers.projectId, id))
      .orderBy(asc(reviewPapers.rank)),
    db.select().from(criterionChecks).where(eq(criterionChecks.projectId, id)),
  ]);
  const cards = new Map(
    (await getPapers(papers.map((p) => p.catalogId))).map((c) => [c.id, c]),
  );
  const checksOf = new Map<number, ReviewCheck[]>();
  for (const c of checks) {
    const list = checksOf.get(c.catalogId) ?? [];
    list.push({
      criterionId: c.criterionId,
      met: c.met,
      quote: c.quote,
      note: c.note,
    });
    checksOf.set(c.catalogId, list);
  }
  return {
    id: project.id,
    title: project.title,
    question: project.question,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
    criteria: criteria.map((c) => ({
      id: c.id,
      label: c.label,
      kind: c.kind,
      required: c.required,
      checked: isCheckedKind(c.kind),
    })),
    items: papers.flatMap((p) => {
      const paper = cards.get(p.catalogId);
      if (!paper) return [];
      return [
        {
          paper,
          rank: p.rank,
          decision: p.decision,
          suggestion: p.suggestion,
          note: p.note,
          decidedAt: p.decidedAt?.toISOString() ?? null,
          checks: checksOf.get(p.catalogId) ?? [],
        },
      ];
    }),
  };
}

export async function decide(
  projectId: number,
  userId: string,
  catalogId: number,
  decision: Decision,
  note: string | null,
): Promise<boolean> {
  const project = await ownedProject(projectId, userId);
  if (!project) return false;
  const now = new Date();
  const updated = await db
    .update(reviewPapers)
    .set({
      decision,
      note,
      decidedAt: decision === "pending" ? null : now,
    })
    .where(
      and(
        eq(reviewPapers.projectId, projectId),
        eq(reviewPapers.catalogId, catalogId),
      ),
    )
    .returning({ id: reviewPapers.catalogId });
  await touch(projectId, now);
  return updated.length > 0;
}

export async function touch(projectId: number, at = new Date()) {
  await db
    .update(reviewProjects)
    .set({ updatedAt: at })
    .where(eq(reviewProjects.id, projectId));
}

export async function deleteProject(id: number, userId: string) {
  const deleted = await db
    .delete(reviewProjects)
    .where(and(eq(reviewProjects.id, id), eq(reviewProjects.userId, userId)))
    .returning({ id: reviewProjects.id });
  return deleted.length > 0;
}
