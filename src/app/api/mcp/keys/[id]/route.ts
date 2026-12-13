/**
 * One MCP key of the signed-in student. Every query is scoped by user id.
 *   PATCH { appLabel? , tools? } → { key }   rename, or switch tools (at least one stays on)
 *   PATCH { revoke: true }       → { key }   revoke (the row and its usage history stay)
 *   DELETE                       → { ok }    only for revoked keys; removes its usage too
 */
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { cleanAppLabel } from "@/lib/mcp/keys";
import { deleteKey, revokeKey, updateKey } from "@/lib/mcp/store";
import { cleanToolList, type ToolName } from "@/lib/mcp/tools";
import { crossSite, NO_STORE } from "../shared";

type Ctx = { params: Promise<{ id: string }> };

const notFound = () =>
  NextResponse.json({ error: "Kunci tidak ditemukan" }, { status: 404 });
const bad = (error: string) => NextResponse.json({ error }, { status: 400 });

async function guard(req: Request, params: Ctx["params"]) {
  if (crossSite(req)) return { error: NextResponse.json({}, { status: 403 }) };
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return { error: notFound() };
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return { error: notFound() };
  return { userId: session.user.id, id };
}

export async function PATCH(req: Request, { params }: Ctx) {
  const g = await guard(req, params);
  if ("error" in g) return g.error;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("Isi permintaan kosong");

  if (body.revoke === true) {
    const key = await revokeKey(g.userId, g.id);
    return key ? NextResponse.json({ key }, { headers: NO_STORE }) : notFound();
  }

  const patch: { appLabel?: string; tools?: ToolName[] } = {};
  if ("appLabel" in body) {
    const label = cleanAppLabel(body.appLabel);
    if (!label) return bad("Nama aplikasi 1–40 karakter");
    patch.appLabel = label;
  }
  if ("tools" in body) {
    const tools = cleanToolList(body.tools);
    if (!tools?.length) return bad("Nyalakan minimal satu tool");
    patch.tools = tools;
  }
  if (!Object.keys(patch).length) return bad("Tidak ada yang diubah");
  const key = await updateKey(g.userId, g.id, patch);
  return key ? NextResponse.json({ key }, { headers: NO_STORE }) : notFound();
}

export async function DELETE(req: Request, { params }: Ctx) {
  const g = await guard(req, params);
  if ("error" in g) return g.error;
  return (await deleteKey(g.userId, g.id))
    ? NextResponse.json({ ok: true })
    : notFound();
}
