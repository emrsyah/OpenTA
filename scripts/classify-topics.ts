/**
 * Step C: topic canon + topic tags for theses, no LLM.
 *  1. canon_topics from the pinned OpenAlex snapshot (data/openalex/topics-*.json)
 *  2. Voyage embedding per topic (name + description + keywords), only where missing
 *  3. paper_topics: 3 nearest topics per thesis by cosine similarity, only for
 *     theses not tagged yet
 * Idempotent and additive.
 *
 *   bun scripts/classify-topics.ts [--sample 300]   (sample: tag only N theses, to inspect)
 * Undo: drop table paper_topics; drop table canon_topics;
 */
import { readdir, readFile } from "node:fs/promises";
import postgres from "postgres";
import { embedDocuments } from "../src/lib/voyage";

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) throw new Error("DIRECT_URL or DATABASE_URL is not set");
const sql = postgres(url, { prepare: false, max: 1, connect_timeout: 15 });

const sampleArg = process.argv.indexOf("--sample");
const SAMPLE =
  sampleArg > -1 ? Number(process.argv[sampleArg + 1] ?? 300) : null;
const TOP_K = 3;
const EMBED_BATCH = 128;
const TAG_BATCH = 1000;
/** Shorter "abstracts" are catalog junk, not text (audit, 6 Dec 2026). */
const MIN_ABSTRACT = 200;

const THESIS_TYPES = [
  "Karya Ilmiah - TA (D3) - Reference",
  "Karya Ilmiah - Skripsi (S1) - Reference",
  "Karya Ilmiah - Thesis (S2) - Reference",
  "Karya Ilmiah - Disertasi (S3) - Reference",
  "Disertasi - Reference",
  "skripsi",
];

interface Snapshot {
  snapshotDate: string;
  domains: Array<{ id: string; name: string }>;
  fields: Array<{ id: string; name: string; domainId: string }>;
  subfields: Array<{ id: string; name: string; fieldId: string }>;
  topics: Array<{
    id: string;
    name: string;
    subfieldId: string;
    description: string | null;
    keywords: string[];
  }>;
}

await sql`set statement_timeout = 0`;
await sql`select '[1]'::vector`;

await sql.unsafe(`
  create table if not exists canon_topics (
    id text primary key,
    name_en text not null,
    name_id text,
    subfield_id text not null,
    subfield_name text not null,
    field_id text not null,
    field_name text not null,
    domain_id text not null,
    domain_name text not null,
    description text,
    keywords text[],
    embedding halfvec(1024),
    snapshot_date date not null
  );
  create index if not exists canon_topics_subfield_idx on canon_topics (subfield_id);
  create table if not exists paper_topics (
    catalog_id integer not null references catalog(id) on delete cascade,
    topic_id text not null references canon_topics(id) on delete cascade,
    score real not null,
    rank smallint not null,
    method text not null default 'embedding',
    primary key (catalog_id, topic_id)
  );
  create index if not exists paper_topics_topic_idx on paper_topics (topic_id);
`);

// 1. Topics from the newest snapshot file
const file = (await readdir("data/openalex"))
  .filter((f) => f.startsWith("topics-"))
  .sort()
  .pop();
if (!file) throw new Error("no data/openalex/topics-*.json snapshot");
const snap = JSON.parse(
  await readFile(`data/openalex/${file}`, "utf8"),
) as Snapshot;
const subfield = new Map(snap.subfields.map((s) => [s.id, s]));
const field = new Map(snap.fields.map((f) => [f.id, f]));
const domain = new Map(snap.domains.map((d) => [d.id, d]));

const topicRows = snap.topics.map((t) => {
  const s = subfield.get(t.subfieldId);
  const f = s && field.get(s.fieldId);
  const d = f && domain.get(f.domainId);
  if (!s || !f || !d) throw new Error(`broken hierarchy for ${t.id}`);
  return {
    id: t.id,
    name_en: t.name,
    subfield_id: s.id,
    subfield_name: s.name,
    field_id: f.id,
    field_name: f.name,
    domain_id: d.id,
    domain_name: d.name,
    description: t.description,
    keywords: t.keywords,
    snapshot_date: snap.snapshotDate,
  };
});
for (let i = 0; i < topicRows.length; i += 500) {
  const chunk = topicRows.slice(i, i + 500);
  // Text changes (renamed topic) clear the embedding so step 2 recomputes it.
  await sql`
    insert into canon_topics ${sql(chunk, "id", "name_en", "subfield_id", "subfield_name", "field_id", "field_name", "domain_id", "domain_name", "description", "keywords", "snapshot_date")}
    on conflict (id) do update set
      name_en = excluded.name_en,
      subfield_id = excluded.subfield_id, subfield_name = excluded.subfield_name,
      field_id = excluded.field_id, field_name = excluded.field_name,
      domain_id = excluded.domain_id, domain_name = excluded.domain_name,
      description = excluded.description, keywords = excluded.keywords,
      snapshot_date = excluded.snapshot_date,
      embedding = case
        when canon_topics.name_en is distinct from excluded.name_en
          or canon_topics.description is distinct from excluded.description
        then null else canon_topics.embedding end`;
}
console.log(`canon_topics: ${topicRows.length} from ${file}`);

// 2. Embed topics that have none
const pending = await sql<
  {
    id: string;
    name_en: string;
    description: string | null;
    keywords: string[] | null;
    subfield_name: string;
  }[]
