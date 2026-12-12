import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { deleteProject, getReview } from "@/lib/review/projects";

const notFound = () =>
  NextResponse.json({ error: "Proyek tidak ditemukan" }, { status: 404 });

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return notFound();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return notFound();
  const review = await getReview(id, session.user.id);
  return review ? NextResponse.json(review) : notFound();
}

export async function DELETE(req: Request, { params }: Ctx) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return notFound();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return notFound();
  return (await deleteProject(id, session.user.id))
    ? NextResponse.json({ success: true })
    : notFound();
}
