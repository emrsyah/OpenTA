/**
 * The paper set behind a generated page, both ways: the server packs the inputs of
 * analyse() for the relevant papers, the browser unpacks them and runs the same analyse().
 * Pure; the round trip is tested to give the same analysis.
 */
import {
  type Analysis,
  analyse,
  type BuildInput,
  type PaperAttributesRow,
} from "../build";
import type { Dataset, Report } from "../schema";

/** Only the relevant papers: analyse() never reads the rest of the pool. */
export function packDataset(input: BuildInput): Dataset {
  const ids = new Set(input.papers.map((p) => p.id));
  const attributes: Dataset["attributes"] = {};
  for (const id of ids) {
    const a = input.attributes.get(id);
    if (a) attributes[String(id)] = a;
  }
  return {
    attributes,
    supervisors: input.supervisors.filter((s) => ids.has(s.catalogId)),
  };
}

/** The analysis a report was built from; null for reports without a dataset. */
export function unpackAnalysis(report: Report): Analysis | null {
  const data = report.dataset;
  if (!data) return null;
  const attributes = new Map<number, PaperAttributesRow>();
  // Stored rows came from PaperAttributesRow; analyse() checks metric names itself.
  for (const [id, a] of Object.entries(data.attributes))
    attributes.set(Number(id), a as PaperAttributesRow);
  return analyse({
    depth: report.run.depth,
    format: report.run.format,
    queries: report.run.queries,
    found: report.run.found,
    screened: report.run.screened,
    papers: report.papers.map((p) => ({
      id: p.id,
      title: p.title,
      authors: p.authors,
      year: p.year,
      kind: p.kind,
      abstract: p.abstract,
      accessLink: p.accessLink,
    })),
    attributes,
    supervisors: data.supervisors,
  });
}
