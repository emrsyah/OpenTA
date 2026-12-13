import { NextResponse } from "next/server";
import { guard, id, json, sessionUser } from "@/lib/koleksi/http";
import { getSimilar, getStarters } from "@/lib/koleksi/server";

/**
 * GET /api/koleksi/suggestions?kind=similar[&collection=ID]: nearest unsaved theses.
 * GET /api/koleksi/suggestions?kind=starters: papers behind recent Beranda answers.
 * A collection id that is not the user's simply has no rows, so nothing leaks.
 */
export async function GET(req: Request) {
  const user = await sessionUser(req);
  if (user instanceof NextResponse) return user;
  const params = new URL(req.url).searchParams;
  if (params.get("kind") === "starters")
    return guard("starters", async () =>
      json({ papers: await getStarters(user) }),
    );
  const raw = params.get("collection");
  const collection = raw ? id.safeParse(raw) : null;
  if (collection && !collection.success)
    return json({ error: "Invalid collection" }, 400);
  return guard("similar", async () =>
    json({
      papers: await getSimilar(user, collection ? collection.data : null),
    }),
  );
}
