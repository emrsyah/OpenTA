import { NextResponse } from "next/server";
import { guard, json, sessionUser } from "@/lib/koleksi/http";
import { getLibrary } from "@/lib/koleksi/server";

/** GET /api/koleksi: collections, saved papers (no abstracts) and review projects, one query. */
export async function GET(req: Request) {
  const user = await sessionUser(req);
  if (user instanceof NextResponse) return user;
  return guard("library", async () => json(await getLibrary(user)));
}
