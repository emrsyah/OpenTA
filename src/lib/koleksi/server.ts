/**
 * Koleksi data access. The DB is in ap-southeast-2 (every round trip is ~250 ms), so each
 * read and each mutation is one statement, every one scoped to the session user's rows.
 */
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { catalogType } from "@/db/schema/catalog";
import {
  catalogTypesFor,
  KIND_LABEL,
  kindOf,
  programLabel,
  programOf,
  THESIS_KINDS,
} from "@/lib/research/catalog-meta";
import { cleanTitle } from "./aggregate";
import {
  type KeyFigure,
  type KoleksiCollection,
  type KoleksiLibrary,
  type KoleksiPaper,
  LIBRARY_CAP,
  type ReviewProjectRef,
  type SavedIndex,
  type SuggestedPaper,
} from "./types";

const intArray = (ids: number[]) =>
  sql`array[${sql.join(
    [0, ...ids].map((x) => sql`${x}`),
    sql`, `,
  )}]::int[]`; // 0 never matches a row; keeps an empty list valid

const readableKind = (t: string | null) => KIND_LABEL[kindOf(t)];

function authorsOf(author: string | null): string[] {
  return author ? author.split(", ").filter(Boolean) : [];
}

// ── Literatur review availability ───────────────────────────────────

let reviewTables: { ok: boolean; at: number } | null = null;

/** review_projects / review_papers exist (built on another branch). Cached; rechecked while absent. */
export async function hasReviewTables(): Promise<boolean> {
  if (reviewTables?.ok) return true;
  if (reviewTables && Date.now() - reviewTables.at < 5 * 60_000) return false;
  const [row] = await db.execute<{ ok: boolean }>(sql`
    select to_regclass('public.review_projects') is not null
       and to_regclass('public.review_papers') is not null as ok`);
  reviewTables = { ok: !!row?.ok, at: Date.now() };
  return reviewTables.ok;
}

// ── Reads ───────────────────────────────────────────────────────────

const collectionsSql = (userId: string) => sql`
  select k.id, k.name, k.created_at as "createdAt",
         count(distinct r.catalog_id)::int as count
  from collections k
  left join saved_papers r on r.collection_id = k.id and r.user_id = ${userId}
  where k.user_id = ${userId}
  group by k.id
  order by k.created_at, k.id`;

interface PaperRow {
  catalog_id: number;
  title: string;
  author: string | null;
  publication_year: number | null;
  catalog_type: string | null;
  publisher: string | null;
  access_link: string | null;
  note: string | null;
  saved_at: string;
  cols: number[];
  methods: string[];
  figures: KeyFigure[];
  supervisors: string[];
}

function toPaper(r: PaperRow): KoleksiPaper {
  const program = programOf(r.publisher);
  return {
    catalogId: r.catalog_id,
    title: cleanTitle(r.title),
    authors: authorsOf(r.author),
    year: r.publication_year,
    kind: readableKind(r.catalog_type),
    program: program ? programLabel(program) : null,
    accessLink: r.access_link,
    note: r.note,
    savedAt: r.saved_at,
    collectionIds: r.cols ?? [],
    methods: r.methods ?? [],
    figures: r.figures ?? [],
    supervisors: r.supervisors ?? [],
  };
}

