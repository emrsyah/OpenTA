import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { ownedProject } from "@/lib/review/projects";
import { screenNext } from "@/lib/review/screen";
import { SLOTS } from "@/lib/review/shared";

/**
 * Checks the next batch of candidates against the criteria. The Saring tab calls this
 * in a loop while it is open, so no request runs longer than one batch.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({ headers: req.headers });
  const id = Number((await params).id);
  if (
    !session ||
    !Number.isInteger(id) ||
    !(await ownedProject(id, session.user.id))
  ) {
    return NextResponse.json(
      { error: "Proyek tidak ditemukan" },
      { status: 404 },
    );
  }
  const raw = new URL(req.url).searchParams.get("slot");
  const slot = raw === null ? undefined : Number(raw);
  if (
    slot !== undefined &&
    !(Number.isInteger(slot) && slot >= 0 && slot < SLOTS)
  ) {
    return NextResponse.json({ error: "Slot tidak dikenal" }, { status: 400 });
  }
  try {
    return NextResponse.json(await screenNext(id, req.signal, slot));
  } catch (error) {
    console.error("[api/review/screen] failed:", error);
    return NextResponse.json({ error: "Gagal menyaring" }, { status: 502 });
  }
}
