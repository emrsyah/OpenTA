/**
 * Enrichment backfill through files, so any extractor can fill them: Claude Code Haiku
 * sub-agents (the backfill), or later an API model. Additive: only writes paper_attributes.
 *
 *   bun scripts/enrich-batch.ts export <theses=1000> <perFile=50>
 *       writes .enrich-work/in-<first id>.json for theses with no attributes and no
 *       pending file yet
 *   bun scripts/enrich-batch.ts import [--only 196321,196381] [--done]
 *       for each out-*.json beside an in-*.json: zod schema + quote check per record,
 *       upsert valid ones, log rejects, move both files to .enrich-work/done/
 *       --only: just these suffixes (import an agent's files only once it has finished:
 *       agents sometimes fix a file after first writing it)
 *       --done: re-import from done/ (upsert, so safe to repeat)
 *   bun scripts/enrich-batch.ts status
 *
 * The extractor writes out-<same suffix>.json: an array of EnrichOutput & { id }.
 * Undo: drop table paper_attributes;
 */
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import postgres from "postgres";
import {
  checkFigures,
  ENRICH_PROMPT_VERSION,
  enrichSchema,
} from "../src/lib/research/enrich";

const WORK = ".enrich-work";
const DONE = `${WORK}/done`;
const MIN_ABSTRACT = 200;
const THESIS_TYPES = [
  "Karya Ilmiah - TA (D3) - Reference",
  "Karya Ilmiah - Skripsi (S1) - Reference",
  "Karya Ilmiah - Thesis (S2) - Reference",
  "Karya Ilmiah - Disertasi (S3) - Reference",
  "Disertasi - Reference",
  "skripsi",
];

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) throw new Error("DIRECT_URL or DATABASE_URL is not set");
const sql = postgres(url, {
  prepare: false,
  max: 1,
  connect_timeout: 15,
  onnotice: () => {}, // "already exists, skipping" on every run
});

await sql.unsafe(`
  create table if not exists paper_attributes (
    catalog_id integer primary key references catalog(id) on delete cascade,
    research_type text not null,
    problem text not null,
    methods text[] not null,
    data_source text,
    findings text,
    key_figures jsonb not null,
    keywords text[] not null,
    language text not null,
    dropped jsonb,
    method text not null,
    model text not null,
    prompt_version smallint not null,
    created_at timestamptz not null default now()
  );
  create index if not exists paper_attributes_research_type_idx on paper_attributes (research_type);
`);
await mkdir(DONE, { recursive: true });

type InRow = { id: number; title: string; abstract: string };

/** Unambiguous short forms agents write for enum values. Anything else still fails. */
const RESEARCH_TYPE_ALIASES: Record<string, string> = {
  kuantitatif: "kuantitatif_survei",
  survei: "kuantitatif_survei",
};
function normaliseAliases(rec: unknown) {
  if (!rec || typeof rec !== "object") return rec;
  const r = rec as { research_type?: unknown };
  const alias =
    typeof r.research_type === "string"
      ? RESEARCH_TYPE_ALIASES[r.research_type]
      : undefined;
  return alias ? { ...r, research_type: alias } : rec;
}
const files = async () => readdir(WORK);
const readJson = async <T>(f: string) =>
  JSON.parse(await readFile(`${WORK}/${f}`, "utf8")) as T;

const [cmd = "status", a1, a2] = process.argv.slice(2);

