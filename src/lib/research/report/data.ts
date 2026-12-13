/**
 * Catalog reads for the report: candidates from several searches, their stored
 * attributes and supervisors. Server-only.
 */
import { eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { catalog } from "@/db/schema/catalog";
import { lecturers, paperSupervisors } from "@/db/schema/lecturers";
import { paperAttributes } from "@/db/schema/paper-attributes";
import { search } from "../search";
import type { PaperCard, SearchFilters } from "../types";
import type { PaperAttributesRow, SupervisorRow } from "./build";

/** Same constant as the search's own fusion. */
const RRF_K = 60;

/**
 * Run every query in parallel (each returns up to 100 fused candidates) and fuse the
 * lists by rank, so a paper found by several queries rises. `found` = unique papers.
 */
export async function gatherCandidates(
  queries: string[],
  filters: SearchFilters,
): Promise<{ candidates: PaperCard[]; found: number }> {
  const results = await Promise.allSettled(
    queries.map((query) =>
      search({ query, filters, limit: 100, withoutAbstracts: true }),
    ),
  );
  const fused = new Map<number, { card: PaperCard; score: number }>();
  let failures = 0;
  for (const r of results) {
    if (r.status === "rejected") {
      failures++;
      console.error("[report] search failed:", r.reason);
      continue;
    }
    r.value.items.forEach((card, rank) => {
      const entry = fused.get(card.id);
      const add = 1 / (RRF_K + rank + 1);
      if (entry) entry.score += add;
      else fused.set(card.id, { card, score: add });
    });
  }
  if (failures === results.length && results.length > 0) {
    throw new Error("Semua pencarian gagal");
  }
  const candidates = [...fused.values()]
    .sort((a, b) => b.score - a.score)
    .map((e) => e.card);
  return { candidates, found: candidates.length };
}

export async function loadAttributes(
  ids: number[],
): Promise<Map<number, PaperAttributesRow>> {
  if (!ids.length) return new Map();
  const rows = await db
    .select({
      catalogId: paperAttributes.catalogId,
      researchType: paperAttributes.researchType,
      problem: paperAttributes.problem,
      methods: paperAttributes.methods,
      dataSource: paperAttributes.dataSource,
      findings: paperAttributes.findings,
      keyFigures: paperAttributes.keyFigures,
      keywords: paperAttributes.keywords,
    })
    .from(paperAttributes)
    .where(inArray(paperAttributes.catalogId, ids));
  return new Map(rows.map(({ catalogId, ...a }) => [catalogId, a]));
}

/** Abstracts for the kept papers only, cut short: they back citation popovers, not analysis. */
export async function loadAbstracts(
  ids: number[],
  maxChars = 700,
): Promise<Map<number, string | null>> {
  if (!ids.length) return new Map();
  const rows = await db
    .select({
      id: catalog.id,
      abstract: sql<string | null>`left(${catalog.abstract}, ${maxChars})`,
    })
    .from(catalog)
    .where(inArray(catalog.id, ids));
  return new Map(rows.map((r) => [r.id, r.abstract]));
}

export async function loadSupervisors(ids: number[]): Promise<SupervisorRow[]> {
  if (!ids.length) return [];
  return db
    .select({
      catalogId: paperSupervisors.catalogId,
      name: lecturers.displayName,
      total: lecturers.thesisCount,
    })
    .from(paperSupervisors)
    .innerJoin(lecturers, eq(lecturers.id, paperSupervisors.lecturerId))
    .where(inArray(paperSupervisors.catalogId, ids));
}
