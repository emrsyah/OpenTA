import { NextResponse } from "next/server";
import { getMatrix, toCsv } from "@/lib/review/matrix";
import { notFound, ownedProjectId } from "@/lib/review/route";

/** The matrix as JSON, or as a CSV download with ?format=csv. */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const owned = await ownedProjectId(req, (await params).id);
  if (!owned) return notFound();
  const matrix = await getMatrix(owned.id);
  if (new URL(req.url).searchParams.get("format") !== "csv") {
    return NextResponse.json(matrix);
  }
  const slug = owned.project.title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  const name = `matriks-${slug || "proyek"}.csv`;
  // An ASCII fallback plus the UTF-8 name: a raw non-Latin-1 header value would throw.
  const ascii = name.normalize("NFKD").replace(/[^\x20-\x7e]/g, "");
  // A BOM so spreadsheet apps read the accents as UTF-8.
  return new NextResponse(`﻿${toCsv(matrix)}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`,
    },
  });
}
