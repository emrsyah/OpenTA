import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { decide } from "@/lib/review/projects";

const body = z.object({
  decision: z.enum(["pending", "include", "maybe", "exclude"]),
  note: z.string().trim().max(1000).nullish(),
});

/** The student's decision on one candidate. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; catalogId: string }> },
) {
  const session = await auth.api.getSession({ headers: req.headers });
  const p = await params;
  const id = Number(p.id);
  const catalogId = Number(p.catalogId);
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!session || !Number.isInteger(id) || !Number.isInteger(catalogId)) {
    return NextResponse.json({ error: "Tidak ditemukan" }, { status: 404 });
  }
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Keputusan tidak dikenal" },
      { status: 400 },
    );
  }
  const ok = await decide(
    id,
    session.user.id,
    catalogId,
    parsed.data.decision,
    parsed.data.note || null,
  );
  return ok
    ? NextResponse.json({ success: true })
    : NextResponse.json({ error: "Tidak ditemukan" }, { status: 404 });
}
