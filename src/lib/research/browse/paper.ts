/**
 * Detail TA and "Posisi di topik". Server-only; each call is one SQL statement.
 */
import { type SQL, sql } from "drizzle-orm";
import { db } from "@/db";
import { catalogType } from "@/db/schema/catalog";
import { parseEditorField } from "@/lib/lecturer-utils";
import {
  catalogTypesFor,
  KIND_LABEL,
  kindOf,
  programLabel,
  programOf,
  THESIS_KINDS,
} from "../catalog-meta";
import { splitTitle, tidyName } from "../title";
import { RESEARCH_TYPE_LABEL, textArray } from ".";
import { BOUNDED_METRICS, type MetricRow, topicPosition } from "./metrics";
import type {
  KeyFigure,
  PaperDetail,
  PositionData,
  SimilarItem,
  YearCount,
} from "./types";

const THESIS_TYPES = textArray(
  catalogTypesFor(THESIS_KINDS, catalogType.enumValues),
);

/**
 * Columns for "Posisi di topik" of paper `id`: its closest topic, how many theses share
 * it (per year), and every bounded metric those theses report.
 */
function positionColumns(id: number): SQL {
  return sql`
    (select json_build_object('id', t.id, 'name', t.name_en)
       from paper_topics pt join canon_topics t on t.id = pt.topic_id
       where pt.catalog_id = ${id} order by pt.rank limit 1) as pos_topic,
    (select coalesce(json_agg(x order by x.year), '[]') from (
       select c.publication_year as year, count(*)::int as count
       from paper_topics pt join catalog c on c.id = pt.catalog_id
       where pt.rank = 1 and c.publication_year is not null
         and pt.topic_id = (select topic_id from paper_topics
                            where catalog_id = ${id} order by rank limit 1)
       group by 1) x) as pos_years,
    (select coalesce(json_agg(x), '[]') from (
       select pa.catalog_id as i, f->>'metric' as m, (f->>'value')::float8 as v, f->>'display' as d
       from paper_topics pt
       join paper_attributes pa on pa.catalog_id = pt.catalog_id,
            jsonb_array_elements(pa.key_figures) f
       where pt.rank = 1
         and pt.topic_id = (select topic_id from paper_topics
                            where catalog_id = ${id} order by rank limit 1)
         and f->>'metric' = any (${textArray(BOUNDED_METRICS)})) x) as pos_rows`;
}

interface PositionRow {
  pos_topic: { id: string; name: string } | null;
  pos_years: YearCount[];
  pos_rows: Array<{ i: number; m: string; v: number; d: string }>;
}

function positionOf(id: number, r: PositionRow): PositionData | null {
  if (!r.pos_topic) return null;
  const rows: MetricRow[] = r.pos_rows.map((x) => ({
    paperId: x.i,
    metric: x.m,
    value: Number(x.v),
    display: x.d,
  }));
  return {
    topic: r.pos_topic,
    topicCount: r.pos_years.reduce((n, y) => n + y.count, 0),
    years: r.pos_years,
    metric: topicPosition(rows, id),
  };
}

export async function getTopicPosition(
  id: number,
): Promise<PositionData | null> {
  const [row] = (await db.execute(
    sql`select ${positionColumns(id)}`,
  )) as unknown as PositionRow[];
  return row ? positionOf(id, row) : null;
}

interface DetailRow extends PositionRow {
  paper: {
    id: number;
    title: string;
    author: string | null;
    editor: string | null;
    publisher: string | null;
    subject: string | null;
    abstract: string | null;
    access_link: string | null;
    year: number | null;
    catalog_type: string | null;
    catalog_number: string | null;
    library_location: string | null;
    shelf_number: string | null;
  } | null;
  attrs: {
    research_type: string;
    problem: string;
    methods: string[];
    data_source: string | null;
    findings: string | null;
    key_figures: KeyFigure[];
    keywords: string[];
  } | null;
  topics: Array<{ id: string; name: string; subfield: string }>;
  supervisors: Array<{ name: string; total: number }>;
  similar: Array<{
    id: number;
    title: string;
    author: string | null;
    year: number | null;
    catalog_type: string | null;
    figure: KeyFigure | null;
  }>;
}

const SIMILAR_SHOWN = 5;

