/**
 * When Jelajah shows "Tanpa hasil" instead of a result list.
 *
 * The semantic arm always returns neighbours, so an empty list only happens when the
 * filters leave nothing. The more useful signal is a short query whose keywords no
 * thesis combines: "metaverse umkm" finds metaverse theses and UMKM theses, but none
 * about both. That is a research gap, and listing the neighbours as if they matched
 * would hide it. Long sentence queries are excluded: their words rarely co-occur even
 * when the results are good (probed 13 Dec 2026: "analisis sentimen twitter pemilu
 * 2024 indobert" → 0 theses with every word, yet strong semantic hits).
 */

/** Queries with more meaningful words than this are sentences, not keyword sets. */
export const GAP_MAX_TERMS = 3;

export function gapReason(input: {
  total: number;
  terms: string[];
  /** Theses (within the filters) that mention every term together. */
  allTermsCount: number | null;
  /** The user asked to see the similar results anyway. */
  showAll: boolean;
}): "filters" | "keywords" | null {
  if (input.total === 0) return "filters";
  if (input.showAll) return null;
  if (
    input.terms.length >= 1 &&
    input.terms.length <= GAP_MAX_TERMS &&
    input.allTermsCount === 0
  ) {
    return "keywords";
  }
  return null;
}
