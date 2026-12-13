import { NextResponse } from "next/server";
import { getPapers } from "@/lib/research/search";
import { touch } from "@/lib/review/projects";
import { notFound, ownedProjectId } from "@/lib/review/route";
import {
  includedIds,
  latestSynthesis,
  MIN_PAPERS,
  type SynthesisView,
  synthesise,
  TooFewPapers,
} from "@/lib/review/synthesis";

/** The papers a synthesis cites, for the chips (the matrix may have changed since). */
async function withPapers(s: SynthesisView | null, included: number[]) {
  const papers = s ? await getPapers(s.paperIds) : [];
  const now = new Set(included);
  return {
    synthesis: s,
    papers,
    included: included.length,
    minPapers: MIN_PAPERS,
    // Out of date when the included set is no longer the one it was made from.
    stale:
      !!s &&
      (s.paperIds.length !== now.size || s.paperIds.some((id) => !now.has(id))),
  };
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const owned = await ownedProjectId(req, (await params).id);
  if (!owned) return notFound();
  const [s, included] = await Promise.all([
    latestSynthesis(owned.id),
    includedIds(owned.id),
  ]);
  return NextResponse.json(await withPapers(s, included));
}

/** Makes a new version from the papers included now. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const owned = await ownedProjectId(req, (await params).id);
  if (!owned) return notFound();
  try {
    const s = await synthesise(owned.id, owned.project.question, req.signal);
    await touch(owned.id);
    return NextResponse.json(await withPapers(s, await includedIds(owned.id)));
  } catch (error) {
    if (error instanceof TooFewPapers) {
      return NextResponse.json(
        { error: `Masukkan minimal ${MIN_PAPERS} paper dulu` },
        { status: 400 },
      );
    }
    console.error("[api/review/synthesis] failed:", error);
    return NextResponse.json(
      { error: "Sintesis belum bisa dibuat" },
      { status: 502 },
    );
  }
}
