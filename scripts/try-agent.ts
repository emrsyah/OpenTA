/**
 * Smoke test for the chat stream (both paths) without a browser or sign-in. Nothing is stored:
 * no conversationId, incognito. Prints the event sequence and checks citation numbering.
 *   bun scripts/try-agent.ts cepat|mendalam ["question"]
 */
import { streamAgentResponse } from "../src/lib/ai/agent";
import { isDepth } from "../src/lib/research/answer-options";

const depth = isDepth(process.argv[2]) ? process.argv[2] : "cepat";
const question =
  process.argv[3] ??
  "Metode apa yang dipakai untuk deteksi hoaks bahasa Indonesia?";

// --repeat: the same question was already asked and answered earlier in the thread.
const repeat = process.argv.includes("--repeat");
const messages = [
  ...(repeat
    ? [
        { role: "user" as const, content: question },
        {
          role: "assistant" as const,
          content:
            "Di katalog ini belum ada skripsi yang membandingkan keduanya langsung. Sisi pertama memakai ulasan Google Play Store [1]; sisi kedua memakai TF-IDF dengan SMOTE [2].",
        },
      ]
    : []),
  { role: "user" as const, content: question },
];

const t0 = Date.now();
const stream = await streamAgentResponse({
  question,
  messages,
  isIncognito: true,
  scope: { kinds: ["skripsi"] },
  depth,
  format: "otomatis",
});

const counts = new Map<string, number>();
let done: Record<string, unknown> | null = null;
let firstToken = 0;
const reader = stream.getReader();
const decoder = new TextDecoder();
let buffer = "";
while (true) {
  const { value, done: end } = await reader.read();
  if (end) break;
  buffer += decoder.decode(value, { stream: true });
  const lines = buffer.split("\n");
  buffer = lines.pop() ?? "";
  for (const line of lines.filter(Boolean)) {
    const e = JSON.parse(line);
    counts.set(e.type, (counts.get(e.type) ?? 0) + 1);
    if (
      (e.type === "answer_token" || e.type === "report_layout") &&
      !firstToken
    )
      firstToken = Date.now() - t0;
    if (e.type === "research_step")
      console.log(
        `${((Date.now() - t0) / 1000).toFixed(1)}s step ${e.step.id} ${e.step.status} ${e.step.detail ?? ""}`,
      );
    if (e.type === "error") console.log("ERROR", e.content);
    if (e.type === "done") done = e;
  }
}

console.log(`\nevents:`, Object.fromEntries(counts));
console.log(`first token ${firstToken}ms, total ${Date.now() - t0}ms`);
if (done) {
  const sources = done.sources as Array<{
    citation_number: number;
    title: string;
  }>;
  const text = String(done.content);
  const nums = sources.map((s) => s.citation_number);
  const cited = [
    ...new Set([...text.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1]))),
  ];
  console.log(
    `sources ${sources.length}, numbers unique: ${new Set(nums).size === nums.length}, contiguous: ${nums.every((n, i) => n === i + 1)}`,
  );
  console.log(
    `cited ${cited.join(",")}; missing from sources: ${cited.filter((n) => !nums.includes(n)).join(",") || "none"}`,
  );
  const report = done.report as {
    headline?: string;
    layout?: Array<Record<string, unknown>> | null;
  } | null;
  console.log(`report in done: ${report ? "yes" : "no"}`);
  if (report?.layout) {
    console.log(`headline: ${report.headline}`);
    for (const b of report.layout)
      console.log(
        `  block ${b.type}${b.type === "text" ? ` (${String(b.heading ?? "")}) ${String(b.markdown).length} chars` : ""}${"title" in b ? ` "${b.title}"` : ""}`,
      );
  }
  console.log(`\n${text.slice(0, 600)}…`);
}
process.exit(0);
