/**
 * The gap map, computed from the synthesis groups (client-safe: no database).
 */
import type { SynthesisContent } from "@/db/schema/review";

export interface GapCell {
  method: string;
  data: string;
  count: number;
}

/** Method × data counts from the groups, plus the biggest empty pairing. */
export function gapMap(c: SynthesisContent) {
  const cells: GapCell[] = [];
  for (const m of c.methods) {
    const ms = new Set(m.papers);
    for (const d of c.data) {
      cells.push({
        method: m.label,
        data: d.label,
        count: d.papers.filter((p) => ms.has(p)).length,
      });
    }
  }
  const named = (label: string) => !/^lain/i.test(label);
  const size = (groups: SynthesisContent["methods"], label: string) =>
    groups.find((g) => g.label === label)?.papers.length ?? 0;
  // The empty pairing whose method and data are each used at least twice elsewhere.
  const gap =
    cells
      .filter((x) => x.count === 0 && named(x.method) && named(x.data))
      .map((x) => ({
        ...x,
        weight: Math.min(size(c.methods, x.method), size(c.data, x.data)),
      }))
      .filter((x) => x.weight >= 2)
      .sort((a, b) => b.weight - a.weight)[0] ?? null;
  return { cells, gap };
}
