/**
 * Read-only audit of the `catalog` table (TODO 3.3).
 * Every query runs inside a READ ONLY transaction, so it is safe on production.
 *
 *   bun scripts/audit-catalog.ts > audit.json
 */
import postgres from "postgres";
import {
  normalizeLecturerName,
  parseEditorField,
} from "../src/lib/lecturer-utils";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const sql = postgres(url, { prepare: false, max: 1, connect_timeout: 15 });

const THESIS_TYPES = [
  "Karya Ilmiah - TA (D3) - Reference",
  "Karya Ilmiah - Skripsi (S1) - Reference",
  "Karya Ilmiah - Thesis (S2) - Reference",
  "Karya Ilmiah - Disertasi (S3) - Reference",
  "Disertasi - Reference",
  "skripsi",
];

const report = await sql.begin("read only", async (txn) => {
  // postgres.js types drop the call signature on TransactionSql; it is callable at runtime.
  const tx = txn as unknown as postgres.Sql;
  const total = await tx`select count(*)::int as n from catalog`;

  const byType = await tx`
    select catalog_type::text as type,
           count(*)::int as n,
           count(*) filter (where length(coalesce(abstract, '')) >= 200)::int as with_abstract,
           count(*) filter (where embedding is not null)::int as with_embedding,
           count(*) filter (where editor is not null and editor <> '')::int as with_editor,
           percentile_cont(0.5) within group (order by length(abstract))
             filter (where abstract is not null)::int as abstract_median_chars,
           min(publication_year) as year_min,
           max(publication_year) as year_max
    from catalog group by 1 order by 2 desc`;

  const indexes = await tx`
    select indexname, indexdef from pg_indexes where tablename = 'catalog'`;

  const extensions = await tx`select extname, extversion from pg_extension`;

  const tables = await tx`
    select table_name from information_schema.tables
    where table_schema = 'public' order by 1`;

  // Samples of fields that might carry the study programme
  const thesisSample = await tx`
    select subject, classification_number, catalog_number, publisher, library_location
    from catalog where catalog_type::text = any(${THESIS_TYPES})
    order by random() limit 25`;

  const topSubjects = await tx`
    select subject, count(*)::int as n from catalog
    where catalog_type::text = any(${THESIS_TYPES}) and subject is not null
    group by 1 order by 2 desc limit 40`;

  const topPublishers = await tx`
    select publisher, count(*)::int as n from catalog
    where catalog_type::text = any(${THESIS_TYPES}) and publisher is not null
    group by 1 order by 2 desc limit 25`;

  const classPrefixes = await tx`
    select left(classification_number, 3) as prefix, count(*)::int as n from catalog
    where catalog_type::text = any(${THESIS_TYPES}) and classification_number is not null
    group by 1 order by 2 desc limit 25`;

  // Supervisor parse rate over all thesis rows with an editor value
  const editors = await tx<{ editor: string }[]>`
    select editor from catalog
    where catalog_type::text = any(${THESIS_TYPES}) and editor is not null and editor <> ''`;

  return {
    total,
    byType,
    indexes,
    extensions,
    tables,
    thesisSample,
    topSubjects,
    topPublishers,
    classPrefixes,
    editors,
  };
});

const lecturers = new Map<string, number>();
let parsed = 0;
for (const { editor } of report.editors) {
  const names = parseEditorField(editor)
    .map((n) => normalizeLecturerName(n))
    .filter((n): n is string => !!n);
  if (names.length > 0) parsed++;
  for (const n of names) lecturers.set(n, (lecturers.get(n) ?? 0) + 1);
}
const lecturerCounts = [...lecturers.values()];

const { editors, ...rest } = report;
console.log(
  JSON.stringify(
    {
      ...rest,
      supervisors: {
        rowsWithEditor: editors.length,
        rowsParsed: parsed,
        uniqueLecturers: lecturers.size,
        lecturersWith5PlusTheses: lecturerCounts.filter((c) => c >= 5).length,
        editorSamples: editors.slice(0, 10).map((e) => e.editor),
      },
    },
    null,
    2,
  ),
);

await sql.end();
