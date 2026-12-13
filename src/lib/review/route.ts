/**
 * The session + ownership check every /api/review/[id]/… route starts with.
 */
import { NextResponse } from "next/server";
import type { ReviewProject } from "@/db/schema/review";
import { auth } from "@/lib/auth";
import { ownedProject } from "./projects";

export const notFound = () =>
  NextResponse.json({ error: "Proyek tidak ditemukan" }, { status: 404 });

export const badRequest = (error: string) =>
  NextResponse.json({ error }, { status: 400 });

/** The project id when the signed-in user owns it, else null. */
export async function ownedProjectId(
  req: Request,
  rawId: string,
): Promise<{ id: number; userId: string; project: ReviewProject } | null> {
  const id = intParam(rawId);
  if (id === null) return null;
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return null;
  const project = await ownedProject(id, session.user.id);
  return project ? { id, userId: session.user.id, project } : null;
}

const MAX_INT = 2_147_483_647; // Postgres integer: anything larger can't be a row id

export function intParam(raw: string | undefined | null): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 && n <= MAX_INT ? n : null;
}
