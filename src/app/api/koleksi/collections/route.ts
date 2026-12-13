import { NextResponse } from "next/server";
import { z } from "zod";
import {
  body,
  collectionName,
  guard,
  json,
  sessionUser,
} from "@/lib/koleksi/http";
import { createCollection } from "@/lib/koleksi/server";

/** POST /api/koleksi/collections { name }: a new, empty collection. */
export async function POST(req: Request) {
  const user = await sessionUser(req);
  if (user instanceof NextResponse) return user;
  const input = await body(req, z.object({ name: collectionName }));
  if (input instanceof NextResponse) return input;
  return guard("create collection", async () =>
    json({ collection: await createCollection(user, input.name) }, 201),
  );
}