/** Everything /koleksi shows, in one statement: collections, saved papers, review projects. */
export async function getLibrary(userId: string): Promise<KoleksiLibrary> {
  const withProjects = await hasReviewTables();
  const projects = withProjects
    ? sql`(select coalesce(json_agg(x order by x.updated_at desc), '[]'::json) from (
          select p.id, p.title, p.updated_at,
                 (select count(*) from review_papers rp where rp.project_id = p.id)::int as papers
          from review_projects p where p.user_id = ${userId}) x)`
    : sql`null::json`;
  const [row] = await db.execute<{
    collections: KoleksiCollection[];
    papers: PaperRow[];
    projects: Array<ReviewProjectRef & { updated_at?: string }> | null;
  }>(sql`
    with mine as (
      select catalog_id,
             coalesce(array_agg(distinct collection_id) filter (where collection_id is not null), '{}') as cols,
             (array_agg(note order by created_at) filter (where nullif(btrim(note), '') is not null))[1] as note,
             min(created_at) as saved_at
      from saved_papers where user_id = ${userId}
      group by catalog_id
      order by min(created_at) desc
      limit ${LIBRARY_CAP + 1}
    ),
    papers as (
      select m.catalog_id, c.title, c.author, c.publication_year,
             c.catalog_type::text as catalog_type, c.publisher, c.access_link,
             m.note, m.saved_at, m.cols,
             coalesce(pa.methods, '{}') as methods,
             coalesce((
               select jsonb_agg(jsonb_build_object(
                 'metric', f->>'metric', 'display', f->>'display', 'context', f->>'context'))
               from jsonb_array_elements(pa.key_figures) f), '[]'::jsonb) as figures,
             coalesce((
               select array_agg(l.display_name order by ps.position)
               from paper_supervisors ps join lecturers l on l.id = ps.lecturer_id
               where ps.catalog_id = m.catalog_id), '{}') as supervisors
      from mine m
      join catalog c on c.id = m.catalog_id
      left join paper_attributes pa on pa.catalog_id = m.catalog_id
    )
    select (select coalesce(json_agg(k), '[]'::json) from (${collectionsSql(userId)}) k) as collections,
           (select coalesce(json_agg(p order by p.saved_at desc), '[]'::json) from papers p) as papers,
           ${projects} as projects`);

  const papers = (row?.papers ?? []).map(toPaper);
  return {
    collections: row?.collections ?? [],
    papers: papers.slice(0, LIBRARY_CAP),
    truncated: papers.length > LIBRARY_CAP,
    projects: withProjects
      ? (row?.projects ?? []).map(({ id, title, papers }) => ({
          id,
          title,
          papers,
        }))
      : null,
  };
}

/** What every "Simpan" control reads: collections + catalogId → collection ids. */
export async function getSavedIndex(userId: string): Promise<SavedIndex> {
  const [row] = await db.execute<{
    collections: KoleksiCollection[];
    saved: Record<string, number[]> | null;
  }>(sql`
    select (select coalesce(json_agg(k), '[]'::json) from (${collectionsSql(userId)}) k) as collections,
           (select json_object_agg(catalog_id, cols) from (
              select catalog_id,
                     coalesce(array_agg(distinct collection_id) filter (where collection_id is not null), '{}') as cols
              from saved_papers where user_id = ${userId} group by catalog_id) s) as saved`);
  const saved: Record<number, number[]> = {};
  for (const [id, cols] of Object.entries(row?.saved ?? {}))
    saved[Number(id)] = cols;
  return { collections: row?.collections ?? [], saved };
}

type SuggestRow = {
  id: number;
  title: string;
  author: string | null;
  publication_year: number | null;
  catalog_type: string | null;
  access_link: string | null;
  question?: string;
};

const toSuggested = (r: SuggestRow): SuggestedPaper => ({
  catalogId: r.id,
  title: cleanTitle(r.title),
  authors: authorsOf(r.author),
  year: r.publication_year,
  kind: readableKind(r.catalog_type),
  accessLink: r.access_link,
  ...(r.question ? { question: r.question } : {}),
});

const THESIS_TYPES = catalogTypesFor(THESIS_KINDS, catalogType.enumValues);

/**
 * Theses nearest to the mean embedding of a collection (or of everything saved), minus
 * what the user already saved. One statement: the centroid feeds catalog_semantic_search
 * (HNSW + iterative scan), over-fetched by the saved count so the anti-join leaves enough.
 */
