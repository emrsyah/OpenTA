/**
 * Daily AI quotas: per student, per IP, and one budget for the whole app.
 *
 * Every route that calls the model opens a gate first (`openGate`). Single-shot actions
 * (a question, a criteria draft, a synthesis) reserve their unit atomically before any
 * model call, so parallel requests cannot overshoot. Batch actions (screening, matrix
 * cells) are checked before each batch and counted after it with the number of papers or
 * cells the model actually did, so a batch can overshoot by at most its own size.
 *
 * Days are calendar days in Asia/Jakarta; everything resets at 00:00 WIB.
 */
import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  AI_ACTIONS,
  type AiAction,
  type AiContext,
  addUsage,
  ipHashOf,
  nextWibMidnight,
  wibDay,
} from "./usage";

interface QuotaSpec {
  /** Shown in Akun and the sidebar. */
  label: string;
  unit: string;
  perDay: number;
  /** Requests per minute, for actions a student can fire quickly. */
  perMinute?: number;
  /** Reserved before the work (single shot) or counted after it (batches). */
  mode: "reserve" | "count";
  /** Paused once the app has spent SOFT_SHARE of its budget, so running work can finish. */
  pausesEarly?: boolean;
}

/**
 * Sized for ~100 students a day under a $2 daily budget (2026-12-13): at these limits a
 * student costs at most ~$0.045 a day; most use a fraction of it.
 */
export const QUOTAS: Record<AiAction, QuotaSpec> = {
  tanya: {
    label: "Pertanyaan",
    unit: "pertanyaan",
    perDay: 10,
    perMinute: 4,
    mode: "reserve",
  },
  kriteria: {
    label: "Susun kriteria",
    unit: "kali",
    perDay: 3,
    mode: "reserve",
    pausesEarly: true,
  },
  saring: {
    label: "Paper disaring",
    unit: "paper",
    perDay: 100,
    mode: "count",
  },
  matriks: { label: "Sel matriks", unit: "sel", perDay: 200, mode: "count" },
  sintesis: {
    label: "Sintesis",
    unit: "kali",
    perDay: 3,
    mode: "reserve",
    pausesEarly: true,
  },
};

/**
 * One IP may use this many students' worth per day. Generous because a campus network
 * puts many students behind a few addresses; it only stops one person farming accounts.
 */
const IP_FACTOR = 20;

/** USD per day for the whole app; AI_DAILY_BUDGET_USD overrides. */
export function dailyBudget(): number {
  const v = Number(process.env.AI_DAILY_BUDGET_USD);
  return Number.isFinite(v) && v > 0 ? v : 2;
}
const SOFT_SHARE = 0.9;

// ── Spend today (whole app) ──────────────────────────────────────────

let spent: { day: string; at: number; usd: Promise<number> } | null = null;
const SPENT_TTL_MS = 20_000;

/** The app's spend today, cached briefly per instance (one sum over a small table). */
export function spentToday(): Promise<number> {
  const day = wibDay();
  if (spent && spent.day === day && Date.now() - spent.at < SPENT_TTL_MS) {
    return spent.usd;
  }
  const usd = db
    .execute(
      sql`select coalesce(sum(cost_usd), 0)::float8 as usd from ai_usage where day = ${day}::date`,
    )
    .then((rows) => Number((rows[0] as { usd: number } | undefined)?.usd ?? 0));
  spent = { day, at: Date.now(), usd };
  usd.catch(() => {
    spent = null;
  });
  return usd;
}

// ── What the UI shows ────────────────────────────────────────────────

export interface QuotaItem {
  action: AiAction;
  label: string;
  unit: string;
  used: number;
  limit: number;
}

export interface QuotaView {
  items: QuotaItem[];
  /** ISO time of the next 00:00 WIB. */
  resetAt: string;
  /** "paused": the app's daily budget is spent; "early": only pausesEarly actions wait. */
  app: "ok" | "early" | "paused";
}

export async function quotaFor(userId: string): Promise<QuotaView> {
  const [rows, usd] = await Promise.all([
    db.execute(
      sql`select action, units from ai_usage where user_id = ${userId} and day = ${wibDay()}::date`,
    ),
    spentToday(),
  ]);
  const used = new Map(
    (rows as unknown as Array<{ action: string; units: number }>).map((r) => [
      r.action,
      Number(r.units),
    ]),
  );
  const budget = dailyBudget();
  return {
    items: AI_ACTIONS.map((action) => ({
      action,
      label: QUOTAS[action].label,
      unit: QUOTAS[action].unit,
      used: Math.min(used.get(action) ?? 0, QUOTAS[action].perDay),
      limit: QUOTAS[action].perDay,
    })),
    resetAt: nextWibMidnight().toISOString(),
    app: usd >= budget ? "paused" : usd >= budget * SOFT_SHARE ? "early" : "ok",
  };
}

// ── The gate ─────────────────────────────────────────────────────────

export type Gate =
  | { ok: true; ctx: AiContext }
  | { ok: false; response: NextResponse };

export type QuotaRefusal =
  | "harian"
  | "menit"
  | "jaringan"
  | "aplikasi"
  | "aplikasi-awal";

