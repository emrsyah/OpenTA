/**
 * Smoke test for the report pipeline against the real catalog and model.
 * Read-only on the DB; makes 3–4 OpenRouter calls (a few cents at most).
 *   bun scripts/try-report.ts "metode deteksi hoaks bahasa indonesia" [mendalam|cepat] [format]
 */
import { isDepth, isFormat } from "../src/lib/research/answer-options";
import { runReportPipeline } from "../src/lib/research/report/pipeline";
import { reportSchema } from "../src/lib/research/report/schema";

const question =
  process.argv[2] ??
  "Metode apa yang paling sering dipakai untuk deteksi hoaks berbahasa Indonesia, dan seberapa bagus hasilnya?";
const depth = isDepth(process.argv[3]) ? process.argv[3] : "mendalam";
const format = isFormat(process.argv[4]) ? process.argv[4] : "otomatis";

const t0 = Date.now();
const lap = () => `${((Date.now() - t0) / 1000).toFixed(1)}s`;
let firstToken: string | null = null;

const result = await runReportPipeline({
  question,
  history: [],
  scope: { kinds: ["skripsi", "tesis"] },
  depth,
  format,
  emit: (e) => {
    if (e.type === "research_step") {
      console.log(
        `[${lap()}] step ${e.step.id} ${e.step.status}${e.step.detail ? `: ${e.step.detail}` : ""}`,
      );
    } else if (e.type === "report") {
      console.log(`[${lap()}] report blocks ready`);
    } else if (e.type === "answer_token") {
      firstToken ??= lap();
      process.stdout.write(e.content);
    } else if (e.type === "report_extra") {
      console.log(`\n[${lap()}] gaps ready`);
    }
  },
});

console.log(`\n\n[${lap()}] done, first token at ${firstToken}`);
if (result.kind === "chat") {
  console.log("planner chose chat mode");
  process.exit(0);
}
const r = result.report;
const valid = reportSchema.safeParse(r);
console.log(
  "schema valid:",
  valid.success,
  valid.success ? "" : valid.error.message,
);
console.log("run:", r.run);
console.log("figures:", r.figures);
console.log("methods:", r.methods?.items);
console.log("trend:", r.trend);
console.log(
  "metric:",
  r.metric && {
    ...r.metric,
    rows: r.metric.rows.map(
      (x) =>
        `${x.method}: ${x.values.length} pts, median ${x.median.toFixed(3)}`,
    ),
  },
);
console.log(
  "table:",
  r.table?.rows.map(
    (x) =>
      `[${x.n}] ${x.methods.join("/")} | ${x.data?.slice(0, 40)} | ${x.metric?.display ?? "-"}`,
  ),
);
console.log("supervisors:", r.supervisors);
console.log("types:", r.researchTypes);
console.log("gaps:", r.gaps);
console.log("follow-ups:", r.followUps);

const cited = new Set(
  [...result.answer.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])),
);
const bad = [...cited].filter((n) => n < 1 || n > r.papers.length);
console.log(
  `citations: ${cited.size} distinct, out of range: ${bad.length ? bad.join(",") : "none"}`,
);
process.exit(0);