export async function getSimilar(
  userId: string,
  collectionId: number | null,
  limit = 5,
): Promise<SuggestedPaper[]> {
  const scope =
    collectionId === null ? sql`true` : sql`collection_id = ${collectionId}`;
  const rows = await db.execute<SuggestRow>(sql`
    with saved as (
      select distinct catalog_id from saved_papers where user_id = ${userId}
    ),
    centroid as (
      select avg(c.embedding)::halfvec(1024) as q
      from catalog c
      where c.embedding is not null and c.id in (
        select catalog_id from saved_papers where user_id = ${userId} and ${scope})
      having count(*) > 0
    ),
    near as (
      select n.id, n.r
      from centroid,
           lateral catalog_semantic_search(
             centroid.q,
             -- Enough to skip the saved ones nearby; capped so big libraries stay cheap.
             (least((select count(*) from saved), 200) + ${limit * 3})::int,
             array[${sql.join(
               THESIS_TYPES.map((t) => sql`${t}`),
               sql`, `,
             )}]::text[]) n
    )
    select c.id, c.title, c.author, c.publication_year,
           c.catalog_type::text as catalog_type, c.access_link
    from near n join catalog c on c.id = n.id
    where n.id not in (select catalog_id from saved)
    order by n.r
    limit ${limit}`);
  return rows.map(toSuggested);
}

/**
 * Starter papers for an empty Koleksi: papers behind the user's recent Beranda answers
 * that they have not saved, at most two per question. No embedding call.
 */
export async function getStarters(
  userId: string,
  limit = 6,
): Promise<SuggestedPaper[]> {
  const rows = await db.execute<SuggestRow>(sql`
    with recent as (
      select m.id, m.question, m.created_at, m.report, m.sources
      from messages m join conversations cv on cv.id = m.conversation_id
      where cv.user_id = ${userId} and coalesce(cv.is_incognito, false) = false
        and nullif(btrim(m.question), '') is not null
        and (jsonb_typeof(m.report->'papers') = 'array' or jsonb_typeof(m.sources) = 'array')
      order by m.created_at desc
      limit 5
    ),
    picks as (
      select r.id as mid, r.question, r.created_at,
             nullif(substring(p->>'id' from '(\\d+)$'), '')::int as cid,
             coalesce((p->>'n')::int, 999) as n
      from recent r, jsonb_array_elements(
        case when jsonb_typeof(r.report->'papers') = 'array' then r.report->'papers' else '[]'::jsonb end) p
      union all
      select r.id, r.question, r.created_at,
             nullif(substring(s->>'id' from '(\\d+)$'), '')::int,
             coalesce((s->>'citation_number')::int, 999)
      from recent r, jsonb_array_elements(
        case when jsonb_typeof(r.report->'papers') <> 'array' and jsonb_typeof(r.sources) = 'array'
             then r.sources else '[]'::jsonb end) s
    ),
    fresh as (
      select distinct on (cid) * from picks
      where cid is not null
        and cid not in (select catalog_id from saved_papers where user_id = ${userId})
      order by cid, created_at desc, n
    ),
    ranked as (
      select *, row_number() over (partition by mid order by n) as k from fresh
    )
    select c.id, c.title, c.author, c.publication_year,
           c.catalog_type::text as catalog_type, c.access_link, k.question
    from ranked k join catalog c on c.id = k.cid
    where k.k <= 2
    order by k.created_at desc, k.n
    limit ${limit}`);
  return rows.map(toSuggested);
}

// ── Paper mutations ─────────────────────────────────────────────────

