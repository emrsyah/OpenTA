import { NextResponse } from "next/server";
import { countUnits, openGate } from "@/lib/ai/quota";
import { withAiContext } from "@/lib/ai/usage";
import { badRequest, notFound, ownedProjectId } from "@/lib/review/route";
import { screenNext } from "@/lib/review/screen";
import { SLOTS } from "@/lib/review/shared";

/**
 * Checks the next batch of candidates against the criteria. The workspace calls this in
 * SLOTS lanes while it is open, so no request runs longer than one batch. Each batch
 * counts its papers toward the student's daily screening quota.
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
  const gate = await openGate(req, owned.userId, "saring");
  if (!gate.ok) return gate.response;
  try {
    const result = await withAiContext(gate.ctx, () =>
      screenNext(owned.id, req.signal, slot),
    );
    await countUnits(gate.ctx, result.checked);
    return NextResponse.json(result);
  } catch (error) {
    console.error("[api/review/screen] failed:", error);
    return NextResponse.json({ error: "Gagal menyaring" }, { status: 502 });
  }
}
