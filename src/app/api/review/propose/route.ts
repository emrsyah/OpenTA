import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { proposeCriteria } from "@/lib/review/criteria";

const body = z.object({ question: z.string().trim().min(8).max(600) });

/** First criteria, title and search queries for a question; nothing is stored. */
export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) {
    return NextResponse.json({ error: "Masuk dulu" }, { status: 401 });
  }
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Tulis pertanyaannya dulu" },
      { status: 400 },
    );
  }
  try {
    return NextResponse.json(
      await proposeCriteria(parsed.data.question, req.signal),
    );
  } catch (error) {
    console.error("[api/review/propose] failed:", error);
    return NextResponse.json(
      { error: "Gagal menyusun kriteria" },
      { status: 500 },
    );
  }
}
