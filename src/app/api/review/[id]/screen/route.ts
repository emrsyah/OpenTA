import { NextResponse } from "next/server";
import { badRequest, notFound, ownedProjectId } from "@/lib/review/route";
import { screenNext } from "@/lib/review/screen";
import { SLOTS } from "@/lib/review/shared";

/**
 * Checks the next batch of candidates against the criteria. The workspace calls this in
 * SLOTS lanes while it is open, so no request runs longer than one batch.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const owned = await ownedProjectId(req, (await params).id);
  if (!owned) return notFound();
  const raw = new URL(req.url).searchParams.get("slot");
  const slot = raw === null ? undefined : Number(raw);
  if (
    slot !== undefined &&
    !(Number.isInteger(slot) && slot >= 0 && slot < SLOTS)
  ) {
    return badRequest("Slot tidak dikenal");
  }
  try {
    return NextResponse.json(await screenNext(owned.id, req.signal, slot));
  } catch (error) {
    console.error("[api/review/screen] failed:", error);
    return NextResponse.json({ error: "Gagal menyaring" }, { status: 502 });
  }
}
