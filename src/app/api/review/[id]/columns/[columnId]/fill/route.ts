import { NextResponse } from "next/server";
import { fillColumn } from "@/lib/review/matrix";
import { intParam, notFound, ownedProjectId } from "@/lib/review/route";

/** Fills the next batch of cells in a model column; the Matriks tab calls it in a loop. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string; columnId: string }> },
) {
  const p = await params;
  const owned = await ownedProjectId(req, p.id);
  const columnId = intParam(p.columnId);
  if (!owned || !columnId) return notFound();
  try {
    return NextResponse.json(
      await fillColumn(owned.id, owned.userId, columnId, req.signal),
    );
  } catch (error) {
    console.error("[api/review/fill] failed:", error);
    return NextResponse.json({ error: "Gagal mengisi kolom" }, { status: 502 });
  }
}
