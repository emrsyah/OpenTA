import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not defined");
}

/**
 * The app talks to Supabase through the transaction pooler (port 6543), not the session
 * pooler (5432) that DATABASE_URL names for migrations and scripts. In session mode every
 * open client holds one of the project's 15 server connections for as long as it stays
 * open, and serverless instances that Vercel pauses keep theirs open, so a handful of warm
 * instances used them all up ("max clients reached in session mode"). In transaction mode a
 * server connection is lent for one transaction only. That mode has no prepared statements,
 * hence `prepare: false`.
 */
function runtimeUrl(raw: string): string {
  const url = new URL(raw);
  if (url.hostname.endsWith(".pooler.supabase.com") && url.port === "5432") {
    url.port = "6543";
  }
  return url.toString();
}

const client = postgres(runtimeUrl(process.env.DATABASE_URL), {
  prepare: false,
  // Per instance. Pages run a few queries side by side; more only queues at the pooler.
  max: 5,
  idle_timeout: 10,
  connect_timeout: 10,
});

export const db = drizzle(client, { schema });
