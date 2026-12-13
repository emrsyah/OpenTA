/**
 * SQL for Dosen pembimbing. Server-only. The DB is in ap-southeast-2 and every round trip
 * is expensive, so each screen is one or two statements that aggregate in Postgres and
 * return a single JSON value; nothing is fetched per lecturer.
 *
 * Measured 13 Dec 2026 (warm): centroid cosine over all 1.484 centroids ≈ 20 ms with the
 * query vector as a bound literal in a materialized CTE (inlining a catalog row's vector
 * instead detoasts it once per lecturer: 700 ms); per-thesis cosine for ±1.800 theses of
 * 60 lecturers ≈ 30 ms with `vector <=> vector` (the halfvec cast costs 100×).
 */
import { type SQL, sql } from "drizzle-orm";
import { db } from "@/db";
import { catalogType } from "@/db/schema/catalog";
import { catalogTypesFor, THESIS_KINDS } from "../catalog-meta";
import { RELEVANT_COSINE } from "./rank";

/** Nearest theses scanned for the topic strip and the lecturer pool. */
export const NEAR_SCAN = 200;
/** Lecturers taken by centroid similarity regardless of their relevant count. */
const TOP_BY_CENTROID = 80;
/** Lecturers taken when browsing without a topic. */
const BROWSE_POOL = 60;

const THESIS_TYPES = catalogTypesFor(THESIS_KINDS, catalogType.enumValues);

function textArray(values: readonly string[] | null | undefined): SQL {
  if (!values?.length) return sql`null::text[]`;
  return sql`array[${sql.join(
    values.map((v) => sql`${v}`),
    sql`, `,
  )}]::text[]`;
}

function intArray(values: readonly number[]): SQL {
  return sql`array[${sql.join(
    [0, ...values].map((v) => sql`${v}`),
    sql`, `,
  )}]::int[]`; // 0 is never an id; keeps the empty list valid
}

const vectorLiteral = (v: number[]) => `[${v.join(",")}]`;

// ── Directory ────────────────────────────────────────────────────────

export interface DirectoryRow {
  id: number;
  name: string;
  thesisCount: number;
  firstYear: number | null;
  lastYear: number | null;
  hasCentroid: boolean;
}

/** Every lecturer, small columns only (±1.500 rows): names, counts, year range. */
export async function loadDirectory(): Promise<DirectoryRow[]> {
  const rows = await db.execute(sql`
    select id, display_name as name, thesis_count as "thesisCount",
           first_year as "firstYear", last_year as "lastYear",
           centroid is not null as "hasCentroid"
    from lecturers`);
  return rows as unknown as DirectoryRow[];
}

// ── Find ─────────────────────────────────────────────────────────────

export type Relevance =
  | { kind: "vector"; embedding: number[] }
  | { kind: "topic"; topicId: string }
  | { kind: "keyword"; text: string }
  | { kind: "browse" };

export interface FindInput {
  relevance: Relevance;
  /** Raw `publisher` values of the chosen study programme. */
  publishers: string[] | null;
  /** Lecturer ids that are not people (names.ts); never pooled. */
  exclude: number[];
  latestYear: number;
}

export interface RawLecturer {
  id: number;
  name: string;
  thesisCount: number;
  firstYear: number | null;
  lastYear: number | null;
  similarity: number | null;
  relevant: number;
  recent: number;
  relYears: number[];
  allYears: number[];
  publisher: string | null;
  closest: Array<{ id: number; title: string; year: number | null }>;
  latest: { id: number; title: string; year: number | null } | null;
  latestRelevant: { id: number; title: string; year: number | null } | null;
  topics: Array<{ id: string; label: string; count: number }>;
  methods: Array<{ method: string; count: number }>;
}

export interface RawFind {
  /** Lowest centroid similarity among the top-by-centroid pool; null without a vector. */
  cutoff: number | null;
  lecturers: RawLecturer[];
  near: { total: number; scanned: number; years: number[] };
  nearMethods: Array<{ method: string; count: number }>;
  nearTopics: Array<{ id: string; label: string; count: number }>;
}

/**
 * The query vector, the "is this thesis on topic" test, and the candidate theses.
 * Per thesis, `thesis(cid)` is a subquery yielding (y, pub, title, s, rel): `s` orders
 * theses by closeness and is computed once (the cosine is the expensive part); it runs
 * as an index lookup per row via LATERAL, never as a catalog scan.
 */
