/**
 * What every model call costs, per student, action and day.
 *
 * A route runs its AI work inside `withAiContext({ userId, action, ipHash })`. The model
 * from getModel() is wrapped in `usageMiddleware`, which reads that context when a call
 * starts and adds the call's tokens and cost (as OpenRouter reports them) to the day's
 * ai_usage row. No call site has to remember to log: a call outside any context (scripts,
 * the enrichment backfill) is simply not attributed.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { createHmac } from "node:crypto";
import type { LanguageModelMiddleware } from "ai";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export const AI_ACTIONS = [
  "tanya",
  "kriteria",
  "saring",
  "matriks",
  "sintesis",
] as const;
export type AiAction = (typeof AI_ACTIONS)[number];

export interface AiContext {
  userId: string;
  action: AiAction;
  /** HMAC of the client IP (ipHash), or null when unknown. */
  ipHash: string | null;
}

const store = new AsyncLocalStorage<AiContext>();

/** Run `fn` with model calls attributed to this student and action. */
export function withAiContext<T>(ctx: AiContext, fn: () => T): T {
  return store.run(ctx, fn);
}

// ── Days (Asia/Jakarta) ──────────────────────────────────────────────

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Today's date in WIB as YYYY-MM-DD, the `day` column. */
export function wibDay(now = Date.now()): string {
  return new Date(now + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

/** The next 00:00 WIB, when daily quotas reset. */
export function nextWibMidnight(now = Date.now()): Date {
  const wib = new Date(now + WIB_OFFSET_MS);
  return new Date(
    Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate() + 1) -
      WIB_OFFSET_MS,
  );
}

// ── Client IP ────────────────────────────────────────────────────────

/** A keyed hash of the caller's IP: enough to count per address without storing it. */
export function ipHashOf(headers: Headers): string | null {
  const ip =
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim();
  if (!ip) return null;
  const secret = process.env.BETTER_AUTH_SECRET ?? "openta";
  return createHmac("sha256", secret).update(ip).digest("hex").slice(0, 32);
}

// ── Recording ────────────────────────────────────────────────────────

interface CallUsage {
  input: number;
  cached: number;
  output: number;
  cost: number;
}

type OpenRouterMeta = {
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    cost?: number;
    promptTokensDetails?: { cachedTokens?: number };
  };
};

type SdkUsage = {
  inputTokens?: { total?: number; cacheRead?: number };
  outputTokens?: { total?: number };
};

/** OpenRouter's own numbers when present (they carry the cost), else the SDK's tokens. */
export function readUsage(meta: unknown, usage: unknown): CallUsage {
  const or = (meta as { openrouter?: OpenRouterMeta } | undefined)?.openrouter
    ?.usage;
  const sdk = usage as SdkUsage | undefined;
  return {
    input: or?.promptTokens ?? sdk?.inputTokens?.total ?? 0,
    cached:
      or?.promptTokensDetails?.cachedTokens ?? sdk?.inputTokens?.cacheRead ?? 0,
    output: or?.completionTokens ?? sdk?.outputTokens?.total ?? 0,
    cost: or?.cost ?? 0,
  };
}

/** Add units (what quotas count) and/or one call's usage to the day's row. */
export async function addUsage(
  ctx: Pick<AiContext, "userId" | "action">,
  add: { units?: number; call?: CallUsage },
): Promise<void> {
  const c = add.call;
  await db.execute(sql`
    insert into ai_usage (user_id, action, day, units, calls, input_tokens, cached_tokens, output_tokens, cost_usd)
    values (${ctx.userId}, ${ctx.action}, ${wibDay()}::date, ${add.units ?? 0}, ${c ? 1 : 0},
      ${c?.input ?? 0}, ${c?.cached ?? 0}, ${c?.output ?? 0}, ${c?.cost ?? 0})
    on conflict (user_id, action, day) do update set
      units = ai_usage.units + excluded.units,
      calls = ai_usage.calls + excluded.calls,
      input_tokens = ai_usage.input_tokens + excluded.input_tokens,
      cached_tokens = ai_usage.cached_tokens + excluded.cached_tokens,
      output_tokens = ai_usage.output_tokens + excluded.output_tokens,
      cost_usd = ai_usage.cost_usd + excluded.cost_usd`);
}

async function recordCall(ctx: AiContext | undefined, call: CallUsage) {
  if (!ctx) return;
  try {
    await addUsage(ctx, { call });
  } catch (error) {
    // Losing one row of accounting must never fail the student's answer.
    console.error("[ai/usage] could not record a call:", error);
  }
}

/**
 * Wraps the model: each generate or stream records its usage once it finishes. Streams
 * are recorded in the stream's flush, so the row is written before the stream closes.
 */
export const usageMiddleware: LanguageModelMiddleware = {
  specificationVersion: "v3",
  async wrapGenerate({ doGenerate }) {
    const ctx = store.getStore();
    const result = await doGenerate();
    await recordCall(ctx, readUsage(result.providerMetadata, result.usage));
    return result;
  },
  async wrapStream({ doStream }) {
    const ctx = store.getStore();
    const { stream, ...rest } = await doStream();
    let meta: unknown;
    let usage: unknown;
    const counted = stream.pipeThrough(
      new TransformStream({
        transform(chunk, controller) {
          if (chunk.type === "finish") {
            meta = chunk.providerMetadata;
            usage = chunk.usage;
          }
          controller.enqueue(chunk);
        },
        async flush() {
          if (meta || usage) await recordCall(ctx, readUsage(meta, usage));
        },
      }),
    );
    return { ...rest, stream: counted };
  },
};
