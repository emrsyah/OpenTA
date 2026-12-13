/**
 * Sequential ramp steps (DESIGN.md 2.1) with no imports, so client components can use
 * them without pulling server code. 0 is its own state, then 1–2, 3–5, 6–9, 10+.
 */
export type SeqLevel = 0 | 1 | 2 | 3 | 4;

export function seqLevel(count: number): SeqLevel {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 9) return 3;
  return 4;
}

export const SEQ_LEGEND: Array<{ level: Exclude<SeqLevel, 0>; label: string }> =
  [
    { level: 1, label: "1–2" },
    { level: 2, label: "3–5" },
    { level: 3, label: "6–9" },
    { level: 4, label: "10+" },
  ];