if (cmd === "export") {
  const total = Number(a1 ?? 1000);
  const perFile = Number(a2 ?? 50);
  const pending = new Set<number>();
  for (const f of (await files()).filter((f) => f.startsWith("in-")))
    for (const r of await readJson<InRow[]>(f)) pending.add(r.id);
  const rows = await sql<InRow[]>`
    select c.id, c.title, c.abstract from catalog c
    where c.catalog_type::text = any(${THESIS_TYPES})
      and length(coalesce(c.abstract, '')) >= ${MIN_ABSTRACT}
      and not exists (select 1 from paper_attributes a where a.catalog_id = c.id)
      and not (c.id = any(${[0, ...pending]}::int[]))
    order by c.id limit ${total}`;
  for (let i = 0; i < rows.length; i += perFile) {
    const chunk = rows.slice(i, i + perFile);
    // One record per line: file readers page by line, so a single-line file truncates.
    await writeFile(
      `${WORK}/in-${chunk[0].id}.json`,
      `[\n${chunk.map((r) => JSON.stringify(r)).join(",\n")}\n]\n`,
    );
  }
  console.log(
    `exported ${rows.length} theses in ${Math.ceil(rows.length / perFile)} files`,
  );
} else if (cmd === "import") {
  const args = process.argv.slice(3);
  const flag = (name: string) => {
    const i = args.indexOf(name);
    return i > -1 ? (args[i + 1] ?? "") : null;
  };
  const method = "haiku-agent";
  const model = "claude-haiku-5-5";
  const fromDone = args.includes("--done");
  const only = flag("--only")
    ?.split(",")
    .map((s) => `${s.trim()}.json`);
  const dir = fromDone ? DONE : WORK;
  const read = <T>(f: string) =>
    readFile(`${dir}/${f}`, "utf8").then((t) => JSON.parse(t) as T);
  let ok = 0;
  let rejected = 0;
  let figuresDropped = 0;
  const outs = (await readdir(dir)).filter(
    (f) => f.startsWith("out-") && (!only || only.includes(f.slice(4))),
  );
  for (const f of outs) {
    const suffix = f.slice(4);
    const inputs = await read<InRow[]>(`in-${suffix}`).catch(() => null);
    if (!inputs) {
      console.warn(`skip ${f}: no in-${suffix}`);
      continue;
    }
    const abstracts = new Map(inputs.map((r) => [r.id, r.abstract]));
    let records: unknown[];
    try {
      records = await read<unknown[]>(f);
    } catch (e) {
      console.warn(`skip ${f}: not JSON (${String(e).slice(0, 80)})`);
      continue;
    }
    const rows = [];
    for (const rec of records) {
      const id = (rec as { id?: unknown })?.id;
      const abstract = typeof id === "number" ? abstracts.get(id) : undefined;
      const parsed = enrichSchema.safeParse(normaliseAliases(rec));
      if (!abstract || !parsed.success) {
        rejected++;
        console.warn(
          `  reject ${String(id)}: ${abstract ? parsed.error?.issues[0]?.message : "id not in input"}`,
        );
        continue;
      }
      const out = parsed.data;
      const { kept, dropped } = checkFigures(abstract, out);
      figuresDropped += dropped.length;
      rows.push({
        catalog_id: id as number,
        research_type: out.research_type,
        problem: out.problem,
        methods: [...new Set(out.methods.map((m) => m.trim()).filter(Boolean))],
        data_source: out.data_source,
        findings: out.findings,
        key_figures: sql.json(kept),
        keywords: out.keywords,
        language: out.language,
        dropped: dropped.length ? sql.json(dropped) : null,
        method,
        model,
        prompt_version: ENRICH_PROMPT_VERSION,
      });
    }
    if (rows.length)
      await sql`
        insert into paper_attributes ${sql(rows)}
        on conflict (catalog_id) do update set
          research_type = excluded.research_type, problem = excluded.problem,
          methods = excluded.methods, data_source = excluded.data_source,
          findings = excluded.findings, key_figures = excluded.key_figures,
          keywords = excluded.keywords, language = excluded.language,
          dropped = excluded.dropped, method = excluded.method,
          model = excluded.model, prompt_version = excluded.prompt_version,
          created_at = now()`;
    ok += rows.length;
    // Theses missing from the output stay unenriched and are exported again later.
    if (!fromDone) {
      await rename(`${WORK}/${f}`, `${DONE}/${f}`);
      await rename(`${WORK}/in-${suffix}`, `${DONE}/in-${suffix}`);
    }
  }
  console.log({ imported: ok, rejected, figuresDropped });
}

const [s] = await sql`
  select (select count(*)::int from paper_attributes) as enriched,
         (select count(*)::int from catalog c
           where c.catalog_type::text = any(${THESIS_TYPES})
             and length(coalesce(c.abstract, '')) >= ${MIN_ABSTRACT}) as eligible`;
const pendingFiles = (await files()).filter((f) => f.startsWith("in-")).length;
console.log({ ...s, pendingFiles });
await sql.end();
