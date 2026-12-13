import { NextResponse } from "next/server";
import { z } from "zod";
import { body, guard, id, ids, json, sessionUser } from "@/lib/koleksi/http";
import {
  addToReviewProject,
  movePapers,
  removePapers,
  savePapers,
  setNote,
} from "@/lib/koleksi/server";
import { NOTE_MAX } from "@/lib/koleksi/types";

const action = z.discriminatedUnion("action", [
  /** Save, into a collection or (null) into none. Idempotent. */
  z.object({
    action: z.literal("save"),
    catalogIds: ids,
    collectionId: id.nullable(),
  }),
  /** Out of one collection (stays saved), or (null) unsave entirely. */
  z.object({
    action: z.literal("remove"),
    catalogIds: ids,
    collectionId: id.nullable(),
  }),
  z.object({ action: z.literal("move"), catalogIds: ids, from: id, to: id }),
  z.object({
    action: z.literal("note"),
    catalogId: id,
    note: z.string().max(NOTE_MAX).nullable(),
  }),
  z.object({ action: z.literal("project"), catalogIds: ids, projectId: id }),
]);

const notFound = () => json({ error: "Not found" }, 404);

/** POST /api/koleksi/papers: every change to saved papers, one statement each. */
export async function POST(req: Request) {
  const user = await sessionUser(req);
  if (user instanceof NextResponse) return user;
  const input = await body(req, action);
  if (input instanceof NextResponse) return input;

  return guard(input.action, async () => {
    switch (input.action) {
      case "save":
        return (await savePapers(user, input.catalogIds, input.collectionId))
          ? json({ ok: true })
          : notFound();
      case "remove":
        await removePapers(user, input.catalogIds, input.collectionId);
        return json({ ok: true });
      case "move":
        return (await movePapers(user, input.catalogIds, input.from, input.to))
          ? json({ ok: true })
          : notFound();
      case "note": {
        const note = input.note?.trim() || null;
        return (await setNote(user, input.catalogId, note))
          ? json({ ok: true })
          : notFound();
      }
      case "project": {
        const res = await addToReviewProject(
          user,
          input.projectId,
          input.catalogIds,
        );
        return res ? json({ ok: true, ...res }) : notFound();
      }
    }
  });
}
