/** Many catalog abstracts start with the heading word itself ("Abstrak …"). */
export function cleanAbstract(text: string): string {
  return text.replace(/^\s*(?:abstrak|abstract)\b[\s.:-]*/i, "").trim();
}

/** `/literatur-review/baru?q=…`: start a literature review project from a topic. */
export function projectHref(q: string): string {
  return `/literatur-review/baru?${new URLSearchParams({ q }).toString()}`;
}
