/**
 * Additive migration for Integrasi MCP: mcp_keys + mcp_usage (src/db/schema/mcp.ts).
 * Idempotent; creates only new tables and touches no existing rows.
 * Rate limiting reuses better-auth's existing `rate_limit` table (keys "mcp:…").
 *   bun --env-file=.env scripts/add-mcp-tables.ts
 */
import { sql } from "drizzle-orm";
import { db } from "../src/db";

await db.execute(sql`
  create table if not exists mcp_keys (
    id serial primary key,
    user_id text not null references "user"(id) on delete cascade,
    app_label text not null,
    key_prefix text not null,
    key_hash text not null unique,
    tools text[] not null default '{}'::text[],
    created_at timestamptz not null default now(),
    last_used_at timestamptz,
    revoked_at timestamptz
  )`);
await db.execute(
  sql`create index if not exists mcp_keys_user_idx on mcp_keys (user_id)`,
);
await db.execute(sql`
  create table if not exists mcp_usage (
    key_id integer not null references mcp_keys(id) on delete cascade,
    tool text not null,
    day date not null,
    calls integer not null default 0,
    errors integer not null default 0,
    primary key (key_id, tool, day)
  )`);

const tables = await db.execute(sql`
  select table_name from information_schema.tables
  where table_schema = 'public' and table_name in ('mcp_keys', 'mcp_usage')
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
