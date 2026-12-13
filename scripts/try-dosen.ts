/**
 * Try Dosen pembimbing without a browser (read-only).
 *   bun --env-file=.env scripts/try-dosen.ts "analisis sentimen"     # free-text topic
 *   bun --env-file=.env scripts/try-dosen.ts --topik T10664          # canon topic
 *   bun --env-file=.env scripts/try-dosen.ts --browse [--prodi key]  # no topic
 *   bun --env-file=.env scripts/try-dosen.ts --profil "Z. K. Abdurahman Baizal" ["topik"]
 */
import { findLecturers } from "../src/lib/research/lecturers/find";
import { getLecturerProfile } from "../src/lib/research/lecturers/profile";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i === -1 ? null : (args[i + 1] ?? "");
};

const t = performance.now();
if (args.includes("--profil")) {
  const name = flag("--profil") ?? "";
  const q = args[args.indexOf("--profil") + 2] ?? null;
  const p = await getLecturerProfile(name, { q });
  if (!p) {
    console.log("not found");
  } else {
    const { theses, ...rest } = p;
    console.dir(rest, { depth: 4 });
    console.log(
      `${theses.length} theses; first:`,
      theses.slice(0, 3).map((x) => `${x.year} ${x.title.slice(0, 60)}`),
    );
  }
} else {
  const r = await findLecturers({
    q: args.includes("--browse") || args.includes("--topik") ? null : args[0],
    topik: flag("--topik"),
    prodi: flag("--prodi"),
  });
  console.log(
    `mode=${r.mode} topic=${r.topic?.label ?? "-"} program=${r.program?.label ?? "-"}`,
  );
  console.log("strip", JSON.stringify(r.strip));
  console.log("years", r.years.join(","), "nearestOnly", r.nearestOnly);
  for (const l of r.lecturers.slice(0, 10)) {
    console.log(
      `- ${l.displayName} rel=${l.relevant}/${l.thesisCount} sim=${l.similarity} #${l.similarityRank ?? "-"} series=${l.series.join(",")}`,
    );
    for (const why of l.reasons) console.log(`    · ${why}`);
    console.log(
      `    topics: ${l.topics.map((x) => x.label).join("; ")} | methods: ${l.methods.map((m) => `${m.label} ${m.count}`).join(", ")}`,
    );
  }
  console.log(`${r.lecturers.length} sent`);
  console.log(
    "nearby",
    r.nearbyTopics.map((x) => `${x.label} ${x.count}`).join("; "),
  );
  console.log("names", r.nameMatches.map((x) => x.displayName).join("; "));
}
console.log(`${Math.round(performance.now() - t)} ms`);
process.exit(0);
