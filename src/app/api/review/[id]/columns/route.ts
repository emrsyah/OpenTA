import { NextResponse } from "next/server";
import { z } from "zod";
import { addColumn } from "@/lib/review/matrix";
import { touch } from "@/lib/review/projects";
import { badRequest, notFound, ownedProjectId } from "@/lib/review/route";

const body = z.object({
  label: z.string().trim().min(1).max(60),
  instruction: z.string().trim().min(4).max(400),
  valueKind: z.enum(["text", "number", "list"]),
});

/** A column the model fills from each included paper's abstract. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const owned = await ownedProjectId(req, (await params).id);
  if (!owned) return notFound();
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return badRequest("Isi nama kolom dan apa yang dicari");
  const id = await addColumn(owned.id, parsed.data);
  await touch(owned.id);
  return NextResponse.json({ id });
}
