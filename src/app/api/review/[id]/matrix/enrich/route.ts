import { NextResponse } from "next/server";
import { enrichIncluded } from "@/lib/review/matrix";
import { notFound, ownedProjectId } from "@/lib/review/route";

/** Enriches the next few included papers the catalog has not enriched yet. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const owned = await ownedProjectId(req, (await params).id);
  if (!owned) return notFound();
  try {
    return NextResponse.json(await enrichIncluded(owned.id));
  } catch (error) {
    console.error("[api/review/enrich] failed:", error);
    return NextResponse.json(
      { error: "Gagal membaca abstrak" },
      { status: 502 },
    );
  }
}
