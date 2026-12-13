import { NextResponse } from "next/server";
import { quotaFor } from "@/lib/ai/quota";
import { auth } from "@/lib/auth";

/** Today's AI quota for the signed-in student (sidebar, Akun, the pages that use AI). */
export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) {
    return NextResponse.json({ error: "Masuk dulu" }, { status: 401 });
  }
  return NextResponse.json(await quotaFor(session.user.id), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
