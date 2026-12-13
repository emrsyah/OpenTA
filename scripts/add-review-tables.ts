/**
 * Additive migration: the Literatur review tables (src/db/schema/review.ts).
 * Idempotent; creates new tables only and touches no existing rows.
 *   bun scripts/add-review-tables.ts
 */
import { sql } from "drizzle-orm";
import { db } from "../src/db";

await db.execute(sql`
  create table if not exists review_projects (
    id serial primary key,
    user_id text not null references "user"(id) on delete cascade,
    title text not null,
    question text not null,
    origin jsonb not null,
    queries text[] not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`);
await db.execute(
  sql`create index if not exists review_projects_user_idx on review_projects (user_id)`,
);

await db.execute(sql`
  create table if not exists review_criteria (
    id serial primary key,
    project_id integer not null references review_projects(id) on delete cascade,
    position smallint not null,
    label text not null,
    kind text not null,
    required boolean not null,
    filter jsonb
  )`);
await db.execute(
  sql`create index if not exists review_criteria_project_idx on review_criteria (project_id)`,
);

await db.execute(sql`
  create table if not exists review_papers (
    project_id integer not null references review_projects(id) on delete cascade,
    catalog_id integer not null references catalog(id) on delete cascade,
    added_via text not null,
    rank integer not null,
    retrieval_score real,
    decision text not null default 'pending',
    exclude_reason text,
    note text,
    suggestion text,
    decided_at timestamptz,
    primary key (project_id, catalog_id)
  )`);
await db.execute(
  sql`create index if not exists review_papers_decision_idx on review_papers (project_id, decision)`,
);

await db.execute(sql`
  create table if not exists criterion_checks (
    project_id integer not null,
    catalog_id integer not null,
    criterion_id integer not null references review_criteria(id) on delete cascade,
    met text not null,
    quote text,
    note text,
    model text not null,
    prompt_version smallint not null,
    checked_at timestamptz not null default now(),
    primary key (project_id, catalog_id, criterion_id)
  )`);
await db.execute(
  sql`create index if not exists criterion_checks_paper_idx on criterion_checks (project_id, catalog_id)`,
);

await db.execute(sql`
  create table if not exists extraction_columns (
    id serial primary key,
    project_id integer not null references review_projects(id) on delete cascade,
    position smallint not null,
    label text not null,
    instruction text,
    value_kind text not null,
    preset text
  )`);
await db.execute(
  sql`create index if not exists extraction_columns_project_idx on extraction_columns (project_id)`,
);

await db.execute(
  sql`create unique index if not exists extraction_columns_preset_uq on extraction_columns (project_id, preset) where preset is not null`,
);

await db.execute(sql`
  create table if not exists extraction_cells (
    column_id integer not null references extraction_columns(id) on delete cascade,
    catalog_id integer not null,
    value text,
    value_num real,
    quote text,
    note text,
    status text not null,
    edited_by_user boolean not null default false,
    cache_key text,
    updated_at timestamptz not null default now(),
    primary key (column_id, catalog_id)
  )`);
await db.execute(
  sql`create index if not exists extraction_cells_cache_idx on extraction_cells (cache_key)`,
);

await db.execute(sql`
  create table if not exists review_syntheses (
    id serial primary key,
    project_id integer not null references review_projects(id) on delete cascade,
    paper_ids integer[] not null,
    content jsonb not null,
    model text not null,
    created_at timestamptz not null default now()
  )`);
await db.execute(
  sql`create index if not exists review_syntheses_project_idx on review_syntheses (project_id, created_at)`,
);

const rows = await db.execute(sql`
  select table_name from information_schema.tables
  where table_name in ('review_projects', 'review_criteria', 'review_papers', 'criterion_checks',
    'extraction_columns', 'extraction_cells', 'review_syntheses')
  order by table_name`);
console.log(
  "tables:",
  rows.map((r) => r.table_name),
);
process.exit(0);