function refuse(
  reason: QuotaRefusal,
  action: AiAction,
  retryAfterSec?: number,
): Gate {
  const q = QUOTAS[action];
  const error = {
    harian: `Kuota ${q.label.toLowerCase()} hari ini sudah habis (${q.perDay} ${q.unit}). Bisa lagi besok pukul 00.00 WIB.`,
    menit: "Terlalu cepat. Tunggu sebentar lalu coba lagi.",
    jaringan:
      "Batas harian dari jaringan ini sudah tercapai. Bisa lagi besok pukul 00.00 WIB.",
    aplikasi:
      "Kuota AI OpenTA hari ini sudah habis untuk semua pengguna. Bisa lagi pukul 00.00 WIB.",
    "aplikasi-awal": `Kuota AI OpenTA hari ini hampir habis, jadi ${q.label.toLowerCase()} ditunda sampai pukul 00.00 WIB.`,
  }[reason];
  const retry =
    retryAfterSec ??
    Math.max(1, Math.ceil((nextWibMidnight().getTime() - Date.now()) / 1000));
  return {
    ok: false,
    response: NextResponse.json(
      { error, quota: { action, reason } },
      { status: 429, headers: { "Retry-After": String(retry) } },
    ),
  };
}

/** Requests in the current minute for this student; null when within the limit. */
async function minuteHit(
  userId: string,
  action: AiAction,
  max: number,
): Promise<number | null> {
  const key = `ai:m:${action}:${userId}`;
  const now = Date.now();
  const rows = await db.execute(sql`
    insert into rate_limit (id, key, count, last_request)
    values (${key}, ${key}, 1, ${now}::bigint)
    on conflict (key) do update set
      count = case when rate_limit.last_request <= ${now}::bigint - 60000 then 1 else rate_limit.count + 1 end,
      last_request = case when rate_limit.last_request <= ${now}::bigint - 60000 then ${now}::bigint else rate_limit.last_request end
    returning count, last_request`);
  const row = rows[0] as { count: number; last_request: string | number };
  if (Number(row.count) <= max) return null;
  return Math.max(
    1,
    Math.ceil((Number(row.last_request) + 60_000 - now) / 1000),
  );
}

/**
 * Check (and for single-shot actions, reserve) before any model call. On success, run the
 * work inside `withAiContext(gate.ctx, …)` so its cost is recorded; batch actions then
 * call `countUnits`.
 */
export async function openGate(
  req: Request,
  userId: string,
  action: AiAction,
): Promise<Gate> {
  const q = QUOTAS[action];
  const ipHash = ipHashOf(req.headers);
  const ctx: AiContext = { userId, action, ipHash };

  const [usd, minute] = await Promise.all([
    spentToday(),
    q.perMinute ? minuteHit(userId, action, q.perMinute) : null,
  ]);
  const budget = dailyBudget();
  if (usd >= budget) return refuse("aplikasi", action);
  if (q.pausesEarly && usd >= budget * SOFT_SHARE) {
    return refuse("aplikasi-awal", action);
  }
  if (minute) return refuse("menit", action, minute);

  const day = wibDay();
  const ipMax = q.perDay * IP_FACTOR;

  if (q.mode === "count") {
    const rows = await db.execute(sql`
      select
        (select units from ai_usage where user_id = ${userId} and action = ${action} and day = ${day}::date) as mine,
        (select units from ai_ip_usage where ip_hash = ${ipHash} and action = ${action} and day = ${day}::date) as ip`);
    const r = rows[0] as { mine: number | null; ip: number | null };
    if (Number(r.mine ?? 0) >= q.perDay) return refuse("harian", action);
    if (ipHash && Number(r.ip ?? 0) >= ipMax) return refuse("jaringan", action);
    return { ok: true, ctx };
  }

  // Reserve one unit, only while under the limit (one statement, so no race).
  const reserved = await db.execute(sql`
    insert into ai_usage (user_id, action, day, units)
    values (${userId}, ${action}, ${day}::date, 1)
    on conflict (user_id, action, day) do update set units = ai_usage.units + 1
      where ai_usage.units < ${q.perDay}
    returning units`);
  if (!reserved.length) return refuse("harian", action);
  if (ipHash) {
    const ip = await db.execute(sql`
      insert into ai_ip_usage (ip_hash, action, day, units)
      values (${ipHash}, ${action}, ${day}::date, 1)
      on conflict (ip_hash, action, day) do update set units = ai_ip_usage.units + 1
        where ai_ip_usage.units < ${ipMax}
      returning units`);
    if (!ip.length) {
      await addUsage(ctx, { units: -1 });
      return refuse("jaringan", action);
    }
  }
  return { ok: true, ctx };
}

/** After a batch: count the papers or cells the model actually worked on. */
export async function countUnits(ctx: AiContext, units: number): Promise<void> {
  if (units <= 0) return;
  await addUsage(ctx, { units });
  if (ctx.ipHash) {
    await db.execute(sql`
      insert into ai_ip_usage (ip_hash, action, day, units)
      values (${ctx.ipHash}, ${ctx.action}, ${wibDay()}::date, ${units})
      on conflict (ip_hash, action, day) do update set units = ai_ip_usage.units + excluded.units`);
  }
}

/** Give a reserved unit back when the work failed before producing anything. */
export async function refundUnit(ctx: AiContext): Promise<void> {
  await addUsage(ctx, { units: -1 }).catch(() => {});
  if (ctx.ipHash) {
    await db
      .execute(sql`
        update ai_ip_usage set units = greatest(units - 1, 0)
        where ip_hash = ${ctx.ipHash} and action = ${ctx.action} and day = ${wibDay()}::date`)
      .catch(() => {});
  }
}
