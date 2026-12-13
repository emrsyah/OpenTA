/**
 * Adds the vector search index on `catalog` (TODO 3.4). Additive only; safe to re-run.
 * (The full-text side now lives in scripts/add-search-tsv.ts.)
 * Uses CREATE INDEX CONCURRENTLY, which cannot run inside a transaction, so this is
 * a script rather than a drizzle-kit migration. The indexes are also declared in
 * src/db/schema/catalog.ts so drizzle-kit sees them.
 *
 *   bun scripts/apply-search-indexes.ts
 *
 * Undo: DROP INDEX CONCURRENTLY catalog_embedding_halfvec_idx;
 */
import postgres from "postgres";
import { CATALOG_HALFVEC_SQL } from "../src/db/schema/catalog-search";

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) throw new Error("DIRECT_URL or DATABASE_URL is not set");

const sql = postgres(url, { prepare: false, max: 1, connect_timeout: 15 });

await sql`set statement_timeout = 0`;
// Supabase's shared memory is small: a parallel build sized at 256MB fails with
// "could not resize shared memory segment". Build single-threaded in local memory.
await sql`set max_parallel_maintenance_workers = 0`;
await sql`set maintenance_work_mem = '128MB'`.catch((e) =>
  console.warn("maintenance_work_mem not changed:", e.message),
);

// A failed CONCURRENTLY build leaves an INVALID index that "if not exists" would skip.
const invalid = await sql<{ name: string }[]>`
  select c.relname as name from pg_index i join pg_class c on c.oid = i.indexrelid
  where not i.indisvalid
    and c.relname in ('catalog_embedding_halfvec_idx', 'catalog_search_tsv_idx')`;
for (const { name } of invalid) {
  console.log(`dropping invalid leftover ${name}`);
  await sql.unsafe(`drop index concurrently if exists ${name}`);
}

const steps: Array<[string, string]> = [
  // The first full-precision HNSW (273 MB) pushed the DB past 500 MB. Replace it
  // with a half-precision index: about half the size, same ranking in practice.
  [
    "drop catalog_embedding_hnsw_idx",
    "drop index concurrently if exists catalog_embedding_hnsw_idx",
  ],
  [
    "catalog_embedding_halfvec_idx",
    `create index concurrently if not exists catalog_embedding_halfvec_idx on catalog using hnsw ((${CATALOG_HALFVEC_SQL}) halfvec_cosine_ops)`,
  ],
  // The full-text expression index (catalog_search_tsv_idx) was replaced by the
  // stored column + index in scripts/add-search-tsv.ts. Not recreated here.
];

for (const [name, statement] of steps) {
  const t = Date.now();
  console.log(`building ${name}…`);
  await sql.unsafe(statement);
  console.log(`  done in ${((Date.now() - t) / 1000).toFixed(1)}s`);
}

const check = await sql`
  select c.relname as name, i.indisvalid as valid, pg_size_pretty(pg_relation_size(c.oid)) as size
  from pg_index i join pg_class c on c.oid = i.indexrelid
  where c.relname in ('catalog_embedding_halfvec_idx', 'catalog_search_tsv_idx')`;
console.table(check);
console.table(
  await sql`select pg_size_pretty(pg_database_size(current_database())) as db_size`,
);

await sql.end();
