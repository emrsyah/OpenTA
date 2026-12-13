import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { LIBRARY_CAP, NAME_MAX } from "./types";

/** The session user's id, or a 401 response. Every Koleksi route starts here. */
export async function sessionUser(
  req: Request,
): Promise<string | NextResponse> {
  const session = await auth.api.getSession({ headers: req.headers });
  return (
    session?.user?.id ??
    NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  );
}

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

export const id = z.coerce.number().int().positive();
// "Pilih semua" can pick the whole library, so the cap matches it.
export const ids = z.array(id).min(1).max(LIBRARY_CAP);
export const collectionName = z.string().trim().min(1).max(NAME_MAX);

/** Parsed body, or a 400 response. */
export async function body<T extends z.ZodType>(
  req: Request,
  schema: T,
): Promise<z.infer<T> | NextResponse> {
  const raw = await req.json().catch(() => undefined);
  const parsed = schema.safeParse(raw);
  return parsed.success
    ? parsed.data
    : NextResponse.json({ error: "Invalid request" }, { status: 400 });
}

export async function guard<T>(
  label: string,
  run: () => Promise<T>,
): Promise<T | NextResponse> {
  try {
    return await run();
  } catch (error) {
    console.error(`[koleksi] ${label}:`, error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
