/**
 * The vector expression behind `catalog_embedding_halfvec_idx` (HNSW, halfvec_cosine_ops).
 * Order by `${CATALOG_HALFVEC_SQL} <=> $q::halfvec(1024)` to use the index.
 */
export const CATALOG_HALFVEC_SQL = "embedding::halfvec(1024)";

/**
 * Cheap expression used only to RANK keyword matches (title A, subject C).
 * Ranking with CATALOG_TSV_SQL re-parses every matched abstract: ~3 s for 13k rows.
 * Abstract-only matches still come back (matching uses the full index); they just rank lower.
 * Replace with a stored tsvector column if keyword ranking needs the abstract.
 */
export const CATALOG_RANK_TSV_SQL =
  "setweight(to_tsvector('indonesian'::regconfig, coalesce(title, '')), 'A') || " +
  "setweight(to_tsvector('indonesian'::regconfig, coalesce(subject, '')), 'C')";

/**
 * The full-text expression behind `catalog_search_tsv_idx`.
 * Queries must use exactly this expression or Postgres will not use the index.
 * Weights: title A, abstract B, librarian subject C.
 */
export const CATALOG_TSV_SQL =
  "setweight(to_tsvector('indonesian'::regconfig, coalesce(title, '')), 'A') || " +
  "setweight(to_tsvector('indonesian'::regconfig, coalesce(abstract, '')), 'B') || " +
  "setweight(to_tsvector('indonesian'::regconfig, coalesce(subject, '')), 'C')";