export async function getPaperDetail(id: number): Promise<PaperDetail | null> {
  const [row] = (await db.execute(sql`
    with me as (
      select id, title, embedding is not null as has_vec from catalog where id = ${id}
    )
    select
      (select row_to_json(x) from (
         select c.id, c.title, c.author, c.editor, c.publisher, c.subject, c.abstract,
                c.access_link, c.publication_year as year, c.catalog_type::text as catalog_type,
                c.catalog_number, c.library_location, c.shelf_number
         from catalog c where c.id = ${id}) x) as paper,
      (select row_to_json(x) from (
         select research_type, problem, methods, data_source, findings, key_figures, keywords
         from paper_attributes where catalog_id = ${id}) x) as attrs,
      (select coalesce(json_agg(x order by x.rank), '[]') from (
         select pt.rank, t.id, t.name_en as name, t.subfield_name as subfield
         from paper_topics pt join canon_topics t on t.id = pt.topic_id
         where pt.catalog_id = ${id}) x) as topics,
      (select coalesce(json_agg(x order by x.position), '[]') from (
         select ps.position, l.display_name as name, l.thesis_count as total
         from paper_supervisors ps join lecturers l on l.id = ps.lecturer_id
         where ps.catalog_id = ${id}) x) as supervisors,
      -- Nearest theses by embedding: the HNSW search function (one statement, its own
      -- ef_search). Skipped when this row has no embedding.
      (select case when (select has_vec from me) then (
         select coalesce(json_agg(x order by x.r), '[]') from (
           select v.r, c.id, c.title, c.author, c.publication_year as year,
                  c.catalog_type::text as catalog_type,
                  (select f from paper_attributes pa, jsonb_array_elements(pa.key_figures) f
                   where pa.catalog_id = c.id limit 1) as figure
           from catalog_semantic_search(
                  (select embedding::halfvec(1024) from catalog where id = ${id}),
                  12, ${THESIS_TYPES}) v
           join catalog c on c.id = v.id
           where c.id <> ${id}) x)
       else '[]'::json end) as similar,
      ${positionColumns(id)}
  `)) as unknown as DetailRow[];

  const p = row?.paper;
  if (!p) return null;
  const { title, form } = splitTitle(p.title);
  const kind = kindOf(p.catalog_type);
  const program = programOf(p.publisher);

  // Near-duplicates (same title, the same work catalogued twice) are not "similar".
  const seen = new Set([title.toLowerCase()]);
  const similar: SimilarItem[] = [];
  for (const s of row.similar) {
    const t = splitTitle(s.title).title;
    if (seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    similar.push({
      id: s.id,
      title: t,
      authors: s.author
        ? s.author.split(", ").filter(Boolean).map(tidyName)
        : [],
      year: s.year,
      kindLabel: KIND_LABEL[kindOf(s.catalog_type)],
      figure: s.figure ?? null,
    });
    if (similar.length === SIMILAR_SHOWN) break;
  }

  const catalogRows: PaperDetail["catalog"] = [
    { label: "Jenis", value: KIND_LABEL[kind] },
    { label: "Program studi", value: program ? programLabel(program) : "" },
    { label: "Tahun terbit", value: p.year ? String(p.year) : "" },
    { label: "Bentuk", value: form ?? "" },
    { label: "Subjek", value: p.subject ?? "" },
    { label: "Nomor katalog", value: p.catalog_number ?? "" },
    { label: "Lokasi", value: p.library_location ?? "" },
    { label: "Nomor rak", value: p.shelf_number ?? "" },
  ].filter((r) => r.value.trim() && r.value.trim() !== "0");

  const supervisors: PaperDetail["supervisors"] = row.supervisors.length
    ? row.supervisors.map((s) => ({
        name: s.name,
        total: s.total,
        linked: true,
      }))
    : parseEditorField(p.editor).map((name) => ({
        name,
        total: null,
        linked: false,
      }));

  const a = row.attrs;
  return {
    id: p.id,
    title,
    form,
    authors: p.author ? p.author.split(", ").filter(Boolean).map(tidyName) : [],
    year: p.year,
    kind,
    kindLabel: KIND_LABEL[kind],
    program: program ? programLabel(program) : null,
    accessLink: p.access_link,
    abstract: p.abstract?.trim() ? p.abstract : null,
    catalog: catalogRows,
    attributes: a
      ? {
          researchType: RESEARCH_TYPE_LABEL[a.research_type] ?? a.research_type,
          problem: a.problem,
          methods: a.methods,
          dataSource: a.data_source,
          findings: a.findings,
          keywords: a.keywords,
        }
      : null,
    figures: a?.key_figures ?? [],
    topics: row.topics.map(({ id, name, subfield }) => ({
      id,
      name,
      subfield,
    })),
    supervisors,
    similar,
    position: positionOf(p.id, row),
  };
}

/** Ids a client may ask about: positive integers only. */
export function parsePaperId(raw: string): number | null {
  if (!/^\d{1,9}$/.test(raw)) return null;
  const n = Number(raw);
  return n > 0 ? n : null;
}