/** False when the collection is not the user's. */
export async function savePapers(
  userId: string,
  catalogIds: number[],
  collectionId: number | null,
): Promise<boolean> {
  if (collectionId === null) {
    // Saved without a collection: only papers with no row at all get one.
    await db.execute(sql`
      insert into saved_papers (user_id, catalog_id, collection_id)
      select ${userId}, c.id, null from catalog c
      where c.id = any(${intArray(catalogIds)})
        and not exists (select 1 from saved_papers s where s.user_id = ${userId} and s.catalog_id = c.id)
      on conflict do nothing`);
    return true;
  }
  const [row] = await db.execute<{ ok: boolean }>(sql`
    with target as (
      select id from collections where id = ${collectionId} and user_id = ${userId}
    ),
    ids as (
      select c.id from catalog c where c.id = any(${intArray(catalogIds)})
    ),
    -- A paper saved without a collection moves into this one (keeping its note and date).
    converted as (
      update saved_papers s set collection_id = (select id from target)
      where exists (select 1 from target)
        and s.user_id = ${userId} and s.collection_id is null
        and s.catalog_id in (select id from ids)
        and not exists (
          select 1 from saved_papers x
          where x.user_id = ${userId} and x.catalog_id = s.catalog_id
            and x.collection_id = (select id from target))
      returning s.catalog_id
    ),
    inserted as (
      insert into saved_papers (user_id, catalog_id, collection_id, note)
      select ${userId}, i.id, (select id from target),
             (select x.note from saved_papers x
              where x.user_id = ${userId} and x.catalog_id = i.id and nullif(btrim(x.note), '') is not null
              order by x.created_at limit 1)
      from ids i
      where exists (select 1 from target)
        and i.id not in (select catalog_id from converted)
      on conflict do nothing
      returning catalog_id
    )
    select exists (select 1 from target) as ok,
           (select count(*) from converted) + (select count(*) from inserted) as changed`);
  return !!row?.ok;
}

/**
 * `collectionId` null: unsave entirely. Otherwise take the papers out of that collection;
 * a paper in no other collection stays saved (its row becomes "no collection").
 */
export async function removePapers(
  userId: string,
  catalogIds: number[],
  collectionId: number | null,
): Promise<void> {
  if (collectionId === null) {
    await db.execute(sql`
      delete from saved_papers
      where user_id = ${userId} and catalog_id = any(${intArray(catalogIds)})`);
    return;
  }
  await db.execute(sql`
    with target_rows as (
      select id, catalog_id from saved_papers
      where user_id = ${userId} and collection_id = ${collectionId}
        and catalog_id = any(${intArray(catalogIds)})
    ),
    keep as (
      select t.id from target_rows t
      where not exists (
        select 1 from saved_papers s
        where s.user_id = ${userId} and s.catalog_id = t.catalog_id and s.id <> t.id)
    ),
    kept as (
      update saved_papers set collection_id = null
      where id in (select id from keep)
      returning id
    )
    delete from saved_papers
    where id in (select id from target_rows) and id not in (select id from keep)`);
}

/** From one collection to another. False when the target is not the user's. */
export async function movePapers(
  userId: string,
  catalogIds: number[],
  from: number,
  to: number,
): Promise<boolean> {
  if (from === to) return true;
  const [row] = await db.execute<{ ok: boolean }>(sql`
    with target as (
      select id from collections where id = ${to} and user_id = ${userId}
    ),
    src as (
      select id, catalog_id from saved_papers
      where exists (select 1 from target)
        and user_id = ${userId} and collection_id = ${from}
        and catalog_id = any(${intArray(catalogIds)})
    ),
    moved as (
      update saved_papers s set collection_id = (select id from target)
      from src
      where s.id = src.id
        and not exists (
          select 1 from saved_papers x
          where x.user_id = ${userId} and x.catalog_id = src.catalog_id
            and x.collection_id = (select id from target))
      returning s.id
    ),
    dropped as (
      -- Already in the target: the row in the source collection just goes.
      delete from saved_papers
      where id in (select id from src) and id not in (select id from moved)
      returning id
    )
    select exists (select 1 from target) as ok`);
  return !!row?.ok;
}

