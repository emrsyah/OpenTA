/**
 * Study programmes that have theses, derived from `catalog.publisher` (several raw
 * spellings can map to one programme). Used by the Beranda filter and Dosen pembimbing.
 * Server-only.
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
  value: string;
  label: string;
  publishers: string[];
  count: number;
};

let programs: { at: number; list: Program[] } | null = null;
const PROGRAMS_TTL = 6 * 60 * 60 * 1000;

export async function loadPrograms(): Promise<Program[]> {
  if (programs && Date.now() - programs.at < PROGRAMS_TTL) return programs.list;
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
  programs = { at: Date.now(), list };
  return list;
}
