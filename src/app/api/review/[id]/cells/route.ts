import { NextResponse } from "next/server";
import { z } from "zod";
import { updateCell } from "@/lib/review/matrix";
import { touch } from "@/lib/review/projects";
import { badRequest, notFound, ownedProjectId } from "@/lib/review/route";

const body = z
  .object({
    columnId: z.number().int().positive(),
    catalogId: z.number().int().positive(),
    value: z.string().max(1000).nullable().optional(),
    verified: z.literal(true).optional(),
  })
  .refine((b) => b.value !== undefined || b.verified, "Tidak ada perubahan");

/** "Ubah isi" (a new value) or "Tandai benar" (verified as is). */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const owned = await ownedProjectId(req, (await params).id);
  if (!owned) return notFound();
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return badRequest("Perubahan sel tidak dikenal");
  const { columnId, catalogId, value, verified } = parsed.data;
  const ok = await updateCell(owned.id, columnId, catalogId, {
    value,
    verified,
  });
  if (!ok) return notFound();
  await touch(owned.id);
  return NextResponse.json({ success: true });
}
