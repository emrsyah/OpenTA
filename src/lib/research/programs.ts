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
/** One load at a time: concurrent misses share it instead of each running the GROUP BY. */
let inflight: Promise<Program[]> | null = null;
const TTL = 6 * 60 * 60 * 1000;

export async function loadPrograms(): Promise<Program[]> {
  if (cache && Date.now() - cache.at < TTL) return cache.list;
  inflight ??= queryPrograms().finally(() => {
    inflight = null;
  });
  return inflight;
}

async function queryPrograms(): Promise<Program[]> {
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

export interface ProgramYears {
  value: string;
  label: string;
  total: number;
  /** Theses per publication year, oldest first; years without any are left out. */
  years: Array<{ year: number; count: number }>;
}

const yearsCache = new Map<string, { at: number; data: ProgramYears }>();

/** Theses per year for one programme, or null when the key is not in the list. */
export async function programYears(key: string): Promise<ProgramYears | null> {
  const hit = yearsCache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  const program = (await loadPrograms()).find((p) => p.value === key);
  if (!program) return null;
  const rows = await db
    .select({ year: catalog.publicationYear, n: count() })
    .from(catalog)
    .where(
      sql`${inArray(catalog.publisher, program.publishers)} and ${inArray(
        sql`${catalog.catalogType}::text`,
        catalogTypesFor(THESIS_KINDS, catalogType.enumValues),
      )} and ${isNotNull(catalog.publicationYear)}`,
    )
    .groupBy(catalog.publicationYear)
    .orderBy(catalog.publicationYear);
  const data: ProgramYears = {
    value: program.value,
    label: program.label,
    total: program.count,
    years: rows.map((r) => ({ year: Number(r.year), count: r.n })),
  };
  yearsCache.set(key, { at: Date.now(), data });
  return data;
}

let thesisYears: { at: number; range: [number, number] | null } | null = null;

/** First and last publication year among theses (for year range pickers). */
export async function loadThesisYears(): Promise<[number, number] | null> {
  if (thesisYears && Date.now() - thesisYears.at < TTL)
    return thesisYears.range;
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
  thesisYears = { at: Date.now(), range };
  return range;
}
