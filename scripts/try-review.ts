/**
 * Literatur review backend, end to end: propose criteria → create → screen two batches.
 * Uses the first user in the database and deletes the project afterwards (unless --keep).
 *   bun scripts/try-review.ts "pertanyaan riset" [--keep]
 */
import { sql } from "drizzle-orm";
import { db } from "../src/db";
import { proposeCriteria } from "../src/lib/review/criteria";
import {
  createProject,
  deleteProject,
  getReview,
} from "../src/lib/review/projects";
import { screenNext } from "../src/lib/review/screen";

const question =
  process.argv.slice(2).find((a) => !a.startsWith("--")) ??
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

for (let i = 0; i < 2; i++) {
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

if (!keep) {
  await deleteProject(id, userId);
  console.log("deleted project", id);
}
process.exit(0);
