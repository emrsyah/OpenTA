import { NextResponse } from "next/server";
import { countUnits, openGate } from "@/lib/ai/quota";
import { withAiContext } from "@/lib/ai/usage";
import { fillColumn } from "@/lib/review/matrix";
import { intParam, notFound, ownedProjectId } from "@/lib/review/route";

/**
 * Fills the next batch of cells in a model column; the Matriks tab calls it in a loop.
 * Each batch counts its cells toward the student's daily matrix quota.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string; columnId: string }> },
) {
  const p = await params;
  const owned = await ownedProjectId(req, p.id);
  const columnId = intParam(p.columnId);
  if (!owned || !columnId) return notFound();
  const gate = await openGate(req, owned.userId, "matriks");
  if (!gate.ok) return gate.response;
  try {
    const result = await withAiContext(gate.ctx, () =>
      fillColumn(owned.id, owned.userId, columnId, req.signal),
    );
    await countUnits(gate.ctx, result.filled);
    return NextResponse.json(result);
  } catch (error) {
    console.error("[api/review/fill] failed:", error);
    return NextResponse.json({ error: "Gagal mengisi kolom" }, { status: 502 });
  }
}
