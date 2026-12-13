/**
 * GET ?program=<key> → theses per year for one study programme (onboarding preview).
 * Public catalog counts, like the Beranda filter's programme list.
 */
import { NextResponse } from "next/server";
import { PROGRAM_KEY } from "@/lib/profile/options";
import { programYears } from "@/lib/research/programs";

export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get("program") ?? "";
  if (key.length > 120 || !PROGRAM_KEY.test(key)) {
    return NextResponse.json({ error: "Invalid program" }, { status: 400 });
  }
  try {
    const data = await programYears(key);
    if (!data) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(data, {
      headers: { "Cache-Control": "public, max-age=3600" },
    });
  } catch (error) {
    console.error("[api/research/program-years]", error);
    return NextResponse.json({ error: "Gagal memuat" }, { status: 500 });
  }
}
