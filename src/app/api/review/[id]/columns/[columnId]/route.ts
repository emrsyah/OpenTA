import { NextResponse } from "next/server";
import { deleteColumn } from "@/lib/review/matrix";
import { touch } from "@/lib/review/projects";
import { intParam, notFound, ownedProjectId } from "@/lib/review/route";

type Ctx = { params: Promise<{ id: string; columnId: string }> };

/** Removes a column the student added (preset columns stay). */
export async function DELETE(req: Request, { params }: Ctx) {
  const p = await params;
  const owned = await ownedProjectId(req, p.id);
  const columnId = intParam(p.columnId);
  if (!owned || !columnId) return notFound();
  if (!(await deleteColumn(owned.id, columnId))) return notFound();
  await touch(owned.id);
  return NextResponse.json({ success: true });
}
