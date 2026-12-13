/**
 * MCP keys of the signed-in student.
 *   GET  → { keys }
 *   POST { appLabel } → { key, plain }: the plain key is in this response only, never again.
 */
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { cleanAppLabel } from "@/lib/mcp/keys";
import { createKey, listKeys, MAX_ACTIVE_KEYS } from "@/lib/mcp/store";
import { crossSite, NO_STORE } from "./shared";

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) {
    return NextResponse.json({ error: "Masuk dulu" }, { status: 401 });
  }
  return NextResponse.json(
    { keys: await listKeys(session.user.id) },
    { headers: NO_STORE },
  );
}

export async function POST(req: Request) {
  if (crossSite(req)) {
    return NextResponse.json({ error: "Ditolak" }, { status: 403 });
  }
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) {
    return NextResponse.json({ error: "Masuk dulu" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const appLabel = cleanAppLabel(body?.appLabel);
  if (!appLabel) {
    return NextResponse.json(
      { error: "Nama aplikasi 1–40 karakter" },
      { status: 400 },
    );
  }
  const result = await createKey(session.user.id, appLabel);
  if (!result.ok) {
    return NextResponse.json(
      {
        error: `Maksimal ${MAX_ACTIVE_KEYS} kunci aktif. Cabut kunci yang tidak dipakai dulu.`,
      },
      { status: 409 },
    );
  }
  return NextResponse.json(
    { key: result.key, plain: result.plain },
    { status: 201, headers: NO_STORE },
  );
}
