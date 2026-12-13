/**
 * AI usage per student and per IP, one row per action per day (Asia/Jakarta), as
 * counters: the database is close to its 500 MB limit. Created by
 * scripts/add-ai-usage-tables.ts (idempotent). See src/lib/ai/usage.ts and quota.ts.
 *
 * - `units` is what the daily quota counts (questions, papers screened, cells…).
 * - calls, tokens and cost add up every model call made for that action, as OpenRouter
 *   reports them; the app-wide daily budget sums `cost_usd` for the day.
 */
import {
  date,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  text,
} from "drizzle-orm/pg-core";
import { user } from "@/lib/auth/schema";

export const aiUsage = pgTable(
  "ai_usage",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** An AiAction (src/lib/ai/quota.ts). */
    action: text().notNull(),
    day: date().notNull(),
    units: integer().notNull().default(0),
    calls: integer().notNull().default(0),
    inputTokens: integer("input_tokens").notNull().default(0),
    cachedTokens: integer("cached_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    costUsd: numeric("cost_usd", { precision: 12, scale: 6 })
      .notNull()
      .default("0"),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.action, t.day] }),
    index("ai_usage_day_idx").on(t.day),
  ],
);

/** Units per IP (an HMAC of it, never the address), to stop one person using many accounts. */
export const aiIpUsage = pgTable(
  "ai_ip_usage",
  {
    ipHash: text("ip_hash").notNull(),
    action: text().notNull(),
    day: date().notNull(),
    units: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.ipHash, t.action, t.day] })],
);
