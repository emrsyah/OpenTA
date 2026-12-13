import { NextResponse } from "next/server";
import { z } from "zod";
import { decide } from "@/lib/review/projects";
import {
  badRequest,
  intParam,
  notFound,
  ownedProjectId,
} from "@/lib/review/route";

const body = z.object({
  decision: z.enum(["pending", "include", "maybe", "exclude"]),
  note: z.string().trim().max(1000).nullish(),
});

/** The student's decision on one candidate. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; catalogId: string }> },
) {
  const p = await params;
  const owned = await ownedProjectId(req, p.id);
  const catalogId = intParam(p.catalogId);
  if (!owned || !catalogId) return notFound();
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return badRequest("Keputusan tidak dikenal");
  const ok = await decide(
    owned.id,
    owned.userId,
    catalogId,
    parsed.data.decision,
    parsed.data.note || null,
  );
  return ok ? NextResponse.json({ success: true }) : notFound();
}
