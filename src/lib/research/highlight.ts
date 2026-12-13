/**
 * Where an abstract states its key figures. The enrichment checked each figure's quote
 * against the abstract after collapsing whitespace and lowercasing (enrich.ts
 * checkFigures), so the match here uses the same normalisation and maps the hit back
 * to the original text. A figure that cannot be found is skipped, never guessed.
 */

export interface Range {
  start: number;
  end: number;
}

/** Lowercased text with whitespace runs collapsed, and each char's original index. */
function normalise(text: string): { norm: string; map: number[] } {
  let norm = "";
  const map: number[] = [];
  let inSpace = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (/\s/.test(ch)) {
      if (!inSpace && norm.length) {
        norm += " ";
        map.push(i);
      }
      inSpace = true;
      continue;
    }
    inSpace = false;
    norm += ch.toLowerCase();
    map.push(i);
  }
  if (norm.endsWith(" ")) {
    norm = norm.slice(0, -1);
    map.pop();
  }
  return { norm, map };
}

const squash = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Ranges of each figure's number (its `display`) inside the abstract, located within
 * its quoted sentence so "90%" highlights the right occurrence. Sorted, merged.
 */
export function figureRanges(
  abstract: string,
  figures: Array<{ display: string; quote: string }>,
): Range[] {
  if (!abstract || !figures.length) return [];
  const { norm, map } = normalise(abstract);
  const ranges: Range[] = [];
  for (const f of figures) {
    const quote = squash(f.quote);
    const display = squash(f.display);
    if (!quote || !display) continue;
    const q = norm.indexOf(quote);
    if (q === -1) continue;
    const d = norm.indexOf(display, q);
    if (d === -1 || d + display.length > q + quote.length) continue;
    const last = d + display.length - 1;
    ranges.push({ start: map[d], end: map[last] + 1 });
  }
  ranges.sort((a, b) => a.start - b.start);
  const merged: Range[] = [];
  for (const r of ranges) {
    const prev = merged.at(-1);
    if (prev && r.start <= prev.end) prev.end = Math.max(prev.end, r.end);
    else merged.push({ ...r });
  }
  return merged;
}

/** Text split into plain and marked pieces, in order. */
export function splitRanges(
  text: string,
  ranges: Range[],
): Array<{ text: string; mark: boolean }> {
  const out: Array<{ text: string; mark: boolean }> = [];
  let at = 0;
  for (const r of ranges) {
    if (r.start > at) out.push({ text: text.slice(at, r.start), mark: false });
    out.push({ text: text.slice(r.start, r.end), mark: true });
    at = r.end;
  }
  if (at < text.length) out.push({ text: text.slice(at), mark: false });
  return out;
}