/** One note per paper: written to every row of it. False when the paper is not saved. */
export async function setNote(
  userId: string,
  catalogId: number,
  note: string | null,
): Promise<boolean> {
  const rows = await db.execute(sql`
    update saved_papers set note = ${note}
    where user_id = ${userId} and catalog_id = ${catalogId}
    returning id`);
  return rows.length > 0;
}

// ── Collections ─────────────────────────────────────────────────────

export async function createCollection(
  userId: string,
  name: string,
): Promise<KoleksiCollection> {
  const [row] = await db.execute<
    KoleksiCollection & Record<string, unknown>
  >(sql`
    insert into collections (user_id, name) values (${userId}, ${name})
    returning id, name, created_at as "createdAt", 0 as count`);
  return row;
}

export async function renameCollection(
  userId: string,
  id: number,
  name: string,
): Promise<boolean> {
  const rows = await db.execute(sql`
    update collections set name = ${name}, updated_at = now()
    where id = ${id} and user_id = ${userId}
    returning id`);
  return rows.length > 0;
}

/**
 * Delete a collection. Its papers stay saved: a paper that is in another collection just
 * leaves this one; a paper only here becomes "saved, no collection" (one row, never two).
 */
export async function deleteCollection(
  userId: string,
  id: number,
): Promise<boolean> {
  // One transaction: a save racing in between can't be lost to the cascade.
  return db.transaction(async (tx) => {
    await tx.execute(sql`
    with target_rows as (
      select s.id, s.catalog_id from saved_papers s
      join collections k on k.id = s.collection_id and k.user_id = ${userId}
      where s.user_id = ${userId} and s.collection_id = ${id}
    ),
    orphan as (
      select t.id from target_rows t
      where not exists (
        select 1 from saved_papers s
        where s.user_id = ${userId} and s.catalog_id = t.catalog_id and s.id <> t.id
          and (s.collection_id is distinct from ${id}))
    ),
    kept as (
      update saved_papers set collection_id = null
      where id in (select id from orphan)
      returning id
    )
    delete from saved_papers
    where id in (select id from target_rows) and id not in (select id from orphan)`);
    // Second statement so the cascade never sees the rows just moved out.
    const rows = await tx.execute(sql`
    delete from collections where id = ${id} and user_id = ${userId}
    returning id`);
    return rows.length > 0;
  });
}

// ── Literatur review ────────────────────────────────────────────────

/**
 * Copy saved papers into a review project the user owns (architecture §4: added_via =
 * 'koleksi'), after its current last rank. Papers already there are skipped.
 * Returns null when the project is not the user's (or reviews are unavailable).
 */
export async function addToReviewProject(
  userId: string,
  projectId: number,
  catalogIds: number[],
): Promise<{ added: number } | null> {
  if (!(await hasReviewTables())) return null;
  const [row] = await db.execute<{ ok: boolean; added: number }>(sql`
    with p as (
      select id from review_projects where id = ${projectId} and user_id = ${userId}
    ),
    base as (
      select coalesce(max(rank), 0) as m from review_papers where project_id = ${projectId}
    ),
    src as (
      select u.id as catalog_id, u.ord
      from unnest(${intArray(catalogIds)}) with ordinality as u(id, ord)
      where u.id <> 0
        and exists (select 1 from saved_papers s where s.user_id = ${userId} and s.catalog_id = u.id)
    ),
    ins as (
      insert into review_papers (project_id, catalog_id, added_via, rank)
      select (select id from p), s.catalog_id, 'koleksi',
             (select m from base) + row_number() over (order by s.ord)::int
      from src s
      where exists (select 1 from p)
      on conflict (project_id, catalog_id) do nothing
      returning catalog_id
    ),
    touched as (
      update review_projects set updated_at = now()
      where id in (select id from p) and exists (select 1 from ins)
      returning id
    )
    select exists (select 1 from p) as ok, (select count(*) from ins)::int as added`);
  return row?.ok ? { added: Number(row.added) } : null;
}