function relevanceParts(r: Relevance, publishers: SQL) {
  const types = textArray(THESIS_TYPES);
  const thesis = (
    cid: SQL,
    closeness: SQL,
    match: SQL,
    rel: (z: SQL) => SQL,
  ) => sql`
    select z.y, z.pub, z.title, z.s, ${rel(sql.raw("z"))} as rel
    from (select c.id, c.publication_year as y, c.publisher as pub, c.title,
                 ${closeness} as s, ${match} as m
          from catalog c, q where c.id = ${cid}) z`;
  switch (r.kind) {
    case "vector": {
      const v = vectorLiteral(r.embedding);
      return {
        q: sql`select ${v}::vector(1024) as v, ${v}::halfvec(1024) as h`,
        thesis: (cid: SQL) =>
          thesis(
            cid,
            sql`coalesce(1 - (c.embedding <=> q.v), 0)`,
            sql`false`,
            (z) => sql`${z}.s >= ${RELEVANT_COSINE}`,
          ),
        near: sql`
          select n.id, c.publication_year as y,
                 (1 - (c.embedding <=> q.v)) >= ${RELEVANT_COSINE} as rel
          from catalog_semantic_search((select h from q), ${NEAR_SCAN}, ${types},
                 null, null, ${publishers}, null, null, null, false) n
          join catalog c on c.id = n.id, q`,
        nearTopicRank: sql`pt.rank = 1`,
      };
    }
    case "topic":
      return {
        q: sql`select null::vector(1024) as v, embedding as h from canon_topics where id = ${r.topicId}`,
        thesis: (cid: SQL) =>
          thesis(
            cid,
            sql`0`,
            sql`false`,
            (
              z,
            ) => sql`exists (select 1 from paper_topics t1 where t1.catalog_id = ${z}.id
                         and t1.topic_id = ${r.topicId} and t1.rank = 1)`,
          ),
        near: sql`
          select c.id, c.publication_year as y, true as rel
          from paper_topics pt join catalog c on c.id = pt.catalog_id
          where pt.topic_id = ${r.topicId} and pt.rank = 1
            and c.catalog_type::text = any(${types})
            and (${publishers} is null or c.publisher = any(${publishers}))`,
        // Topics that co-occur with this one on the same theses.
        nearTopicRank: sql`pt.rank > 1`,
      };
    case "keyword": {
      const tsq = sql`plainto_tsquery('indonesian', ${r.text})`;
      return {
        q: sql`select null::vector(1024) as v, null::halfvec(1024) as h`,
        thesis: (cid: SQL) =>
          thesis(
            cid,
            sql`ts_rank_cd(c.search_tsv, ${tsq})`,
            sql`c.search_tsv @@ ${tsq}`,
            (z) => sql`${z}.m`,
          ),
        near: sql`
          select c.id, c.publication_year as y, true as rel
          from catalog c
          where c.search_tsv @@ ${tsq} and c.catalog_type::text = any(${types})
            and (${publishers} is null or c.publisher = any(${publishers}))
          order by ts_rank_cd(c.search_tsv, ${tsq}) desc
          limit ${NEAR_SCAN}`,
        nearTopicRank: sql`pt.rank = 1`,
      };
    }
    case "browse":
      return {
        q: sql`select null::vector(1024) as v, null::halfvec(1024) as h`,
        thesis: (cid: SQL) => thesis(cid, sql`0`, sql`false`, () => sql`false`),
        near: sql`select null::int as id, null::int as y, false as rel where false`,
        nearTopicRank: sql`pt.rank = 1`,
      };
  }
}

export async function findRaw(input: FindInput): Promise<RawFind> {
  const rows = await db.execute(findSql(input));
  return (rows[0] as { data: RawFind }).data;
}

