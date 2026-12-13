/**
 * One place that builds the OpenRouter model (AGENT_MODEL).
 */
import { createOpenRouter } from "@openrouter/ai-sdk-provider";

/** Fast and cheap, follows structured output and Indonesian prose well (checked 2026-12-12). */
export const DEFAULT_MODEL = "deepseek/deepseek-v4.1-flash";

let provider: ReturnType<typeof createOpenRouter> | null = null;

export function getModel() {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set. Add it to your .env file.");
  }
  provider ??= createOpenRouter({ apiKey });
  return provider(process.env.AGENT_MODEL || DEFAULT_MODEL);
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
