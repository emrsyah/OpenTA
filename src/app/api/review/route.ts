import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { createProject } from "@/lib/review/projects";
import { criterionInput, isCheckedKind } from "@/lib/review/shared";

const body = z.object({
  title: z.string().trim().min(1).max(120),
  question: z.string().trim().min(8).max(600),
  criteria: z.array(criterionInput).min(1).max(8),
  queries: z.array(z.string().trim().min(1).max(200)).max(3),
  origin: z
    .object({ kind: z.string().max(20), ref: z.string().max(128).nullish() })
    .default({ kind: "kosong" }),
});

/** Creates a review project and finds its candidates (≈10 s: the catalog searches). */
export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) {
    return NextResponse.json({ error: "Masuk dulu" }, { status: 401 });
  }
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Isian tidak lengkap" }, { status: 400 });
  }
  const checked = parsed.data.criteria.filter((c) => isCheckedKind(c.kind));
  if (!checked.length) {
    return NextResponse.json(
      { error: "Tambahkan minimal satu kriteria topik, metode, atau bebas" },
      { status: 400 },
    );
  }
  try {
    const id = await createProject({
      userId: session.user.id,
      ...parsed.data,
      origin: {
        kind: parsed.data.origin.kind,
        ref: parsed.data.origin.ref ?? null,
      },
    });
    return NextResponse.json({ id });
  } catch (error) {
    console.error("[api/review] create failed:", error);
    return NextResponse.json(
      { error: "Gagal membuat proyek" },
      { status: 500 },
    );
  }
}
