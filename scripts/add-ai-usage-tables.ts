/**
 * Additive migration for AI quotas: ai_usage + ai_ip_usage (src/db/schema/ai-usage.ts).
 * Idempotent; creates only new tables and touches no existing rows.
 *   bun --env-file=.env scripts/add-ai-usage-tables.ts
 */
import { sql } from "drizzle-orm";
import { db } from "../src/db";

await db.execute(sql`
  create table if not exists ai_usage (
    user_id text not null references "user"(id) on delete cascade,
    action text not null,
    day date not null,
    units integer not null default 0,
    calls integer not null default 0,
    input_tokens integer not null default 0,
    cached_tokens integer not null default 0,
    output_tokens integer not null default 0,
    cost_usd numeric(12, 6) not null default 0,
    primary key (user_id, action, day)
  )`);
await db.execute(
  sql`create index if not exists ai_usage_day_idx on ai_usage (day)`,
);
await db.execute(sql`
  create table if not exists ai_ip_usage (
    ip_hash text not null,
    action text not null,
    day date not null,
    units integer not null default 0,
    primary key (ip_hash, action, day)
  )`);

const tables = await db.execute(sql`
  select table_name from information_schema.tables
  where table_schema = 'public' and table_name in ('ai_usage', 'ai_ip_usage')
  order by 1`);
const [size] = await db.execute(
  sql`select pg_size_pretty(pg_database_size(current_database())) as size`,
);
console.log(
  "tables:",
  tables.map((t) => t.table_name).join(", "),
  "· db size:",
  size?.size,
);
process.exit(0);
