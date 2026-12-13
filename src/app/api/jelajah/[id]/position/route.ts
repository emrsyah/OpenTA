/**
 * GET /api/jelajah/:id/position → "Posisi di topik" for the Jelajah preview panel.
 * Public catalog data (same as the detail page); one SQL statement.
 */
import { NextResponse } from "next/server";
import { getTopicPosition, parsePaperId } from "@/lib/research/browse/paper";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const id = parsePaperId((await params).id);
  if (!id)
    return NextResponse.json({ error: "Id tidak valid" }, { status: 400 });
  try {
    const position = await getTopicPosition(id);
    return NextResponse.json(
      { position },
      // Topic tags and attributes change only when the batch scripts run.
      { headers: { "Cache-Control": "public, max-age=3600" } },
    );
  } catch (error) {
    console.error("[api/jelajah/position] failed:", error);
    return NextResponse.json({ error: "Gagal memuat" }, { status: 500 });
  }
}
