/**
 * Additive migration: messages.report (jsonb, nullable) for research reports.
 * Idempotent; touches no existing rows.
 *   bun scripts/add-message-report.ts
 */
import { sql } from "drizzle-orm";
import { db } from "../src/db";

await db.execute(
  sql`alter table messages add column if not exists report jsonb`,
);
const [row] = await db.execute(sql`
  select data_type from information_schema.columns
  where table_name = 'messages' and column_name = 'report'`);
console.log("messages.report:", row?.data_type ?? "missing");
process.exit(0);
