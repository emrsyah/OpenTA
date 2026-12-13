/**
 * Study programmes that have theses, built from `catalog.publisher` (several raw
 * spellings can map to one programme key). Cached per server instance: the list only
 * changes when new catalog rows are imported. Server-only.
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

export type Program = {
  /** Stable key, used in URLs (`?prodi=s1-informatika`). */
  value: string;
  label: string;
  /** Raw `publisher` values that belong to it: what the search filter takes. */
  publishers: string[];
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

let years: { at: number; range: [number, number] | null } | null = null;

/** First and last publication year among theses (for year range pickers). */
export async function loadThesisYears(): Promise<[number, number] | null> {
  if (years && Date.now() - years.at < TTL) return years.range;
  const [row] = await db
    .select({
      lo: sql<number | null>`min(${catalog.publicationYear})::int`,
      hi: sql<number | null>`max(${catalog.publicationYear})::int`,
    })
    .from(catalog)
    .where(
      inArray(
        sql`${catalog.catalogType}::text`,
        catalogTypesFor(THESIS_KINDS, catalogType.enumValues),
      ),
    );
  const range: [number, number] | null =
    row?.lo && row.hi ? [row.lo, row.hi] : null;
  years = { at: Date.now(), range };
  return range;
}
