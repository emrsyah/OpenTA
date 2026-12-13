/**
 * Additive migration: one "saved, no collection" row per (user, paper).
 * `saved_papers_user_catalog_collection_idx` treats NULL collection ids as distinct, so a
 * double-click could save the same paper twice without a collection. This partial unique
 * index closes that gap and lets saves use `on conflict do nothing`.
 * Idempotent; refuses to run while duplicates exist (it never deletes rows).
 *   bun scripts/add-saved-papers-null-unique.ts
 * Undo: drop index saved_papers_user_catalog_null_idx;
 */
import { sql } from "drizzle-orm";
import { db } from "../src/db";

const [dup] = await db.execute(sql`
  select count(*)::int as n from (
    select 1 from saved_papers where collection_id is null
    group by user_id, catalog_id having count(*) > 1
  ) d`);
if (Number(dup?.n) > 0) {
  console.error(`${dup?.n} duplicate uncategorised rows; resolve them first.`);
  process.exit(1);
}

await db.execute(sql`
  create unique index if not exists saved_papers_user_catalog_null_idx
  on saved_papers (user_id, catalog_id) where collection_id is null`);

const [row] = await db.execute(sql`
  select pg_size_pretty(pg_relation_size('saved_papers_user_catalog_null_idx')) as idx,
         pg_size_pretty(pg_database_size(current_database())) as db`);
console.log(
  "saved_papers_user_catalog_null_idx:",
  row?.idx,
  "· database:",
  row?.db,
);
process.exit(0);
