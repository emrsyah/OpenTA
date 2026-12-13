/**
 * One place that builds the OpenRouter model. The model is chosen here, in code, not
 * in an environment variable: a stale AGENT_MODEL on Vercel once pointed production at a
 * deprecated model. Changing models means changing DEFAULT_MODEL, its routing and its
 * prices together, and re-checking the prompts.
 */
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { wrapLanguageModel } from "ai";
import { usageMiddleware } from "./usage";

/** Fast and cheap, follows structured output and Indonesian prose well (checked 2026-12-12). */
export const DEFAULT_MODEL = "deepseek/deepseek-v4.1-flash";

/**
 * Routing for DEFAULT_MODEL, which ~35 providers serve at $0.02–0.58 in and $0.20–2.40
 * out per million tokens. DeepInfra first: the cheapest output, and one provider means
 * DeepSeek's automatic prompt cache hits (cached input costs a tenth; measured 2026-12-13,
 * a repeated 3k-token prompt went from $0.00045 to $0.000048). Fallbacks stay allowed,
 * but only under the price ceiling (USD per million tokens).
 */
const ROUTING = {
  order: ["deepinfra"],
  allow_fallbacks: true,
  max_price: { prompt: 0.15, completion: 0.6 },
};

let openrouter: ReturnType<typeof createOpenRouter> | null = null;

/** The chat model, wrapped so every call's tokens and cost are recorded (usage.ts). */
export function getModel() {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set. Add it to your .env file.");
  }
  openrouter ??= createOpenRouter({ apiKey });
  const base = openrouter(DEFAULT_MODEL, {
    // Cost and cached tokens come back in providerMetadata.openrouter.usage.
    usage: { include: true },
    provider: ROUTING,
  });
  return wrapLanguageModel({ model: base, middleware: usageMiddleware });
}

/**
 * For small structured calls (plan, screening, gaps): no hidden reasoning, so they stay
 * fast and cheap. Same setting the enrichment backfill uses.
 */
export const STRUCTURED_CALL = {
  temperature: 0,
  providerOptions: {
    openrouter: { reasoning: { effort: "none", exclude: true } },
  },
} as const;
