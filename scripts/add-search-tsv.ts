/**
 * Adds a stored `search_tsv` column to `catalog` (TODO 3.6), additive only, safe to re-run:
 *  1. ADD COLUMN (nullable, no table rewrite)
 *  2. trigger keeps it current on insert and on title/abstract/subject updates
 *  3. backfill in batches with VACUUM between, so the table never doubles in size
 *  4. GIN index on the column (CONCURRENTLY), then drop the old expression index
 *
 *   bun scripts/add-search-tsv.ts
 *
 * Undo: drop trigger catalog_search_tsv_trg on catalog; drop function catalog_search_tsv_fn();
 *       alter table catalog drop column search_tsv;  (then re-run apply-search-indexes.ts)
 */
import postgres from "postgres";
import { CATALOG_TSV_SQL } from "../src/db/schema/catalog-search";

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) throw new Error("DIRECT_URL or DATABASE_URL is not set");
const sql = postgres(url, { prepare: false, max: 1, connect_timeout: 15 });

const BATCH = 2000;
const size = async () =>
  (
    await sql`select pg_size_pretty(pg_database_size(current_database())) as s`
  )[0].s;

await sql`set statement_timeout = 0`;
console.log("db size before:", await size());

await sql`alter table catalog add column if not exists search_tsv tsvector`;

// NEW.* columns inside the function: same expression as CATALOG_TSV_SQL.
const fnExpr = CATALOG_TSV_SQL.replace(/coalesce\((\w+),/g, "coalesce(new.$1,");
await sql.unsafe(`
  create or replace function catalog_search_tsv_fn() returns trigger language plpgsql as $$
  begin
    new.search_tsv := ${fnExpr};
    return new;
  end $$`);
await sql.unsafe(`
  drop trigger if exists catalog_search_tsv_trg on catalog;
  create trigger catalog_search_tsv_trg
    before insert or update of title, abstract, subject on catalog
    for each row execute function catalog_search_tsv_fn()`);
console.log("column + trigger ready");

let done = 0;
for (;;) {
  const rows = await sql.unsafe(
    `update catalog set search_tsv = ${CATALOG_TSV_SQL}
     where id in (select id from catalog where search_tsv is null order by id limit ${BATCH})
     returning id`,
  );
  if (rows.length === 0) break;
  done += rows.length;
  await sql`vacuum catalog`;
  console.log(`  backfilled ${done}`);
}

await sql`set max_parallel_maintenance_workers = 0`;
await sql`set maintenance_work_mem = '128MB'`;
const invalid = await sql`
  select 1 from pg_index i join pg_class c on c.oid = i.indexrelid
  where c.relname = 'catalog_search_tsv_col_idx' and not i.indisvalid`;
if (invalid.length)
  await sql`drop index concurrently if exists catalog_search_tsv_col_idx`;
await sql`create index concurrently if not exists catalog_search_tsv_col_idx on catalog using gin (search_tsv)`;
await sql`drop index concurrently if exists catalog_search_tsv_idx`;
await sql`vacuum analyze catalog`;

const check = await sql`
  select count(*)::int as rows, count(search_tsv)::int as filled from catalog`;
console.table(check);
console.log("db size after:", await size());
await sql.end();
