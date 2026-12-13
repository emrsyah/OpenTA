/**
 * Where each criterion's quote sits in the abstract, for highlighting. Matches the same
 * way the quote was validated (screen.ts quoteIn): words in order, any case or
 * punctuation between them, a quote cut with "…" as separate parts.
 */
export interface Mark<T> {
  start: number;
  end: number;
  tag: T;
}

export type Segment<T> = { text: string; tag: T | null };

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function findMarks<T>(
  abstract: string,
  quotes: Array<{ quote: string; tag: T }>,
): Mark<T>[] {
  const marks: Mark<T>[] = [];
  for (const { quote, tag } of quotes) {
    for (const part of quote.split(/\.{3}|…/)) {
      const words = part.match(/[\p{L}\p{N}]+/gu);
      if (!words || words.length < 2) continue;
      const re = new RegExp(
        `(?<![\\p{L}\\p{N}])${words.map(escapeRegExp).join("[^\\p{L}\\p{N}]+")}(?![\\p{L}\\p{N}])`,
        "iu",
      );
      const m = re.exec(abstract);
      if (m) marks.push({ start: m.index, end: m.index + m[0].length, tag });
    }
  }
  // Earlier marks win where two overlap.
  marks.sort((a, b) => a.start - b.start);
  const out: Mark<T>[] = [];
  for (const m of marks) {
    const last = out[out.length - 1];
    if (last && m.start < last.end) continue;
    out.push(m);
  }
  return out;
}

export function segments<T>(text: string, marks: Mark<T>[]): Segment<T>[] {
  const out: Segment<T>[] = [];
  let at = 0;
  for (const m of marks) {
    if (m.start > at) out.push({ text: text.slice(at, m.start), tag: null });
    out.push({ text: text.slice(m.start, m.end), tag: m.tag });
    at = m.end;
  }
  if (at < text.length) out.push({ text: text.slice(at), tag: null });
  return out;
}
