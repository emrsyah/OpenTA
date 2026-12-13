/**
 * Beranda filter popover.
 *   GET  → study programmes that have theses, for the "Program studi" select.
 *   POST { filters } → { total }: how many catalog rows match, recounted as the filter changes.
 */
import { type NextRequest, NextResponse } from "next/server";
import { cleanFilters } from "@/lib/research/answer-options";
import { loadPrograms } from "@/lib/research/programs";
import { search } from "@/lib/research/search";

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
