/**
 * "Kenapa muncul" (DESIGN.md §3, shared pattern): why a thesis is in the result list,
 * built only from signals the search really produced. Nothing is inferred or invented.
 */

export interface WhySignals {
  /** Which retrieval arms found it. */
  matchedBy: Array<"semantic" | "keyword">;
  /** Query words (as typed) found in the title. */
  titleTerms: string[];
  /** Query words found in the abstract or subject but not the title. */
  bodyTerms: string[];
  /** Its closest topic, and how many other results share it as their closest topic. */
  topic: { name: string; others: number } | null;
  /** Active filters this row matches that are worth saying out loud. */
  supervisor: string | null;
  program: string | null;
}

const quoted = (words: string[]) => words.map((w) => `“${w}”`).join(", ");

/** Topics shared by fewer results than this are noise, not a reason. */
const MIN_TOPIC_PEERS = 3;

export function whyReasons(query: string, s: WhySignals): string[] {
  const out: string[] = [];
  if (s.titleTerms.length) out.push(`Judul menyebut ${quoted(s.titleTerms)}`);
  if (s.bodyTerms.length) out.push(`Abstrak menyebut ${quoted(s.bodyTerms)}`);
  if (s.matchedBy.includes("semantic") && query) {
    out.push(
      s.titleTerms.length || s.bodyTerms.length
        ? "Maknanya juga dekat dengan pencarianmu"
        : `Maknanya dekat dengan “${query}”, walau kata kuncinya tidak muncul`,
    );
  }
  if (s.topic && s.topic.others >= MIN_TOPIC_PEERS) {
    out.push(`Topik ${s.topic.name}, sama dengan ${s.topic.others} hasil lain`);
  }
  if (s.supervisor) out.push(`Dibimbing ${s.supervisor}`);
  if (s.program) out.push(`Dari ${s.program}`);
  return out;
}

/**
 * Query words found in a text by the search's own rules are stems ("deteksi" matches
 * "mendeteksi"); this maps them back to the words the user typed, keeping their order.
 */
export function splitTerms(
  terms: string[],
  inTitle: string[],
  inAny: string[],
): { titleTerms: string[]; bodyTerms: string[] } {
  const title = new Set(inTitle);
  const any = new Set(inAny);
  return {
    titleTerms: terms.filter((t) => title.has(t)),
    bodyTerms: terms.filter((t) => any.has(t) && !title.has(t)),
  };
}
