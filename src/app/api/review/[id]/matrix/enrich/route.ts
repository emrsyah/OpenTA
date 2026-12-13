import { NextResponse } from "next/server";
import { countUnits, openGate } from "@/lib/ai/quota";
import { withAiContext } from "@/lib/ai/usage";
import { enrichIncluded } from "@/lib/review/matrix";
import { notFound, ownedProjectId } from "@/lib/review/route";

/** Preset columns one enrichment fills (Metode, Data, Angka kunci, Temuan). */
const CELLS_PER_PAPER = 4;

/**
 * Enriches the next few included papers the catalog has not enriched yet. One paper
 * fills the four preset columns, so it counts as four matrix cells.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const owned = await ownedProjectId(req, (await params).id);
  if (!owned) return notFound();
  const gate = await openGate(req, owned.userId, "matriks");
  if (!gate.ok) return gate.response;
  try {
    const result = await withAiContext(gate.ctx, () =>
      enrichIncluded(owned.id),
    );
    await countUnits(gate.ctx, result.enriched * CELLS_PER_PAPER);
    return NextResponse.json(result);
  } catch (error) {
    console.error("[api/review/enrich] failed:", error);
    return NextResponse.json(
      { error: "Gagal membaca abstrak" },
      { status: 502 },
    );
  }
}
