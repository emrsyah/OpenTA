/**
 * Shared types for the research layer. Web pages, the chat agent and the MCP server
 * all call src/lib/research/*, so these shapes are the contract between them.
 */

/** Plain grouping of the 32 raw `catalog_type` values. */
export type WorkKind =
  | "ta_d3"
  | "skripsi"
  | "tesis"
  | "disertasi"
  | "buku"
  | "jurnal"
  | "lainnya";

export interface ProgramRef {
  /** Stable key, e.g. "s1-informatika-purwokerto". */
  key: string;
  level: "D3" | "D4" | "S1" | "S1 Terapan" | "S2" | "S3" | null;
  /** Name as written in the catalog, e.g. "Teknik Informatika". */
  name: string;
  /** null = main campus (Bandung). */
  campus: string | null;
  /** The raw `publisher` value it came from. */
  raw: string;
}

export interface SearchFilters {
  kinds?: WorkKind[];
  yearFrom?: number;
  yearTo?: number;
  /** Raw `publisher` values (use the program facet to get them). */
  publishers?: string[];
  /** Case-insensitive substring of the supervisor field. */
  supervisor?: string;
  /** Every term must appear in title, abstract or subject. */
  mustMention?: string[];
  /** Restrict to these catalog ids (e.g. a user's collection). */
  ids?: number[];
  /** Only rows with an access link (PDF / online). */
  hasLink?: boolean;
}

export interface PaperCard {
  id: number;
  title: string;
  authors: string[];
  year: number | null;
  catalogType: string | null;
  kind: WorkKind;
  program: ProgramRef | null;
  supervisors: string[];
  subject: string | null;
  abstract: string | null;
  accessLink: string | null;
  /** Fused rank score (RRF). Only comparable within one result set. */
  score: number;
  /** Which retrieval arms found it. */
  matchedBy: Array<"semantic" | "keyword">;
}

export interface FacetBucket {
  value: string;
  label: string;
  count: number;
}

export interface SearchFacets {
  kinds: FacetBucket[];
  years: FacetBucket[];
  programs: FacetBucket[];
  supervisors: FacetBucket[];
}

export interface SearchResult {
  items: PaperCard[];
  /**
   * Number of candidates found. With a query this is the fused candidate set
   * (capped, see CANDIDATES in search.ts), not "every row that mentions a word".
   */
  total: number;
  facets?: SearchFacets;
  /** Every fused candidate id, best first (only with `withFacets`): for aggregates over the set. */
  candidateIds?: number[];
  /** "hybrid" normally; "keyword" when embeddings were unavailable. */
  mode: "hybrid" | "keyword" | "filter";
}

/** "relevance" is newest-first when there is no query. */
export type SearchOrder = "relevance" | "newest" | "oldest";

export interface SearchInput {
  query?: string;
  filters?: SearchFilters;
  limit?: number;
  offset?: number;
  withFacets?: boolean;
  order?: SearchOrder;
  /**
   * Leave out abstracts entirely (returned as null). Without it, only the returned page
   * carries abstracts: they are most of the payload (~350 KB for 100 candidates), and the
   * DB link, not the query, is the slow part.
   */
  withoutAbstracts?: boolean;
}
