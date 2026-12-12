/**
 * Beranda filter popover.
 *   GET  → study programmes that have theses, for the "Program studi" select.
 *   POST { filters } → { total }: how many catalog rows match, recounted as the filter changes.
 */
import { count, inArray, isNotNull, sql } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { catalog, catalogType } from "@/db/schema/catalog";
import { cleanFilters } from "@/lib/research/answer-options";
import {
  catalogTypesFor,
  programLabel,
  programOf,
  THESIS_KINDS,
} from "@/lib/research/catalog-meta";
import { search } from "@/lib/research/search";

/** One programme; several raw `publisher` spellings can map to it. */
type Program = {
  value: string;
  label: string;
  publishers: string[];
  count: number;
};

let programs: { at: number; list: Program[] } | null = null;
const PROGRAMS_TTL = 6 * 60 * 60 * 1000;

async function loadPrograms(): Promise<Program[]> {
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

export async function GET() {
  try {
    return NextResponse.json({ programs: await loadPrograms() });
  } catch (error) {
    console.error("[api/research/filter] programs failed:", error);
    return NextResponse.json({ error: "Gagal memuat" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { filters?: unknown };
    const { total } = await search({
      filters: cleanFilters(body.filters),
      limit: 1,
    });
    return NextResponse.json({ total });
  } catch (error) {
    console.error("[api/research/filter] count failed:", error);
    return NextResponse.json({ error: "Gagal menghitung" }, { status: 500 });
  }
}
