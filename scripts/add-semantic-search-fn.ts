/**
 * Creates catalog_semantic_search(): the vector arm of src/lib/research/search.ts.
 * As a function it carries its own HNSW settings (ef_search, iterative scan), so a
 * search is one statement instead of BEGIN + 2× SET LOCAL + query + COMMIT.
 * The DB is in ap-southeast-2: every round trip saved counts.
 *
 * Filter semantics must match filterConditions() in search.ts.
 *
 *   bun scripts/add-semantic-search-fn.ts
 * Undo: drop function catalog_semantic_search;
 */
import postgres from "postgres";

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) throw new Error("DIRECT_URL or DATABASE_URL is not set");
const sql = postgres(url, { prepare: false, max: 1, connect_timeout: 15 });

// Load pgvector's library so its hnsw.* settings are registered. Without this the
// SET clauses below are unknown placeholders, which only a superuser may set.
await sql`select '[1]'::vector`;

await sql.unsafe(`
create or replace function catalog_semantic_search(
  q halfvec(1024),
  n int,
  p_types text[] default null,
  p_year_from int default null,
  p_year_to int default null,
  p_publishers text[] default null,
  p_supervisor_like text default null,
  p_ids int[] default null,
  p_must text[] default null,
  p_has_link boolean default false
)
returns table (id int, r bigint)
language plpgsql stable
set hnsw.ef_search = 100
set hnsw.iterative_scan = 'relaxed_order'
as $fn$
declare
  w text := 'c.embedding is not null';
  subset int;
begin
  -- Only the filters actually given go into the query, and EXECUTE plans it with
  -- the real values. A static "(p is null or …)" body got a generic plan that
  -- skipped the HNSW index (33 s instead of <1 s).
  if p_types is not null then w := w || ' and c.catalog_type::text = any ($3)'; end if;
  if p_year_from is not null then w := w || ' and c.publication_year >= $4'; end if;
  if p_year_to is not null then w := w || ' and c.publication_year <= $5'; end if;
  if p_publishers is not null then w := w || ' and c.publisher = any ($6)'; end if;
  if p_supervisor_like is not null then w := w || ' and c.editor ilike $7'; end if;
  if p_ids is not null then w := w || ' and c.id = any ($8)'; end if;
  if p_has_link then w := w || ' and c.access_link is not null'; end if;
  if p_must is not null then
    w := w || ' and not exists (select 1 from unnest($9) m'
             || ' where not c.search_tsv @@ plainto_tsquery(''indonesian'', m))';
  end if;

  -- Selective filters: an exact scan over the small subset beats walking the HNSW
  -- graph (tesis ≥ 2024 took 6 s through the index). Ordering by the full-precision
  -- vector does not match the halfvec index, so the planner scans the subset instead.
  if w <> 'c.embedding is not null' then
    execute 'select count(*) from (select 1 from catalog c where ' || w || ' limit 5000) s'
      into subset
      using q, n, p_types, p_year_from, p_year_to, p_publishers,
            p_supervisor_like, p_ids, p_must;
  end if;

  if subset is not null and subset < 5000 then
    return query execute
      'select v.id, row_number() over (order by v.d) as r from ('
      || ' select c.id, c.embedding <=> $1::vector as d from catalog c'
      || ' where ' || w
      || ' order by 2 limit $2) v'
    using q, n, p_types, p_year_from, p_year_to, p_publishers,
          p_supervisor_like, p_ids, p_must;
  else
    return query execute
      'select v.id, row_number() over (order by v.d) as r from ('
      || ' select c.id, c.embedding::halfvec(1024) <=> $1 as d from catalog c'
      || ' where ' || w
      || ' order by c.embedding::halfvec(1024) <=> $1 limit $2) v'
    using q, n, p_types, p_year_from, p_year_to, p_publishers,
          p_supervisor_like, p_ids, p_must;
  end if;
end
$fn$`);

console.log("catalog_semantic_search ready");
await sql.end();
