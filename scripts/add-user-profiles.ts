/**
 * Additive migration: user_profiles (src/db/schema/profiles.ts), one small row per student
 * for Akun and onboarding. Idempotent; creates a new table and touches no existing rows.
 *   bun scripts/add-user-profiles.ts
 */
import { sql } from "drizzle-orm";
import { db } from "../src/db";

const size = async () => {
  const [row] = await db.execute<{ size: string }>(
    sql`select pg_size_pretty(pg_database_size(current_database())) as size`,
  );
  return row?.size ?? "?";
};

console.log("DB size before:", await size());

await db.execute(sql`
  create table if not exists user_profiles (
    user_id text primary key references "user"(id) on delete cascade,
    faculty text,
    program text,
    cohort_year smallint,
    stage text,
    interests text[] not null default '{}',
    onboarded_at timestamptz,
    skipped_at timestamptz,
    updated_at timestamptz not null default now()
  )`);

const [row] = await db.execute<{ columns: number; rows: number }>(sql`
  select (select count(*)::int from information_schema.columns
          where table_name = 'user_profiles') as columns,
         (select count(*)::int from user_profiles) as rows`);
console.log("user_profiles:", row);
console.log("DB size after:", await size());
process.exit(0);
