import { NextResponse } from "next/server";
import { openGate, refundUnit } from "@/lib/ai/quota";
import { withAiContext } from "@/lib/ai/usage";
import { getPapers } from "@/lib/research/search";
import { touch } from "@/lib/review/projects";
import { notFound, ownedProjectId } from "@/lib/review/route";
import {
  includedIds,
  latestSynthesis,
  MIN_PAPERS,
  matrixChangedSince,
  type SynthesisView,
  synthesise,
  TooFewPapers,
} from "@/lib/review/synthesis";

/** The papers a synthesis cites, for the chips (the matrix may have changed since). */
async function withPapers(
  projectId: number,
  s: SynthesisView | null,
  included: number[],
) {
  const now = new Set(included);
  const setChanged =
    !!s &&
    (s.paperIds.length !== now.size || s.paperIds.some((id) => !now.has(id)));
  const [papers, cellsChanged] = await Promise.all([
    s ? getPapers(s.paperIds) : [],
    s && !setChanged ? matrixChangedSince(projectId, s.createdAt) : false,
  ]);
  return {
    synthesis: s,
    papers,
    included: included.length,
    minPapers: MIN_PAPERS,
    // Out of date when the included papers or what the matrix says about them changed.
    stale: setChanged || cellsChanged,
    staleReason: setChanged ? "papers" : cellsChanged ? "matrix" : null,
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
  return NextResponse.json(await withPapers(owned.id, s, included));
}

/** Makes a new version from the papers included now. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const owned = await ownedProjectId(req, (await params).id);
  if (!owned) return notFound();
  const gate = await openGate(req, owned.userId, "sintesis");
  if (!gate.ok) return gate.response;
  try {
    const s = await withAiContext(gate.ctx, () =>
      synthesise(owned.id, owned.project.question, req.signal),
    );
    await touch(owned.id);
    return NextResponse.json(
      await withPapers(owned.id, s, await includedIds(owned.id)),
    );
  } catch (error) {
    await refundUnit(gate.ctx);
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