/** The find statement (exported for EXPLAIN in scripts). */
export function findSql(input: FindInput): SQL {
  const pubs = textArray(input.publishers);
  const p = relevanceParts(input.relevance, pubs);
  const exclude = intArray(input.exclude);
  const recentFrom = input.latestYear - 1;
  const browsePool =
    input.relevance.kind === "browse"
      ? sql`
        union
        select lecturer_id from (
          select ps.lecturer_id, count(*) n
          from paper_supervisors ps join catalog c on c.id = ps.catalog_id
          where c.publication_year >= ${recentFrom}
            and (${pubs} is null or c.publisher = any(${pubs}))
          group by 1 order by n desc limit ${BROWSE_POOL}
        ) b`
      : sql``;

  return sql`
    with q as materialized (${p.q}),
    cen as materialized (
      select l.id, 1 - (l.centroid <=> q.h) as sim
      from lecturers l, q where l.centroid is not null and q.h is not null
    ),
    top_cen as materialized (
      select id, sim from cen where id <> all(${exclude})
      order by sim desc limit ${TOP_BY_CENTROID}
    ),
    near as materialized (${p.near}),
    pool0 as (
      select id from top_cen
      union
      select ps.lecturer_id from near
      join paper_supervisors ps on ps.catalog_id = near.id where near.rel
      ${browsePool}
    ),
    pool as materialized (
      select p0.id from pool0 p0
      where p0.id <> all(${exclude})
        and (${pubs} is null or exists (
          select 1 from paper_supervisors ps join catalog c on c.id = ps.catalog_id
          where ps.lecturer_id = p0.id and c.publisher = any(${pubs})))
    ),
    th as materialized (
      select ps.lecturer_id as lid, ps.catalog_id as cid, t.y, t.pub, t.title, t.rel, t.s
      from paper_supervisors ps
      cross join lateral (${p.thesis(sql`ps.catalog_id`)}) t
      where ps.lecturer_id = any(array(select id from pool))
    ),
    agg as (
      select lid,
             count(*) filter (where rel) as rel_n,
             count(*) filter (where y >= ${recentFrom}) as recent,
             coalesce(array_agg(y) filter (where rel and y is not null), '{}') as rel_years,
             ${
               input.relevance.kind === "browse"
                 ? sql`coalesce(array_agg(y) filter (where y is not null), '{}')`
                 : sql`'{}'::int[]`
             } as all_years,
             mode() within group (order by pub) as pub
      from th group by lid
    ),
    closest as (
      select lid, json_agg(json_build_object('id', cid, 'title', title, 'year', y)
                           order by rn) as items
      from (select th.*, row_number() over (partition by lid
              order by s desc, y desc nulls last, cid desc) as rn
            from th where rel) x
      where rn <= 3 group by lid
    ),
    latest as (
      select distinct on (lid) lid, json_build_object('id', cid, 'title', title, 'year', y) as item
      from th order by lid, y desc nulls last, cid desc
    ),
    latest_rel as (
      select distinct on (lid) lid, json_build_object('id', cid, 'title', title, 'year', y) as item
      from th where rel order by lid, y desc nulls last, cid desc
    ),
    topics as (
      select lid, json_agg(json_build_object('id', topic_id, 'label', label, 'count', n)
                           order by rn) as items
      from (select th.lid, pt.topic_id, pt.label, count(*) as n,
                   row_number() over (partition by th.lid order by count(*) desc, pt.label) as rn
            from th cross join lateral (
              select p1.topic_id, t.name_en as label from paper_topics p1
              join canon_topics t on t.id = p1.topic_id
              where p1.catalog_id = th.cid and p1.rank = 1) pt
            group by 1, 2, 3) x
      where rn <= 3 group by lid
    ),
    methods as (
      select lid, json_agg(json_build_object('method', m, 'count', n) order by rn) as items
      from (select th.lid, m, count(*) as n,
                   row_number() over (partition by th.lid order by count(*) desc, m) as rn
            from th cross join lateral (
              select a.methods from paper_attributes a where a.catalog_id = th.cid) pa,
              unnest(pa.methods) m
            group by 1, 2) x
      where rn <= 10 group by lid
    )
    select json_build_object(
      'cutoff', (select min(sim) from top_cen),
      'lecturers', (select coalesce(json_agg(json_build_object(
          'id', l.id, 'name', l.display_name, 'thesisCount', l.thesis_count,
          'firstYear', l.first_year, 'lastYear', l.last_year,
          'similarity', cen.sim, 'relevant', coalesce(a.rel_n, 0),
          'recent', coalesce(a.recent, 0),
          'relYears', coalesce(a.rel_years, '{}'), 'allYears', coalesce(a.all_years, '{}'),
          'publisher', a.pub, 'closest', coalesce(cl.items, '[]'),
          'latest', lt.item, 'latestRelevant', lr.item,
          'topics', coalesce(tp.items, '[]'), 'methods', coalesce(me.items, '[]'))), '[]')
        from pool join lecturers l on l.id = pool.id
        left join cen on cen.id = l.id
        left join agg a on a.lid = l.id
        left join closest cl on cl.lid = l.id
        left join latest lt on lt.lid = l.id
        left join latest_rel lr on lr.lid = l.id
        left join topics tp on tp.lid = l.id
        left join methods me on me.lid = l.id),
      'near', (select json_build_object(
          'total', count(*) filter (where rel), 'scanned', count(*),
          'years', coalesce(array_agg(y) filter (where rel and y is not null), '{}'))
        from near),
      'nearMethods', (select coalesce(json_agg(json_build_object('method', m, 'count', n)), '[]')
        from (select m, count(*) as n from near
              cross join lateral (
                select a.methods from paper_attributes a where a.catalog_id = near.id) pa,
              unnest(pa.methods) m
              where near.rel group by m order by n desc, m limit 30) x),
      'nearTopics', (select coalesce(json_agg(json_build_object('id', id, 'label', label, 'count', n)), '[]')
        from (select t.id, t.name_en as label, count(*) as n from near
              join paper_topics pt on pt.catalog_id = near.id and ${p.nearTopicRank}
              join canon_topics t on t.id = pt.topic_id
              where near.rel group by 1, 2 order by n desc, label limit 9) x)
    ) as data`;
}

