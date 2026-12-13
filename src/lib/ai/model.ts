/**
 * One place that builds the OpenRouter model (AGENT_MODEL).
 */
import { createOpenRouter } from "@openrouter/ai-sdk-provider";

/** Fast and cheap, follows structured output and Indonesian prose well (checked 2026-12-12). */
export const DEFAULT_MODEL = "deepseek/deepseek-v4.1-flash";

/**
 * USD per million tokens. DEFAULT_MODEL is served by ~35 providers at $0.02–0.58 in and
 * $0.20–2.40 out; this keeps the cheaper dozen. A ceiling instead of a fixed provider
 * order keeps OpenRouter's sticky routing, which is what makes DeepSeek's automatic
 * prompt cache hit (cached input costs a tenth). Only for DEFAULT_MODEL: another
 * AGENT_MODEL has other prices.
 */
const MAX_PRICE = { prompt: 0.15, completion: 0.6 };

let provider: ReturnType<typeof createOpenRouter> | null = null;

export function getModel() {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set. Add it to your .env file.");
  }
  provider ??= createOpenRouter({ apiKey });
  const id = process.env.AGENT_MODEL || DEFAULT_MODEL;
  return provider(id, {
    // Cost and cached tokens come back in providerMetadata.openrouter.usage.
    usage: { include: true },
    ...(id === DEFAULT_MODEL
      ? {
          provider: {
            order: ["deepinfra"],
            allow_fallbacks: true,
            max_price: MAX_PRICE,
          },
        }
      : {}),
  });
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
