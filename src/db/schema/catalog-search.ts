import { customType } from "drizzle-orm/pg-core";

/**
 * The vector expression behind `catalog_embedding_halfvec_idx` (HNSW, halfvec_cosine_ops).
 * Order by `${CATALOG_HALFVEC_SQL} <=> $q::halfvec(1024)` to use the index.
 */
export const CATALOG_HALFVEC_SQL = "embedding::halfvec(1024)";

/**
 * The full-text value stored in `catalog.search_tsv` (GIN `catalog_search_tsv_col_idx`).
 * Kept current by the trigger `catalog_search_tsv_trg` (scripts/add-search-tsv.ts).
 * Weights: title A, abstract B, librarian subject C.
 */
export const CATALOG_TSV_SQL =
  "setweight(to_tsvector('indonesian'::regconfig, coalesce(title, '')), 'A') || " +
  "setweight(to_tsvector('indonesian'::regconfig, coalesce(abstract, '')), 'B') || " +
  "setweight(to_tsvector('indonesian'::regconfig, coalesce(subject, '')), 'C')";

/** Postgres `tsvector`, read-only from the app (the trigger writes it). */
export const tsvector = customType<{ data: string }>({
  dataType: () => "tsvector",
});
