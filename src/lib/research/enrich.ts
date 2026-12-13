/**
 * Paper enrichment: structured attributes + key figures extracted once from an abstract.
 * Every key figure must quote the abstract verbatim and the number must appear in the
 * quote; anything that fails is dropped, never repaired (DESIGN: never fake data).
 */
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { generateText, Output, wrapLanguageModel } from "ai";
import { z } from "zod";
import { usageMiddleware } from "@/lib/ai/usage";

export const ENRICH_PROMPT_VERSION = 1;

export const RESEARCH_TYPES = [
  "eksperimen",
  "pengembangan_sistem",
  "studi_kasus",
  "kuantitatif_survei",
  "kualitatif",
  "tinjauan_pustaka",
  "perancangan_desain",
  "lainnya",
] as const;

/** Labels shown in the UI for `paper_attributes.research_type`. */
export const RESEARCH_TYPE_LABEL: Record<
  (typeof RESEARCH_TYPES)[number],
  string
> = {
  eksperimen: "Eksperimen",
  pengembangan_sistem: "Pengembangan sistem",
  studi_kasus: "Studi kasus",
  kuantitatif_survei: "Survei kuantitatif",
  kualitatif: "Kualitatif",
  tinjauan_pustaka: "Tinjauan pustaka",
  perancangan_desain: "Perancangan desain",
  lainnya: "Lainnya",
};

export const METRICS = [
  "akurasi",
  "presisi",
  "recall",
  "F1",
  "AUC",
  "MAPE",
  "RMSE",
  "MAE",
  "R2",
  "ukuran_data",
  "responden",
  "lainnya",
] as const;

export const enrichSchema = z.object({
  research_type: z.enum(RESEARCH_TYPES),
  problem: z
    .string()
    .describe("One sentence in Indonesian: the problem the work addresses."),
  methods: z
    .array(z.string())
    .max(6)
    .describe(
      "Named methods, algorithms, models, frameworks or instruments, as written (e.g. 'IndoBERT', 'SERVQUAL', 'Naive Bayes', 'Design Thinking'). Empty if none named.",
    ),
  data_source: z
    .string()
    .nullable()
    .describe(
      "Dataset, object or research site in Indonesian (e.g. '12.000 tweet berbahasa Indonesia', 'PT X Bandung'). null if not stated.",
    ),
  findings: z
    .string()
    .nullable()
    .describe(
      "One sentence in Indonesian: the main result. null if the abstract states none.",
    ),
  key_figures: z
    .array(
      z.object({
        metric: z.enum(METRICS),
        label: z
          .string()
          .describe("Short label as the abstract names it, e.g. 'akurasi'."),
        value: z.number(),
        display: z
          .string()
          .describe(
            "The number exactly as written in the abstract, e.g. '92,5%' or '0.89'.",
          ),
        context: z
          .string()
          .nullable()
          .describe(
            "What the number refers to, in Indonesian. null if obvious.",
          ),
        quote: z
          .string()
          .describe(
            "The sentence from the abstract containing the number, copied verbatim.",
          ),
      }),
    )
    .max(5)
    .describe(
      "Only numbers literally written in the abstract: results, dataset size, respondents. Never compute or round.",
    ),
  keywords: z.array(z.string()).max(8),
  language: z.enum(["id", "en"]),
});

export type EnrichOutput = z.infer<typeof enrichSchema>;

export interface EnrichResult {
  output: EnrichOutput;
  dropped: Array<{ display: string; reason: string }>;
  /** costUsd = what OpenRouter billed (usage accounting), null if not reported. */
  usage: { inputTokens: number; outputTokens: number; costUsd: number | null };
  ms: number;
}

const SYSTEM = `You extract structured facts from the abstract of an Indonesian university thesis (Telkom University).
Rules:
- Use only what the abstract says. If something is not stated, use null or an empty list.
- Write problem, data_source, findings and context in plain Indonesian.
- key_figures: only numbers written in the abstract, copied exactly in "display", with the full sentence copied verbatim in "quote". Never compute, convert or round.
- methods: named techniques only, no generic words like "metode kuantitatif" unless that is all the abstract names.`;

function normalise(s: string) {
  return s.replace(/\s+/g, " ").trim().toLowerCase();
}

/** Drops key figures whose quote is not in the abstract or whose number is not in the quote. */
export function checkFigures(abstract: string, out: EnrichOutput) {
  const text = normalise(abstract);
  const kept: EnrichOutput["key_figures"] = [];
  const dropped: EnrichResult["dropped"] = [];
  for (const f of out.key_figures) {
    const quote = normalise(f.quote);
    if (!quote || !text.includes(quote)) {
      dropped.push({ display: f.display, reason: "quote not in abstract" });
    } else if (!quote.includes(normalise(f.display))) {
      dropped.push({ display: f.display, reason: "number not in quote" });
    } else {
      kept.push(f);
    }
  }
  return { kept, dropped };
}

export type ReasoningEffort = "none" | "minimal" | "low";

export async function enrichAbstract(input: {
  title: string;
  abstract: string;
  model: string;
  /**
   * Extraction needs no thinking. Hidden reasoning was ~80% of output tokens in the
   * pilot (1,400–1,800 vs ~250 for the JSON). Some models refuse "none"; use "minimal"/"low".
   */
  reasoning?: ReasoningEffort;
}): Promise<EnrichResult> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set");
  const openrouter = createOpenRouter({ apiKey });
  const t = Date.now();
  const result = await generateText({
    // Wrapped so a student's matrix enrichment counts toward their usage (ai/usage.ts).
    model: wrapLanguageModel({
      model: openrouter(input.model, { usage: { include: true } }),
      middleware: usageMiddleware,
    }),
    system: SYSTEM,
    prompt: `Title: ${input.title}\n\nAbstract:\n${input.abstract}`,
    output: Output.object({ schema: enrichSchema }),
    temperature: 0,
    providerOptions: {
      openrouter: {
        reasoning: { effort: input.reasoning ?? "none", exclude: true },
      },
    },
  });
  const billed = (
    result.providerMetadata?.openrouter as
      | { usage?: { cost?: number } }
      | undefined
  )?.usage?.cost;
  const out = result.output;
  const { kept, dropped } = checkFigures(input.abstract, out);
  return {
    output: {
      ...out,
      key_figures: kept,
      methods: [...new Set(out.methods.map((m) => m.trim()).filter(Boolean))],
    },
    dropped,
    usage: {
      inputTokens: result.usage.inputTokens ?? 0,
      outputTokens: result.usage.outputTokens ?? 0,
      costUsd: typeof billed === "number" ? billed : null,
    },
    ms: Date.now() - t,
  };
}