>`select id, name_en, description, keywords, subfield_name from canon_topics where embedding is null order by id`;
let embeddedTokens = 0;
for (let i = 0; i < pending.length; i += EMBED_BATCH) {
  const batch = pending.slice(i, i + EMBED_BATCH);
  const texts = batch.map(
    (t) =>
      `${t.name_en} (${t.subfield_name}). ${t.description ?? ""} Keywords: ${(t.keywords ?? []).join(", ")}`,
  );
  embeddedTokens += texts.join(" ").length / 4;
  const vectors = await embedDocuments(texts);
  const ids = batch.map((t) => t.id);
  const vecs = vectors.map((v) => `[${v.join(",")}]`);
  await sql`
    update canon_topics c set embedding = u.v::halfvec(1024)
    from unnest(${ids}::text[], ${vecs}::text[]) as u(id, v)
    where c.id = u.id`;
  process.stdout.write(
    `\r  embedded ${Math.min(i + EMBED_BATCH, pending.length)}/${pending.length}`,
  );
}
if (pending.length)
  console.log(
    `\n  ≈${Math.round(embeddedTokens / 1000)}k tokens sent to Voyage`,
  );

// 3a. Theses whose "abstract" is junk (e.g. "TA/FTEIC.01.2022/7 SAH a") have a junk
// catalog embedding too. Tag them from a fresh title + subject embedding instead.
await sql`
  delete from paper_topics p using catalog c
  where p.catalog_id = c.id and p.method = 'embedding'
    and length(coalesce(c.abstract, '')) < ${MIN_ABSTRACT}`;
const shortOnes = await sql<
  { id: number; title: string; subject: string | null }[]
>`
  select c.id, c.title, c.subject from catalog c
  where c.catalog_type::text = any(${THESIS_TYPES})
    and length(coalesce(c.abstract, '')) < ${MIN_ABSTRACT}
    and not exists (select 1 from paper_topics p where p.catalog_id = c.id)
  order by c.id ${SAMPLE ? sql`limit ${SAMPLE}` : sql``}`;
console.log(
  `tagging ${shortOnes.length} theses without a real abstract (from title)`,
);
for (let i = 0; i < shortOnes.length; i += EMBED_BATCH) {
  const batch = shortOnes.slice(i, i + EMBED_BATCH);
  const vectors = await embedDocuments(
    batch.map((r) => `${r.title}${r.subject ? `. ${r.subject}` : ""}`),
  );
  await sql`
    insert into paper_topics (catalog_id, topic_id, score, rank, method)
    select u.id, t.id, t.score, t.rank, 'title'
    from unnest(${batch.map((r) => r.id)}::int[], ${vectors.map((v) => `[${v.join(",")}]`)}::text[]) as u(id, v)
    cross join lateral (
      select ct.id,
             (1 - (ct.embedding <=> u.v::halfvec(1024)))::real as score,
             row_number() over (order by ct.embedding <=> u.v::halfvec(1024))::smallint as rank
      from canon_topics ct where ct.embedding is not null
      order by ct.embedding <=> u.v::halfvec(1024)
      limit ${TOP_K}
    ) t
    on conflict do nothing`;
  process.stdout.write(
    `\r  tagged ${Math.min(i + EMBED_BATCH, shortOnes.length)}/${shortOnes.length}`,
  );
}
if (shortOnes.length) console.log();

// 3b. Tag the rest from their catalog embedding
const todo = await sql<{ id: number }[]>`
  select c.id from catalog c
  where c.catalog_type::text = any(${THESIS_TYPES}) and c.embedding is not null
    and length(coalesce(c.abstract, '')) >= ${MIN_ABSTRACT}
    and not exists (select 1 from paper_topics p where p.catalog_id = c.id)
  order by ${SAMPLE ? sql`random()` : sql`c.id`}
  ${SAMPLE ? sql`limit ${SAMPLE}` : sql``}`;
console.log(`tagging ${todo.length} theses`);
const t0 = Date.now();
for (let i = 0; i < todo.length; i += TAG_BATCH) {
  const ids = todo.slice(i, i + TAG_BATCH).map((r) => r.id);
  await sql`
    insert into paper_topics (catalog_id, topic_id, score, rank)
    select c.id, t.id, t.score, t.rank
    from catalog c
    cross join lateral (
      select ct.id,
             (1 - (ct.embedding <=> c.embedding::halfvec(1024)))::real as score,
             row_number() over (order by ct.embedding <=> c.embedding::halfvec(1024))::smallint as rank
      from canon_topics ct
      where ct.embedding is not null
      order by ct.embedding <=> c.embedding::halfvec(1024)
      limit ${TOP_K}
    ) t
    where c.id = any(${ids})
    on conflict do nothing`;
  process.stdout.write(
    `\r  tagged ${Math.min(i + TAG_BATCH, todo.length)}/${todo.length} (${Math.round((Date.now() - t0) / 1000)}s)`,
  );
}
console.log();

const [s] = await sql`
  select count(distinct catalog_id)::int as papers,
         count(distinct topic_id)::int as topics_used,
         round(avg(score) filter (where rank = 1)::numeric, 3) as avg_top1,
         round(percentile_cont(0.1) within group (order by score) filter (where rank = 1)::numeric, 3) as p10_top1,
         pg_size_pretty(pg_database_size(current_database())) as db_size
  from paper_topics`;
console.table([s]);
await sql.end();
