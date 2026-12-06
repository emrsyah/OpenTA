/**
 * The vector expression behind `catalog_embedding_halfvec_idx` (HNSW, halfvec_cosine_ops).
 * Order by `${CATALOG_HALFVEC_SQL} <=> $q::halfvec(1024)` to use the index.
 */
export const CATALOG_HALFVEC_SQL = "embedding::halfvec(1024)";

/**
 * The full-text expression behind `catalog_search_tsv_idx`.
 * Queries must use exactly this expression or Postgres will not use the index.
 * Weights: title A, abstract B, librarian subject C.
 */
export const CATALOG_TSV_SQL =
  "setweight(to_tsvector('indonesian'::regconfig, coalesce(title, '')), 'A') || " +
  "setweight(to_tsvector('indonesian'::regconfig, coalesce(abstract, '')), 'B') || " +
  "setweight(to_tsvector('indonesian'::regconfig, coalesce(subject, '')), 'C')";
