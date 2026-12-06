/**
 * Builds `lecturers` + `paper_supervisors` from `catalog.editor` (step D, additive).
 * Idempotent: tables are created if missing, links are rebuilt in one transaction,
 * lecturer ids stay stable (upsert on name_norm).
 *
 *   bun scripts/build-lecturers.ts
 * Undo: drop table paper_supervisors; drop table lecturers;
 */
import postgres from "postgres";
import { parseEditorField } from "../src/lib/lecturer-utils";

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) throw new Error("DIRECT_URL or DATABASE_URL is not set");
const sql = postgres(url, { prepare: false, max: 1, connect_timeout: 15 });

const THESIS_TYPES = [
  "Karya Ilmiah - TA (D3) - Reference",
  "Karya Ilmiah - Skripsi (S1) - Reference",
  "Karya Ilmiah - Thesis (S2) - Reference",
  "Karya Ilmiah - Disertasi (S3) - Reference",
  "Disertasi - Reference",
  "skripsi",
];

const norm = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();

await sql`set statement_timeout = 0`;
await sql`select '[1]'::vector`; // load pgvector for halfvec

await sql.unsafe(`
  create table if not exists lecturers (
    id serial primary key,
    name_norm text not null unique,
    display_name text not null,
    thesis_count integer not null default 0,
    first_year smallint,
    last_year smallint,
    centroid halfvec(1024),
    updated_at timestamptz not null default now()
  );
  create table if not exists paper_supervisors (
    catalog_id integer not null references catalog(id) on delete cascade,
    lecturer_id integer not null references lecturers(id) on delete cascade,
    position smallint not null,
    primary key (catalog_id, lecturer_id)
  );
  create index if not exists paper_supervisors_lecturer_idx on paper_supervisors (lecturer_id);
`);

const rows = await sql<
  { id: number; editor: string; year: number | null }[]
>`select id, editor, publication_year as year from catalog
  where catalog_type::text = any(${THESIS_TYPES}) and editor is not null and editor <> ''`;

interface Agg {
  spellings: Map<string, number>;
  count: number;
  first: number | null;
  last: number | null;
}
const byKey = new Map<string, Agg>();
const links: Array<{ catalogId: number; key: string; position: number }> = [];

for (const r of rows) {
  const seen = new Set<string>();
  parseEditorField(r.editor).forEach((name) => {
    const key = norm(name);
    if (key.length < 3 || seen.has(key)) return;
    seen.add(key);
    links.push({ catalogId: r.id, key, position: seen.size });
    const a = byKey.get(key) ?? {
      spellings: new Map(),
      count: 0,
      first: null,
      last: null,
    };
    a.spellings.set(name, (a.spellings.get(name) ?? 0) + 1);
    a.count++;
    if (r.year) {
      a.first = a.first === null ? r.year : Math.min(a.first, r.year);
      a.last = a.last === null ? r.year : Math.max(a.last, r.year);
    }
    byKey.set(key, a);
  });
}

const lecturerRows = [...byKey].map(([key, a]) => ({
  name_norm: key,
  display_name: [...a.spellings].sort((x, y) => y[1] - x[1])[0][0],
  thesis_count: a.count,
  first_year: a.first,
  last_year: a.last,
}));
console.log(
  `${rows.length} theses → ${lecturerRows.length} lecturers, ${links.length} links`,
);

await sql.begin(async (txn) => {
  const tx = txn as unknown as postgres.Sql;
  for (let i = 0; i < lecturerRows.length; i += 500) {
    const chunk = lecturerRows.slice(i, i + 500);
    await tx`
      insert into lecturers ${tx(chunk, "name_norm", "display_name", "thesis_count", "first_year", "last_year")}
      on conflict (name_norm) do update set
        display_name = excluded.display_name,
        thesis_count = excluded.thesis_count,
        first_year = excluded.first_year,
        last_year = excluded.last_year,
        updated_at = now()`;
  }
  // Lecturers no longer named on any thesis are removed (nothing else references
  // them yet; revisit if user data ever points at lecturer ids).
  await tx`delete from lecturers where name_norm <> all(${lecturerRows.map((l) => l.name_norm)})`;

  const ids = new Map(
    (
      await tx<
        { id: number; name_norm: string }[]
      >`select id, name_norm from lecturers`
    ).map((l) => [l.name_norm, l.id]),
  );
  await tx`delete from paper_supervisors`;
  const linkRows = links.map((l) => ({
    catalog_id: l.catalogId,
    lecturer_id: ids.get(l.key) as number,
    position: l.position,
  }));
  for (let i = 0; i < linkRows.length; i += 2000) {
    await tx`insert into paper_supervisors ${tx(linkRows.slice(i, i + 2000), "catalog_id", "lecturer_id", "position")}`;
  }
});
console.log("tables filled");

await sql`
  update lecturers l set centroid = s.c
  from (
    select ps.lecturer_id, avg(c.embedding)::halfvec(1024) as c
    from paper_supervisors ps join catalog c on c.id = ps.catalog_id
    where c.embedding is not null
    group by ps.lecturer_id
  ) s
  where s.lecturer_id = l.id`;
await sql`vacuum analyze lecturers`;
await sql`vacuum analyze paper_supervisors`;

const [stats] = await sql`
  select count(*)::int as lecturers,
         count(*) filter (where thesis_count >= 5)::int as with_5_plus,
         count(centroid)::int as with_centroid,
         (select count(*)::int from paper_supervisors) as links,
         pg_size_pretty(pg_total_relation_size('lecturers') + pg_total_relation_size('paper_supervisors')) as size,
         pg_size_pretty(pg_database_size(current_database())) as db_size
  from lecturers`;
console.table([stats]);
const top =
  await sql`select display_name, thesis_count, first_year, last_year from lecturers order by thesis_count desc limit 5`;
console.table(top);
await sql.end();
