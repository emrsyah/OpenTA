import { NextResponse } from "next/server";
import { z } from "zod";
import {
  body,
  collectionName,
  guard,
  id,
  json,
  sessionUser,
} from "@/lib/koleksi/http";
import { deleteCollection, renameCollection } from "@/lib/koleksi/server";

type Ctx = { params: Promise<{ id: string }> };

async function collectionId(ctx: Ctx) {
  const parsed = id.safeParse((await ctx.params).id);
  return parsed.success ? parsed.data : null;
}

/** PATCH /api/koleksi/collections/:id { name }: rename (owner only). */
export async function PATCH(req: Request, ctx: Ctx) {
  const user = await sessionUser(req);
  if (user instanceof NextResponse) return user;
  const cid = await collectionId(ctx);
  if (cid === null) return json({ error: "Invalid id" }, 400);
  const input = await body(req, z.object({ name: collectionName }));
  if (input instanceof NextResponse) return input;
  return guard("rename collection", async () =>
    (await renameCollection(user, cid, input.name))
      ? json({ ok: true })
      : json({ error: "Not found" }, 404),
  );
}

/** DELETE /api/koleksi/collections/:id: its papers stay saved. */
export async function DELETE(req: Request, ctx: Ctx) {
  const user = await sessionUser(req);
  if (user instanceof NextResponse) return user;
  const cid = await collectionId(ctx);
  if (cid === null) return json({ error: "Invalid id" }, 400);
  return guard("delete collection", async () =>
    (await deleteCollection(user, cid))
      ? json({ ok: true })
      : json({ error: "Not found" }, 404),
  );
}
