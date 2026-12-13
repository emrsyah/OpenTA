/**
 * Enrichment pilot: run the same theses through several cheap models and compare.
 * Read-only on the DB; writes results to a JSON file for review.
 *
 *   bun scripts/enrich-pilot.ts <out.json> [n=20] [model ...]
 */
import { writeFile } from "node:fs/promises";
import postgres from "postgres";
import {
  enrichAbstract,
  type ReasoningEffort,
} from "../src/lib/research/enrich";

const [outFile, nArg, ...modelArgs] = process.argv.slice(2);
if (!outFile)
  throw new Error("usage: enrich-pilot.ts <out.json> [n] [models…]");
const N = Number(nArg ?? 20);
const MODELS = modelArgs.length
  ? modelArgs
  : [
      "deepseek/deepseek-v4.1-flash-1017",
      "~z-ai/glm-flash-latest",
      "openai/gpt-oss-20b",
    ];

const sql = postgres(process.env.DATABASE_URL as string, {
  prepare: false,
  max: 1,
});
// Deterministic sample (md5 order) so every run sees the same theses.
const papers = await sql<{ id: number; title: string; abstract: string }[]>`
  select id, title, abstract from catalog
  where catalog_type::text in ('Karya Ilmiah - Skripsi (S1) - Reference',
    'Karya Ilmiah - TA (D3) - Reference', 'Karya Ilmiah - Thesis (S2) - Reference')
    and length(abstract) >= 200
  order by md5(id::text) limit ${N}`;
await sql.end();

const prices = new Map<string, { in: number; out: number }>();
const list = (await (
  await fetch("https://openrouter.ai/api/v1/models")
).json()) as {
  data: Array<{ id: string; pricing: { prompt: string; completion: string } }>;
};
for (const m of list.data)
  prices.set(m.id, {
    in: Number(m.pricing.prompt),
    out: Number(m.pricing.completion),
  });

const report: Record<string, unknown> = {};
for (const spec of MODELS) {
  // "model@effort", e.g. "openai/gpt-oss-20b@low" for models that refuse "none".
  const [model, effort] = spec.split("@") as [
    string,
    ReasoningEffort | undefined,
  ];
  const price = prices.get(model);
  let billed = 0;
  let billedCount = 0;
  const results = [];
  let tin = 0;
  let tout = 0;
  let failed = 0;
  let figures = 0;
  let dropped = 0;
  let ms = 0;
  for (const p of papers) {
    try {
      const r = await enrichAbstract({
        title: p.title,
        abstract: p.abstract,
        model,
        reasoning: effort,
      });
      if (r.usage.costUsd !== null) {
        billed += r.usage.costUsd;
        billedCount++;
      }
      tin += r.usage.inputTokens;
      tout += r.usage.outputTokens;
      figures += r.output.key_figures.length;
      dropped += r.dropped.length;
      ms += r.ms;
      results.push({
        id: p.id,
        title: p.title,
        ...r.output,
        dropped: r.dropped,
      });
    } catch (e) {
      failed++;
      results.push({
        id: p.id,
        title: p.title,
        error: String(e).slice(0, 200),
      });
    }
  }
  const ok = papers.length - failed;
  // Prefer what OpenRouter actually billed; fall back to list price × tokens.
  const costPer = billedCount
    ? billed / billedCount
    : price && ok
      ? (tin * price.in + tout * price.out) / ok
      : null;
  const summary = {
    ok,
    failed,
    avgIn: Math.round(tin / Math.max(ok, 1)),
    avgOut: Math.round(tout / Math.max(ok, 1)),
    avgMs: Math.round(ms / Math.max(ok, 1)),
    figuresKept: figures,
    figuresDropped: dropped,
    usdPerPaper: costPer,
    usdFor21k: costPer ? Number((costPer * 21000).toFixed(2)) : null,
  };
  console.log(spec, { ...summary, billed: billedCount > 0 });
  report[spec] = { summary, results };
}
await writeFile(outFile, JSON.stringify({ papers, report }, null, 2));
console.log("written", outFile);