// ── Browse strip (query-independent, cached by the caller) ───────────

export interface RawBrowse {
  years: Array<{ year: number; count: number }>;
  methods: Array<{ method: string; count: number }>;
  topics: Array<{ id: string; label: string; count: number }>;
  active: number;
}

export async function browseRaw(
  publishers: string[] | null,
  exclude: number[],
  latestYear: number,
): Promise<RawBrowse> {
  const pubs = textArray(publishers);
  const types = textArray(THESIS_TYPES);
  const scope = sql`c.catalog_type::text = any(${types})
    and (${pubs} is null or c.publisher = any(${pubs}))`;
  const rows = await db.execute(sql`
    select json_build_object(
      'years', (select coalesce(json_agg(json_build_object('year', y, 'count', n) order by y), '[]')
        from (select c.publication_year as y, count(*) as n from catalog c
              where ${scope} and c.publication_year is not null group by 1) x),
      'methods', (select coalesce(json_agg(json_build_object('method', m, 'count', n)), '[]')
        from (select m, count(*) as n from catalog c
              join paper_attributes pa on pa.catalog_id = c.id, unnest(pa.methods) m
              where ${scope} group by m order by n desc, m limit 30) x),
      'topics', (select coalesce(json_agg(json_build_object('id', id, 'label', label, 'count', n)), '[]')
        from (select t.id, t.name_en as label, count(*) as n from catalog c
              join paper_topics pt on pt.catalog_id = c.id and pt.rank = 1
              join canon_topics t on t.id = pt.topic_id
              where ${scope} group by 1, 2 order by n desc, label limit 12) x),
      'active', (select count(distinct ps.lecturer_id) from paper_supervisors ps
        join catalog c on c.id = ps.catalog_id
        where ${scope} and c.publication_year = ${latestYear}
          and ps.lecturer_id <> all(${intArray(exclude)}))
    ) as data`);
  return (rows[0] as { data: RawBrowse }).data;
}

// ── Profile ──────────────────────────────────────────────────────────

export interface RawProfile {
  lecturer: {
    id: number;
    name: string;
    thesisCount: number;
    firstYear: number | null;
    lastYear: number | null;
  } | null;
  theses: Array<{
    id: number;
    title: string;
    author: string | null;
    year: number | null;
    catalogType: string | null;
    publisher: string | null;
    position: number;
    methods: string[] | null;
    researchType: string | null;
    topicId: string | null;
    topicLabel: string | null;
  }>;
  colleagues: Array<{ id: number; name: string; shared: number }>;
}

