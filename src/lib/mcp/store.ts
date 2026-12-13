/**
 * MCP keys and usage in Postgres. Server-only.
 *
 * Every settings query is scoped by `user_id`, so one student can never read or change
 * another's keys. Verification is one statement (lookup + last-used + rate limits),
 * because each round trip to the database region is expensive.
 */
import { and, asc, eq, gte, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { mcpKeys, mcpUsage } from "@/db/schema/mcp";
import { generateKey, hashKey, sameHash } from "./keys";
import { cleanToolList, DEFAULT_TOOLS, type ToolName } from "./tools";

/** Active keys one student can hold. */
export const MAX_ACTIVE_KEYS = 10;

/**
 * Requests per window. Counted on every MCP request (initialize, list, call), shared
 * across a student's keys for the daily cap, so extra keys do not multiply the limit.
 * Each search costs an embedding call, which has a small monthly budget.
 */
export const RATE_LIMITS = {
  key: { windowMs: 60_000, max: 60 },
  user: { windowMs: 60_000, max: 120 },
  day: { windowMs: 86_400_000, max: 2_000 },
} as const;

export interface KeyRow {
  id: number;
  appLabel: string;
  keyPrefix: string;
  tools: ToolName[];
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

const keyColumns = {
  id: mcpKeys.id,
  appLabel: mcpKeys.appLabel,
  keyPrefix: mcpKeys.keyPrefix,
  tools: mcpKeys.tools,
  createdAt: mcpKeys.createdAt,
  lastUsedAt: mcpKeys.lastUsedAt,
  revokedAt: mcpKeys.revokedAt,
};

function toRow(r: {
  id: number;
  appLabel: string;
  keyPrefix: string;
  tools: string[];
  createdAt: Date;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
}): KeyRow {
  return {
    id: r.id,
    appLabel: r.appLabel,
    keyPrefix: r.keyPrefix,
    tools: cleanToolList(r.tools) ?? [],
    createdAt: r.createdAt.toISOString(),
    lastUsedAt: r.lastUsedAt?.toISOString() ?? null,
    revokedAt: r.revokedAt?.toISOString() ?? null,
  };
}

/** Active keys first (newest first), then revoked ones. */
export async function listKeys(userId: string): Promise<KeyRow[]> {
  const rows = await db
    .select(keyColumns)
    .from(mcpKeys)
    .where(eq(mcpKeys.userId, userId))
    .orderBy(
      sql`${mcpKeys.revokedAt} is not null`,
      sql`${mcpKeys.createdAt} desc`,
    );
  return rows.map(toRow);
}

export type CreateResult =
  | { ok: true; key: KeyRow; plain: string }
  | { ok: false; reason: "limit" };

export async function createKey(
  userId: string,
  appLabel: string,
): Promise<CreateResult> {
  const k = generateKey();
  // A per-student transaction lock keeps two parallel creates from both passing the limit.
  const row = await db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`mcp:create:${userId}`}))`,
    );
    const [{ n }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(mcpKeys)
      .where(and(eq(mcpKeys.userId, userId), isNull(mcpKeys.revokedAt)));
    if (n >= MAX_ACTIVE_KEYS) return null;
    const [inserted] = await tx
      .insert(mcpKeys)
      .values({
        userId,
        appLabel,
        keyPrefix: k.prefix,
        keyHash: k.hash,
        tools: DEFAULT_TOOLS,
      })
      .returning(keyColumns);
    return inserted;
  });
  if (!row) return { ok: false, reason: "limit" };
  return { ok: true, key: toRow(row), plain: k.plain };
}

/** Rename or change tools. Revoked keys cannot be changed. Null = not found. */
export async function updateKey(
  userId: string,
  id: number,
  patch: { appLabel?: string; tools?: ToolName[] },
): Promise<KeyRow | null> {
  const [row] = await db
    .update(mcpKeys)
    .set(patch)
    .where(
      and(
        eq(mcpKeys.id, id),
        eq(mcpKeys.userId, userId),
        isNull(mcpKeys.revokedAt),
      ),
    )
    .returning(keyColumns);
  return row ? toRow(row) : null;
}

export async function revokeKey(
  userId: string,
  id: number,
): Promise<KeyRow | null> {
  const [row] = await db
    .update(mcpKeys)
    .set({ revokedAt: sql`now()` })
    .where(
      and(
        eq(mcpKeys.id, id),
        eq(mcpKeys.userId, userId),
        isNull(mcpKeys.revokedAt),
      ),
    )
    .returning(keyColumns);
  return row ? toRow(row) : null;
}

/** Only revoked keys can be deleted; their usage rows go with them (cascade). */
export async function deleteKey(userId: string, id: number): Promise<boolean> {
  const rows = await db
    .delete(mcpKeys)
    .where(
      and(
        eq(mcpKeys.id, id),
        eq(mcpKeys.userId, userId),
        sql`${mcpKeys.revokedAt} is not null`,
      ),
    )
    .returning({ id: mcpKeys.id });
  if (rows.length) {
    await db.execute(sql`delete from rate_limit where key = ${`mcp:k:${id}`}`);
  }
  return rows.length > 0;
}

// ── Verification ─────────────────────────────────────────────────────

export interface AuthedKey {
  id: number;
  userId: string;
  tools: ToolName[];
}

export type AuthResult =
  | { ok: true; key: AuthedKey }
  | { ok: false; status: 401 }
  | { ok: false; status: 429; retryAfterSec: number };

/**
 * Look up a well-formed key, touch last_used_at (at most once a minute) and count the
 * request against the per-key, per-student and daily limits, in one statement.
 * `rate_limit` is better-auth's table; MCP rows use their own "mcp:" keys, and
 * `last_request` holds the start of the current window.
 */
export async function authenticate(plain: string): Promise<AuthResult> {
  const hash = hashKey(plain);
  const now = Date.now();
  const { key: K, user: U, day: D } = RATE_LIMITS;
  const rows = await db.execute(sql`
    with k as (
      select id, user_id, key_hash, tools from mcp_keys
      where key_hash = ${hash} and revoked_at is null
    ),
    touch as (
      update mcp_keys set last_used_at = now()
      where id in (select id from k)
        and (last_used_at is null or last_used_at < now() - interval '1 minute')
      returning id
    ),
    want as (
      select 'mcp:k:' || id as key from k
      union all select 'mcp:u:' || user_id from k
      union all select 'mcp:d:' || user_id from k
    ),
    rl as (
      insert into rate_limit (id, key, count, last_request)
      select key, key, 1, ${now}::bigint from want
      on conflict (key) do update set
        count = case when rate_limit.last_request <= ${now}::bigint - (case split_part(excluded.key, ':', 2)
            when 'd' then ${D.windowMs}::bigint when 'u' then ${U.windowMs}::bigint else ${K.windowMs}::bigint end)
          then 1 else rate_limit.count + 1 end,
        last_request = case when rate_limit.last_request <= ${now}::bigint - (case split_part(excluded.key, ':', 2)
            when 'd' then ${D.windowMs}::bigint when 'u' then ${U.windowMs}::bigint else ${K.windowMs}::bigint end)
          then ${now}::bigint else rate_limit.last_request end
      returning key, count, last_request
    )
    select k.id, k.user_id, k.key_hash, k.tools,
      (select json_agg(json_build_object('key', key, 'count', count, 'start', last_request)) from rl) as limits
    from k`);
  const row = rows[0] as
    | {
        id: number;
        user_id: string;
        key_hash: string;
        tools: string[];
        limits: Array<{ key: string; count: number; start: string | number }>;
      }
    | undefined;
  // The lookup is by SHA-256 of the key, so its timing reveals nothing about stored keys.
  // The constant-time compare is defence in depth should the lookup ever change
  // (a prefix lookup, a case-insensitive collation…).
  if (!row || !sameHash(row.key_hash, hash)) return { ok: false, status: 401 };

  const max: Record<string, { max: number; windowMs: number }> = {
    k: K,
    u: U,
    d: D,
  };
  let retryAfterSec = 0;
  for (const l of row.limits ?? []) {
    const spec = max[l.key.split(":")[1]];
    if (spec && l.count > spec.max) {
      const left = Number(l.start) + spec.windowMs - now;
      retryAfterSec = Math.max(retryAfterSec, Math.ceil(left / 1000), 1);
    }
  }
  if (retryAfterSec) return { ok: false, status: 429, retryAfterSec };
  return {
    ok: true,
    key: {
      id: row.id,
      userId: row.user_id,
      tools: cleanToolList(row.tools) ?? [],
    },
  };
}

// ── Usage ────────────────────────────────────────────────────────────

const TODAY = sql`(now() at time zone 'Asia/Jakarta')::date`;

/** One counter row per key × tool × day. */
export async function recordUsage(keyId: number, tool: string, ok: boolean) {
  await db
    .insert(mcpUsage)
    .values({
      keyId,
      tool,
      day: TODAY,
      calls: 1,
      errors: ok ? 0 : 1,
    })
    .onConflictDoUpdate({
      target: [mcpUsage.keyId, mcpUsage.tool, mcpUsage.day],
      set: {
        calls: sql`${mcpUsage.calls} + 1`,
        errors: sql`${mcpUsage.errors} + ${ok ? 0 : 1}`,
      },
    });
}

export interface UsageRow {
  keyId: number;
  tool: string;
  /** YYYY-MM-DD in Asia/Jakarta. */
  day: string;
  calls: number;
  errors: number;
}

/** Today as YYYY-MM-DD in Asia/Jakarta, the same calendar `TODAY` buckets by. */
export const jakartaToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
    new Date(),
  );

/** Usage of the student's keys over the last `days` days (today included). */
export async function usageFor(
  userId: string,
  days = 30,
): Promise<{ today: string; rows: UsageRow[] }> {
  const today = jakartaToday();
  const rows = await db
    .select({
      keyId: mcpUsage.keyId,
      tool: mcpUsage.tool,
      day: mcpUsage.day,
      calls: mcpUsage.calls,
      errors: mcpUsage.errors,
    })
    .from(mcpUsage)
    .innerJoin(mcpKeys, eq(mcpKeys.id, mcpUsage.keyId))
    .where(
      and(
        eq(mcpKeys.userId, userId),
        gte(mcpUsage.day, sql`${today}::date - ${days - 1}::int`),
      ),
    )
    .orderBy(asc(mcpUsage.day));
  return { today, rows };
}
