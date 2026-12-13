/**
 * Study programmes that have theses in the catalog, built from `publisher` (catalog-meta.ts).
 * Used by the Beranda filter and the student profile. Cached in memory for 6 hours.
 */
import { count, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { catalog, catalogType } from "@/db/schema/catalog";
import {
  catalogTypesFor,
  programLabel,
  programOf,
  THESIS_KINDS,
} from "./catalog-meta";

/** One programme; several raw `publisher` spellings can map to it. */
export type Program = {
  value: string;
  label: string;
  publishers: string[];
  /** Theses in the catalog. */
  count: number;
};

let cache: { at: number; list: Program[] } | null = null;
const TTL = 6 * 60 * 60 * 1000;

export async function loadPrograms(): Promise<Program[]> {
  if (cache && Date.now() - cache.at < TTL) return cache.list;
  const rows = await db
    .select({ publisher: catalog.publisher, n: count() })
    .from(catalog)
    .where(
      sql`${isNotNull(catalog.publisher)} and ${inArray(
        sql`${catalog.catalogType}::text`,
        catalogTypesFor(THESIS_KINDS, catalogType.enumValues),
      )}`,
    )
    .groupBy(catalog.publisher);
  const byKey = new Map<string, Program>();
  for (const r of rows) {
    const p = programOf(r.publisher);
    if (!p) continue;
    const entry = byKey.get(p.key);
    if (entry) {
      entry.publishers.push(p.raw);
      entry.count += r.n;
    } else {
      byKey.set(p.key, {
        value: p.key,
        label: programLabel(p),
        publishers: [p.raw],
        count: r.n,
      });
    }
  }
  const list = [...byKey.values()].sort((a, b) =>
    a.label.localeCompare(b.label, "id"),
  );
  cache = { at: Date.now(), list };
  return list;
}
