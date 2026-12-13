import { NextResponse } from "next/server";
import { guard, json, sessionUser } from "@/lib/koleksi/http";
import { getSavedIndex } from "@/lib/koleksi/server";

/** GET /api/koleksi/saved: what every "Simpan" control reads (collections + saved ids). */
export async function GET(req: Request) {
  const user = await sessionUser(req);
  if (user instanceof NextResponse) return user;
  return guard("saved index", async () => json(await getSavedIndex(user)));
}
