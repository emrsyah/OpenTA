/**
 * Integrasi MCP: one key per app a student connects, and daily usage counters.
 * Created by scripts/add-mcp-tables.ts (idempotent). See src/lib/mcp/*.
 *
 * - The plain key is shown once at creation; only its SHA-256 is stored.
 * - Revoking sets `revoked_at` and keeps the row, so usage history stays.
 * - Usage is one row per key × tool × day (counters), not one row per call:
 *   the database is close to its 500 MB limit.
 */
import { sql } from "drizzle-orm";
import {
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { user } from "@/lib/auth/schema";

export const mcpKeys = pgTable(
  "mcp_keys",
  {
    id: serial().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** The app the student named, e.g. "Claude Desktop". */
    appLabel: text("app_label").notNull(),
    /** First characters of the key, safe to show ("ota_k3F9xQ2m"). */
    keyPrefix: text("key_prefix").notNull(),
    /** Hex SHA-256 of the full key. */
    keyHash: text("key_hash").notNull().unique(),
    /** Tool names this key may call (src/lib/mcp/tools.ts). */
    tools: text().array().notNull().default(sql`'{}'::text[]`),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [index("mcp_keys_user_idx").on(t.userId)],
);

export const mcpUsage = pgTable(
  "mcp_usage",
  {
    keyId: integer("key_id")
      .notNull()
      .references(() => mcpKeys.id, { onDelete: "cascade" }),
    tool: text().notNull(),
    /** Calendar day in Asia/Jakarta. */
    day: date().notNull(),
    calls: integer().notNull().default(0),
    errors: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.keyId, t.tool, t.day] })],
);

export type McpKey = typeof mcpKeys.$inferSelect;