/** One lecturer by `name_norm`: all supervised theses with attributes, and co-supervisors. */
export async function profileRaw(key: string): Promise<RawProfile> {
  const rows = await db.execute(sql`
    with l as materialized (
      select id, display_name, thesis_count, first_year, last_year
      from lecturers where name_norm = ${key}
    ),
    th as (
      select c.id, c.title, c.author, c.publication_year as year,
             c.catalog_type::text as "catalogType", c.publisher, ps.position,
             pa.methods, pa.research_type as "researchType",
             pt.topic_id as "topicId", t.name_en as "topicLabel"
      from l join paper_supervisors ps on ps.lecturer_id = l.id
      join catalog c on c.id = ps.catalog_id
      left join paper_attributes pa on pa.catalog_id = c.id
      left join paper_topics pt on pt.catalog_id = c.id and pt.rank = 1
      left join canon_topics t on t.id = pt.topic_id
    ),
    col as (
      select o.id, o.display_name as name, count(*)::int as shared
      from l join paper_supervisors ps on ps.lecturer_id = l.id
      join paper_supervisors ps2 on ps2.catalog_id = ps.catalog_id and ps2.lecturer_id <> l.id
      join lecturers o on o.id = ps2.lecturer_id
      group by 1, 2 order by shared desc, name limit 20
    )
    select json_build_object(
      'lecturer', (select json_build_object('id', id, 'name', display_name,
          'thesisCount', thesis_count, 'firstYear', first_year, 'lastYear', last_year) from l),
      'theses', (select coalesce(json_agg(th order by th.year desc nulls last, th.id desc), '[]') from th),
      'colleagues', (select coalesce(json_agg(col), '[]') from col)
    ) as data`);
  return (rows[0] as { data: RawProfile }).data;
}

export interface RawProfileContext {
  /** Supervised theses on the topic. */
  relevant: number[];
  similarity: number | null;
  /** 1 + real lecturers with a closer centroid; null without a similarity. */
  rank: number | null;
}

/** The same "on topic" test as Cari dosen, for one lecturer, so the numbers agree. */
export async function profileContextRaw(
  key: string,
  relevance: Exclude<Relevance, { kind: "browse" }>,
  exclude: number[],
): Promise<RawProfileContext> {
  const p = relevanceParts(relevance, sql`null::text[]`);
  const rows = await db.execute(sql`
    with q as materialized (${p.q}),
    l as materialized (select id, centroid from lecturers where name_norm = ${key}),
    mine as materialized (
      select 1 - (l.centroid <=> q.h) as sim from l, q
      where l.centroid is not null and q.h is not null
    )
    select json_build_object(
      'relevant', (select coalesce(json_agg(ps.catalog_id), '[]')
        from l join paper_supervisors ps on ps.lecturer_id = l.id
        cross join lateral (${p.thesis(sql`ps.catalog_id`)}) t where t.rel),
      'similarity', (select sim from mine),
      'rank', (select count(*) + 1 from lecturers x, q, mine
        where x.centroid is not null and x.id <> all(${intArray(exclude)})
          and x.id <> (select id from l)
          and 1 - (x.centroid <=> q.h) > mine.sim)
    ) as data`);
  const data = (rows[0] as { data: RawProfileContext }).data;
  return { ...data, rank: data.similarity === null ? null : data.rank };
}

// ── Topic label ──────────────────────────────────────────────────────

export async function loadTopic(
  id: string,
): Promise<{ id: string; label: string } | null> {
  const rows = await db.execute(
    sql`select id, name_en as label from canon_topics where id = ${id}`,
  );
  return (rows[0] as { id: string; label: string } | undefined) ?? null;
}

// ── The signed-in user's literature-review projects ──────────────────

export interface RawProjectLink {
  projectId: number;
  title: string;
  lecturerId: number;
  theses: number;
}

/**
 * Lecturers who supervised theses the user kept in a literature-review project
 * (anything not excluded). The tables belong to Literatur review (built in parallel),
 * so any error means "no projects", never a failed page.
 */
export async function loadProjectLinks(
  userId: string,
): Promise<RawProjectLink[]> {
  try {
    const rows = await db.execute(sql`
      select p.id as "projectId", p.title, ps.lecturer_id as "lecturerId",
             count(*)::int as theses
      from review_projects p
      join review_papers rp on rp.project_id = p.id
        and coalesce(rp.decision, '') <> 'exclude'
      join paper_supervisors ps on ps.catalog_id = rp.catalog_id
      where p.user_id = ${userId}
      group by 1, 2, 3
      order by p.id desc, theses desc`);
    return rows as unknown as RawProjectLink[];
  } catch (error) {
    console.error("[lecturers] project links unavailable:", error);
    return [];
  }
}
