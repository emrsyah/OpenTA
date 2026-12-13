/**
 * Literatur review backend, end to end: propose criteria → create → screen two batches.
 * Uses the first user in the database and deletes the project afterwards (unless --keep).
 *   bun scripts/try-review.ts "pertanyaan riset" [--keep] [--project N] [--matrix]
 */
import { sql } from "drizzle-orm";
import { db } from "../src/db";
import { proposeCriteria } from "../src/lib/review/criteria";
import { gapMap } from "../src/lib/review/gap";
import {
  addColumn,
  enrichIncluded,
  fillColumn,
  getMatrix,
  toCsv,
} from "../src/lib/review/matrix";
import {
  createProject,
  decide,
  deleteProject,
  getReview,
} from "../src/lib/review/projects";
import { screenNext } from "../src/lib/review/screen";
import { synthesise } from "../src/lib/review/synthesis";

const VALUE_FLAGS = new Set(["--project", "--batches"]);
const question =
  process.argv
    .slice(2)
    .find(
      (a, i, all) => !a.startsWith("--") && !VALUE_FLAGS.has(all[i - 1] ?? ""),
    ) ??
  "Bagaimana performa model transformer untuk analisis sentimen ulasan aplikasi berbahasa Indonesia?";
const keep = process.argv.includes("--keep");

const [u] = await db.execute(sql`select id from "user" limit 1`);
const userId = String(u.id);

// --project N: screen an existing project instead of making one.
const existing = Number(
  process.argv[process.argv.indexOf("--project") + 1] ?? Number.NaN,
);
let t = Date.now();
let id: number;
if (process.argv.includes("--project") && existing) {
  id = existing;
} else {
  const proposal = await proposeCriteria(question);
  console.log(`propose ${Date.now() - t}ms`, JSON.stringify(proposal, null, 1));
  t = Date.now();
  id = await createProject({
    userId,
    title: proposal.title,
    question,
    criteria: proposal.criteria,
    queries: proposal.queries,
    origin: { kind: "kosong" },
  });
  console.log(`create ${Date.now() - t}ms → project ${id}`);
}

const batches = Number(
  process.argv[process.argv.indexOf("--batches") + 1] ?? Number.NaN,
);
for (let i = 0; i < (process.argv.includes("--batches") ? batches : 2); i++) {
  t = Date.now();
  const r = await screenNext(id);
  console.log(`screen ${Date.now() - t}ms`, r);
}

const view = await getReview(id, userId);
for (const item of view?.items.filter((x) => x.suggestion).slice(0, 16) ?? []) {
  console.log(
    `\n#${item.rank} [${item.suggestion}] ${item.paper.title.slice(0, 90)}`,
  );
  for (const c of item.checks) {
    const label = view?.criteria.find((k) => k.id === c.criterionId)?.label;
    console.log(
      `   ${c.met.padEnd(7)} ${label?.slice(0, 50)} | ${c.quote?.slice(0, 80) ?? "-"} | ${c.note ?? ""}`,
    );
  }
}
const counts = view?.items.reduce<Record<string, number>>((acc, x) => {
  const k = x.suggestion ?? "unchecked";
  acc[k] = (acc[k] ?? 0) + 1;
  return acc;
}, {});
console.log("\ncandidates", view?.items.length, counts);

// --matrix: include the suggested papers, then read the preset columns and fill one more.
if (process.argv.includes("--matrix") && view) {
  const picks = view.items
    .filter((x) => x.suggestion === "include")
    .slice(0, 20);
  for (const p of picks) await decide(id, userId, p.paper.id, "include", null);
  t = Date.now();
  let m = await getMatrix(id);
  console.log(
    `\nmatrix ${Date.now() - t}ms: ${m.rows.length} rows × ${m.columns.length} columns`,
  );
  for (;;) {
    t = Date.now();
    const e = await enrichIncluded(id);
    console.log("enrich", e, `${Date.now() - t}ms`);
    if (!e.enriched || !e.remaining) break;
  }
  const col = await addColumn(id, {
    label: "Ukuran data",
    instruction: "Berapa banyak data (ulasan, tweet, sampel) yang dipakai",
    valueKind: "number",
  });
  t = Date.now();
  console.log("fill", await fillColumn(id, userId, col), `${Date.now() - t}ms`);
  t = Date.now();
  console.log(
    "fill again (cache)",
    await fillColumn(id, userId, col),
    `${Date.now() - t}ms`,
  );
  m = await getMatrix(id);
  for (const r of m.rows) {
    console.log(`\n${r.title.slice(0, 80)}`);
    for (const c of m.columns) {
      const cell = r.cells[c.id];
      console.log(
        `   ${c.label.padEnd(12)} [${cell.status}] ${cell.value?.slice(0, 70) ?? "-"} | ${cell.quote?.slice(0, 60) ?? ""} ${cell.note ?? ""}`,
      );
    }
  }
  console.log(`\n${toCsv(m).split("\r\n").slice(0, 3).join("\n")}`);
}

// --synth: themes, differences, outline and the gap map over the included papers.
if (process.argv.includes("--synth")) {
  t = Date.now();
  const s = await synthesise(id, question);
  console.log(`\nsynthesis ${Date.now() - t}ms`);
  console.log(JSON.stringify(s.content, null, 1));
  const { cells, gap } = gapMap(s.content);
  console.log(
    "gap map",
    cells
      .filter((c) => c.count)
      .map((c) => `${c.method} × ${c.data}: ${c.count}`),
    "gap",
    gap,
  );
}

if (!keep) {
  await deleteProject(id, userId);
  console.log("deleted project", id);
}
process.exit(0);
