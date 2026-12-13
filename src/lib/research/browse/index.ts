/**
 * Jelajah katalog: one page of results with facets, insight and reasons. Server-only.
 *
 * Round trips (the DB is in ap-southeast-2, so each one counts):
 * - with a query: search() (one statement) + one statement for attributes, topics,
 *   matched words and set-wide aggregates; a third only for "Tanpa hasil";
 * - without a query: one statement for everything.
 */
import { and, type SQL, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db } from "@/db";
import { parseEditorField } from "@/lib/lecturer-utils";
import {
  KIND_LABEL,
  kindOf,
  programLabel,
  programOf,
  THESIS_KINDS,
} from "../catalog-meta";
import { loadPrograms, loadThesisYears, type Program } from "../programs";
import { normaliseMethod } from "../report/build";
import { filterConditions, search } from "../search";
import { keywordTerms } from "../stopwords";
import { splitTitle, thesisAuthors } from "../title";
import type { SearchFilters, WorkKind } from "../types";
import { gapReason } from "./gap";
import { BOUNDED_METRICS, type MetricRow, mostReported } from "./metrics";
import {
  activeFilters,
  type BrowseState,
  isDefaultKinds,
  PAGE_SIZE,
} from "./params";
import type {
  BrowseData,
  BrowseFacets,
  BrowseInsight,
  BrowseItem,
  FacetOption,
  GapData,
  GapLoosen,
  KeyFigure,
  YearCount,
} from "./types";
import { splitTerms, whyReasons } from "./why";

// ── SQL helpers ──────────────────────────────────────────────────────

export function intArray(ids: number[]): SQL {
  if (!ids.length) return sql`array[]::int[]`;
  return sql`array[${sql.join(
    ids.map((x) => sql`${x}`),
    sql`, `,
  )}]::int[]`;
}

export function textArray(values: string[]): SQL {
  if (!values.length) return sql`array[]::text[]`;
  return sql`array[${sql.join(
    values.map((x) => sql`${x}`),
    sql`, `,
  )}]::text[]`;
}

const BOUNDED_SQL = textArray(BOUNDED_METRICS);
const TSV = sql.raw("search_tsv");

function where(parts: SQL[]): SQL {
  return parts.length ? (and(...parts) as SQL) : sql`true`;
}

/** Every query word must appear (the search's own stemming). */
const allWords = (terms: string[]) =>
  sql`plainto_tsquery('indonesian', ${terms.join(" ")})`;
/** Any query word appears (same OR form as the search's keyword arm). */
const anyWord = (terms: string[]) =>
  sql`to_tsquery('indonesian', replace(plainto_tsquery('indonesian', ${terms.join(" ")})::text, ' & ', ' | '))`;

// ── Labels ───────────────────────────────────────────────────────────

/** Mirrors RESEARCH_TYPE_LABEL in report/build.ts (not exported there). */
export const RESEARCH_TYPE_LABEL: Record<string, string> = {
  eksperimen: "Eksperimen",
  pengembangan_sistem: "Pengembangan sistem",
  studi_kasus: "Studi kasus",
  kuantitatif_survei: "Survei kuantitatif",
  kualitatif: "Kualitatif",
  tinjauan_pustaka: "Tinjauan pustaka",
  perancangan_desain: "Perancangan desain",
  lainnya: "Lainnya",
};

// ── Filters ──────────────────────────────────────────────────────────

/** URL state → search filters. Unknown programme keys match nothing, never everything. */
export function toFilters(
  state: Pick<
    BrowseState,
    "kinds" | "yearFrom" | "yearTo" | "programs" | "supervisor"
  > & { online?: boolean },
  programs: Program[],
): SearchFilters {
  const f: SearchFilters = { kinds: state.kinds };
  if (state.online) f.hasLink = true;
  if (state.yearFrom) f.yearFrom = state.yearFrom;
  if (state.yearTo) f.yearTo = state.yearTo;
  if (state.supervisor) f.supervisor = state.supervisor;
  if (state.programs.length) {
    const byKey = new Map(programs.map((p) => [p.value, p]));
    const publishers = state.programs.flatMap(
      (k) => byKey.get(k)?.publishers ?? [],
    );
    if (publishers.length) f.publishers = publishers;
    else f.ids = [];
  }
  return f;
}

// ── Rows from SQL ────────────────────────────────────────────────────

interface AttrRow {
  id: number;
  has_attr: boolean;
  figures: KeyFigure[] | null;
  findings: string | null;
  methods: string[] | null;
  topic_id: string | null;
  topic: string | null;
  title_terms?: string[] | null;
  any_terms?: string[] | null;
}

interface CatalogRow extends AttrRow {
  title: string;
  author: string | null;
  editor: string | null;
  publisher: string | null;
  access_link: string | null;
  year: number | null;
  catalog_type: string | null;
  abstract: string | null;
}

const ATTR_COLUMNS = sql`
  pa.catalog_id is not null as has_attr,
  pa.key_figures as figures, pa.findings, pa.methods,
  tp.topic_id, tp.name as topic`;

const TOPIC_JOIN = sql`
  left join paper_attributes pa on pa.catalog_id = c.id
  left join lateral (
    select pt.topic_id, t.name_en as name
    from paper_topics pt join canon_topics t on t.id = pt.topic_id
    where pt.catalog_id = c.id
    order by pt.rank limit 1
  ) tp on true`;

/** Set-wide aggregates over the ids in CTE `s(id)`. */
const SET_AGGREGATES = sql`
  (select count(*)::int from s join paper_attributes pa on pa.catalog_id = s.id) as base,
  (select coalesce(json_agg(x), '[]') from (
     select min(trim(m)) as label, count(distinct pa.catalog_id)::int as n
     from s join paper_attributes pa on pa.catalog_id = s.id, unnest(pa.methods) m
     where trim(m) <> ''
     group by lower(trim(m)) order by 2 desc limit 60) x) as methods,
  (select coalesce(json_agg(x), '[]') from (
     select pa.research_type as t, count(*)::int as n
     from s join paper_attributes pa on pa.catalog_id = s.id group by 1) x) as types,
  (select coalesce(json_agg(x), '[]') from (
     select pa.catalog_id as i, f->>'metric' as m, (f->>'value')::float8 as v, f->>'display' as d
     from s join paper_attributes pa on pa.catalog_id = s.id,
          jsonb_array_elements(pa.key_figures) f
     where f->>'metric' = any (${BOUNDED_SQL})) x) as metric_rows`;

interface AggregateRow {
  base: number;
  /** Papers per spelling (case-insensitive), most used first. */
  methods: Array<{ label: string; n: number }>;
  types: Array<{ t: string; n: number }>;
  metric_rows: Array<{ i: number; m: string; v: number; d: string }>;
}

/**
 * Set-wide insight. Method spellings are grouped in SQL (so a 20k-row set does not ship
 * every paper's list), then merged by the report's aliases ("SVM", "Support Vector
 * Machine"). A paper naming two spellings of one method is counted under both; the
 * enrichment rarely does that.
 */
function insightOf(agg: AggregateRow, years: YearCount[]): BrowseInsight {
  const counts = new Map<string, { label: string; count: number }>();
  for (const { label, n } of agg.methods) {
    const m = normaliseMethod(label);
    if (!m) continue;
    const entry = counts.get(m.key);
    if (entry) entry.count += n;
    else counts.set(m.key, { label: m.label, count: n });
  }
  const rows: MetricRow[] = agg.metric_rows.map((r) => ({
    paperId: r.i,
    metric: r.m,
    value: Number(r.v),
    display: r.d,
  }));
  return {
    years,
    methods: [...counts.values()]
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, 4),
    base: agg.base,
    metric: mostReported(rows),
    researchTypes: agg.types
      .map((t) => ({
        label: RESEARCH_TYPE_LABEL[t.t] ?? t.t,
        count: t.n,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3),
  };
}

function figuresOf(row: AttrRow | undefined): KeyFigure[] {
  return (row?.figures ?? []).filter(
    (f) => f && typeof f.display === "string" && typeof f.quote === "string",
  );
}

function baseItem(
  c: {
    id: number;
    title: string;
    authors: string[];
    year: number | null;
    kind: WorkKind;
    program: string | null;
    supervisors: string[];
    accessLink: string | null;
    abstract: string | null;
  },
  attr: AttrRow | undefined,
  why: string[],
): BrowseItem {
  return {
    ...c,
    title: splitTitle(c.title).title,
    authors: thesisAuthors(c.authors.join(", ")),
    kindLabel: KIND_LABEL[c.kind],
    hasAttributes: !!attr?.has_attr,
    figures: figuresOf(attr),
    findings: attr?.findings ?? null,
    methods: attr?.methods ?? [],
    topic:
      attr?.topic_id && attr.topic
        ? { id: attr.topic_id, name: attr.topic }
        : null,
    why,
  };
}

function itemFromCatalogRow(r: CatalogRow, why: string[] = []): BrowseItem {
  const program = programOf(r.publisher);
  return baseItem(
    {
      id: r.id,
      title: r.title,
      authors: r.author ? r.author.split(", ").filter(Boolean) : [],
      year: r.year,
      kind: kindOf(r.catalog_type),
      program: program ? programLabel(program) : null,
      supervisors: parseEditorField(r.editor),
      accessLink: r.access_link,
      abstract: r.abstract,
    },
    r,
    why,
  );
}

// ── Facets ───────────────────────────────────────────────────────────

function kindFacet(
  counts: Map<WorkKind, number>,
  selected: WorkKind[],
): FacetOption[] {
  return THESIS_KINDS.map((k) => ({
    value: k,
    label: KIND_LABEL[k],
    count: counts.get(k) ?? (selected.includes(k) ? 0 : null),
  }));
}

function programFacet(
  publisherCounts: Array<{ publisher: string; count: number }>,
  selected: string[],
  programs: Program[],
): FacetOption[] {
  const byKey = new Map<string, FacetOption>();
  for (const { publisher, count } of publisherCounts) {
    const p = programOf(publisher);
    if (!p) continue;
    const entry = byKey.get(p.key);
    if (entry) entry.count = (entry.count ?? 0) + count;
    else byKey.set(p.key, { value: p.key, label: programLabel(p), count });
  }
  const labels = new Map(programs.map((p) => [p.value, p.label]));
  for (const key of selected) {
    if (!byKey.has(key))
      byKey.set(key, { value: key, label: labels.get(key) ?? key, count: 0 });
  }
  // The counts are taken with the programme filter on, so once one is picked the others
  // would vanish; keep them selectable (no count) so the filter can be widened.
  if (selected.length) {
    for (const p of programs) {
      if (!byKey.has(p.value))
        byKey.set(p.value, { value: p.value, label: p.label, count: null });
    }
  }
  return [...byKey.values()].sort(
    (a, b) =>
      Number(selected.includes(b.value)) - Number(selected.includes(a.value)) ||
      (b.count ?? 0) - (a.count ?? 0) ||
      a.label.localeCompare(b.label, "id"),
  );
}

function supervisorFacet(
  counts: Array<{ name: string; count: number }>,
  selected: string | null,
): FacetOption[] {
  const out: FacetOption[] = counts.map((c) => ({
    value: c.name,
    label: c.name,
    count: c.count,
  }));
  if (
    selected &&
    !out.some((o) => o.value.toLowerCase() === selected.toLowerCase())
  ) {
    out.unshift({ value: selected, label: selected, count: null });
  }
  return out;
}

// ── Browse without a query ───────────────────────────────────────────

async function browseFilterOnly(
  state: BrowseState,
  filters: SearchFilters,
  programs: Program[],
  yearRange: [number, number] | null,
): Promise<BrowseData> {
  const offset = (state.page - 1) * PAGE_SIZE;
  const filter = where(filterConditions(filters));
  const order =
    state.sort === "terlama"
      ? sql`y asc nulls last, id asc`
      : sql`y desc nulls last, id desc`;
  const [row] = (await db.execute(sql`
    with base as (
      select id, catalog_type::text as ct, publication_year as y, publisher
      from catalog where ${filter}
    ),
    s as (select id from base),
    page as (
      select id, row_number() over (order by ${order}) as ord
      from base order by ${order}
      limit ${PAGE_SIZE} offset ${offset}
    )
    select
      (select count(*)::int from base) as total,
      (select coalesce(json_agg(x), '[]') from (
         select ct, count(*)::int as n from base group by ct) x) as kinds,
      (select coalesce(json_agg(x order by x.year), '[]') from (
         select y as year, count(*)::int as count from base
         where y is not null group by y) x) as years,
      (select coalesce(json_agg(x), '[]') from (
         select publisher, count(*)::int as count from base
         where publisher is not null group by 1 order by 2 desc limit 80) x) as publishers,
      (select coalesce(json_agg(x), '[]') from (
         select l.display_name as name, count(*)::int as count
         from base b
         join paper_supervisors ps on ps.catalog_id = b.id
         join lecturers l on l.id = ps.lecturer_id
         group by 1 order by 2 desc, 1 limit 30) x) as supervisors,
      (select coalesce(json_agg(r order by r.ord), '[]') from (
         select p.ord, c.id, c.title, c.author, c.editor, c.publisher,
                c.access_link, c.publication_year as year,
                c.catalog_type::text as catalog_type, c.abstract,
                ${ATTR_COLUMNS}
         from page p join catalog c on c.id = p.id
         ${TOPIC_JOIN}) r) as items,
      ${SET_AGGREGATES}
  `)) as unknown as Array<
    AggregateRow & {
      total: number;
      kinds: Array<{ ct: string; n: number }>;
      years: YearCount[];
      publishers: Array<{ publisher: string; count: number }>;
      supervisors: Array<{ name: string; count: number }>;
      items: CatalogRow[];
    }
  >;

  const kindCounts = new Map<WorkKind, number>();
  for (const k of row.kinds) {
    const kind = kindOf(k.ct);
    kindCounts.set(kind, (kindCounts.get(kind) ?? 0) + k.n);
  }
  const facets: BrowseFacets = {
    kinds: kindFacet(kindCounts, state.kinds),
    years: row.years,
    programs: programFacet(row.publishers, state.programs, programs),
    supervisors: supervisorFacet(row.supervisors, state.supervisor),
    yearRange,
  };
  return {
    state,
    mode: "filter",
    total: row.total,
    items: row.items.map((r) => itemFromCatalogRow(r)),
    facets,
    insight: row.total ? insightOf(row, row.years) : null,
    gap: null,
  };
}

// ── Browse with a query ──────────────────────────────────────────────

async function browseQuery(
  state: BrowseState,
  filters: SearchFilters,
  programs: Program[],
  yearRange: [number, number] | null,
): Promise<BrowseData> {
  const terms = [...new Set(keywordTerms(state.q))];
  const res = await search({
    query: state.q,
    filters,
    limit: PAGE_SIZE,
    offset: (state.page - 1) * PAGE_SIZE,
    withFacets: true,
    order:
      state.sort === "terbaru"
        ? "newest"
        : state.sort === "terlama"
          ? "oldest"
          : "relevance",
  });
  const candidateIds = res.candidateIds ?? [];
  const pageIds = res.items.map((c) => c.id);

  const [row] = (await db.execute(sql`
    with page as (
      select id, ord from unnest(${intArray(pageIds)}) with ordinality as p(id, ord)
    ),
    s as (select distinct id from unnest(${intArray(candidateIds)}) as c(id))
    select
      (select coalesce(json_agg(r), '[]') from (
         select c.id, ${ATTR_COLUMNS},
           array(select t from unnest(${textArray(terms)}) t
                 where to_tsvector('indonesian', c.title) @@ plainto_tsquery('indonesian', t)) as title_terms,
           array(select t from unnest(${textArray(terms)}) t
                 where c.search_tsv @@ plainto_tsquery('indonesian', t)) as any_terms
         from page p join catalog c on c.id = p.id
         ${TOPIC_JOIN}) r) as items,
      (select coalesce(json_object_agg(x.id, x.n), '{}') from (
         select pt.topic_id as id, count(*)::int as n
         from s join paper_topics pt on pt.catalog_id = s.id and pt.rank = 1
         group by 1) x) as topic_counts,
      ${
        terms.length
          ? sql`(select count(*)::int from catalog
                 where ${where(filterConditions(filters))} and ${TSV} @@ ${allWords(terms)})`
          : sql`null::int`
      } as all_terms,
      ${SET_AGGREGATES}
  `)) as unknown as Array<
    AggregateRow & {
      items: AttrRow[];
      topic_counts: Record<string, number>;
      all_terms: number | null;
    }
  >;

  const attrs = new Map(row.items.map((r) => [r.id, r]));
  const programFilter =
    state.programs.length === 1
      ? (programs.find((p) => p.value === state.programs[0])?.label ?? null)
      : null;
  const items = res.items.map((c) => {
    const a = attrs.get(c.id);
    const { titleTerms, bodyTerms } = splitTerms(
      terms,
      a?.title_terms ?? [],
      a?.any_terms ?? [],
    );
    const topicCount = a?.topic_id ? (row.topic_counts[a.topic_id] ?? 0) : 0;
    const why = whyReasons(state.q, {
      matchedBy: c.matchedBy,
      titleTerms,
      bodyTerms,
      topic:
        a?.topic_id && a.topic
          ? { name: a.topic, others: Math.max(0, topicCount - 1) }
          : null,
      supervisor: state.supervisor,
      program: programFilter,
    });
    return baseItem(
      {
        id: c.id,
        title: c.title,
        authors: c.authors,
        year: c.year,
        kind: c.kind,
        program: c.program ? programLabel(c.program) : null,
        supervisors: c.supervisors,
        accessLink: c.accessLink,
        abstract: c.abstract,
      },
      a,
      why,
    );
  });

  const f = res.facets;
  const years = f?.years.map((y) => ({
    year: Number(y.value),
    count: y.count,
  }));
  const facets: BrowseFacets = {
    kinds: kindFacet(
      new Map((f?.kinds ?? []).map((k) => [k.value as WorkKind, k.count])),
      state.kinds,
    ),
    years: years ?? [],
    programs: programFacet(
      (f?.programs ?? []).map((p) => ({ publisher: p.value, count: p.count })),
      state.programs,
      programs,
    ),
    supervisors: supervisorFacet(
      (f?.supervisors ?? []).map((s) => ({ name: s.value, count: s.count })),
      state.supervisor,
    ),
    yearRange,
  };

  const reason = gapReason({
    total: res.total,
    terms,
    allTermsCount: row.all_terms,
    showAll: state.showAll,
  });
  const gap = reason
    ? await gapOf(state, reason, terms, filters, programs, {
        items,
        candidateIds,
        total: res.total,
        yearRange,
      })
    : null;

  return {
    state,
    mode: res.mode,
    total: res.total,
    items,
    facets,
    insight: res.total ? insightOf(row, years ?? []) : null,
    gap,
  };
}

// ── Tanpa hasil ──────────────────────────────────────────────────────

/** The query without one word (case-insensitive, whole word), tidied. */
export function dropWord(query: string, word: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return query
    .replace(
      new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, "giu"),
      "$1",
    )
    .replace(/\s+/g, " ")
    .trim();
}

async function gapOf(
  state: BrowseState,
  reason: GapData["reason"],
  terms: string[],
  filters: SearchFilters,
  programs: Program[],
  found: {
    items: BrowseItem[];
    candidateIds: number[];
    total: number;
    yearRange: [number, number] | null;
  },
): Promise<GapData> {
  // Nothing passed the filters: look for the closest theses without them.
  let nearest = found.items.slice(0, 3);
  let nearestIds = found.candidateIds.slice(0, 20);
  /** Filters case: every result the query finds without filters. */
  let openIds: number[] = [];
  if (reason === "filters") {
    const open = await search({
      query: state.q,
      filters: { kinds: [...THESIS_KINDS] },
      limit: 3,
      withFacets: true,
    });
    nearest = open.items.map((c) =>
      baseItem(
        {
          id: c.id,
          title: c.title,
          authors: c.authors,
          year: c.year,
          kind: c.kind,
          program: c.program ? programLabel(c.program) : null,
          supervisors: c.supervisors,
          accessLink: c.accessLink,
          abstract: c.abstract,
        },
        undefined,
        [],
      ),
    );
    openIds = open.candidateIds ?? [];
    nearestIds = openIds.slice(0, 20);
  }

  // Ways to loosen: drop one filter, all filters, or one word. Keyword gap: each is
  // counted as theses mentioning every remaining word. Filters case: as the results the
  // query finds without filters that pass the loosened filters (what the click shows).
  const variants: Array<{
    label: string;
    patch: Partial<BrowseState>;
    filters: SearchFilters;
    terms: string[];
  }> = [];
  const withState = (patch: Partial<BrowseState>) =>
    toFilters({ ...state, ...patch }, programs);
  if (!isDefaultKinds(state.kinds)) {
    const patch = { kinds: [...THESIS_KINDS] };
    variants.push({
      label: "Semua jenis TA",
      patch,
      filters: withState(patch),
      terms,
    });
  }
  if (state.yearFrom || state.yearTo) {
    const patch = { yearFrom: null, yearTo: null };
    variants.push({
      label: "Semua tahun",
      patch,
      filters: withState(patch),
      terms,
    });
  }
  if (state.programs.length) {
    const patch = { programs: [] };
    variants.push({
      label: "Semua program studi",
      patch,
      filters: withState(patch),
      terms,
    });
  }
  if (state.supervisor) {
    const patch = { supervisor: null };
    variants.push({
      label: `Tanpa dosen ${state.supervisor}`,
      patch,
      filters: withState(patch),
      terms,
    });
  }
  if (state.online) {
    const patch = { online: false };
    variants.push({
      label: "Termasuk yang tidak bisa dibuka online",
      patch,
      filters: withState(patch),
      terms,
    });
  }
  if (variants.length > 1) {
    const patch = {
      kinds: [...THESIS_KINDS],
      yearFrom: null,
      yearTo: null,
      programs: [],
      supervisor: null,
      online: false,
    };
    variants.push({
      label: "Tanpa semua filter",
      patch,
      filters: withState(patch),
      terms,
    });
  }
  if (reason === "keywords" && terms.length > 1) {
    for (const t of terms) {
      const q = dropWord(state.q, t);
      if (!q) continue;
      variants.push({
        label: `Tanpa kata “${t}”`,
        patch: { q },
        filters,
        terms: terms.filter((x) => x !== t),
      });
    }
  }

  const filter = where(filterConditions(filters));
  const since = found.yearRange ? found.yearRange[1] - 2 : null;
  const [row] = (await db.execute(sql`
    select
      (select coalesce(json_agg(x order by x.ord), '[]') from (
         select t.ord, t.term, (select count(*)::int from catalog
           where ${filter} and ${TSV} @@ plainto_tsquery('indonesian', t.term)) as count
         from unnest(${textArray(terms)}) with ordinality as t(term, ord)) x) as terms,
      ${
        terms.length
          ? sql`(select count(*)::int from catalog where ${filter} and ${TSV} @@ ${allWords(terms)})`
          : sql`0`
      } as all_count,
      (select coalesce(json_agg(x order by x.year), '[]') from (
         select publication_year as year, count(*)::int as count from catalog
         where ${filter} and publication_year is not null
           and ${terms.length ? sql`${TSV} @@ ${anyWord(terms)}` : sql`false`}
         group by 1) x) as any_years,
      ${
        terms.length
          ? sql`(select count(*)::int from catalog where ${filter} and ${TSV} @@ ${anyWord(terms)})`
          : sql`0`
      } as any_count,
      (select count(distinct ps.lecturer_id)::int from paper_supervisors ps
       where ps.catalog_id = any (${intArray(nearestIds)})) as supervisor_count,
      json_build_array(${
        variants.length
          ? sql.join(
              variants.map((v) =>
                reason === "filters"
                  ? sql`(select count(*)::int from catalog
                         where id = any (${intArray(openIds)})
                           and ${where(filterConditions(v.filters))})`
                  : v.terms.length
                    ? sql`(select count(*)::int from catalog
                           where ${where(filterConditions(v.filters))} and ${TSV} @@ ${allWords(v.terms)})`
                    : sql`0`,
              ),
              sql`, `,
            )
          : sql``
      }) as loosen,
      (select coalesce(json_agg(x), '[]') from (
         select l.display_name as name, count(*)::int as count, l.thesis_count as total
         from paper_supervisors ps join lecturers l on l.id = ps.lecturer_id
         where ps.catalog_id = any (${intArray(nearestIds)})
         group by l.id order by 2 desc, l.thesis_count desc limit 4) x) as supervisors
  `)) as unknown as Array<{
    terms: Array<{ term: string; count: number }>;
    all_count: number;
    any_years: YearCount[];
    any_count: number;
    supervisor_count: number;
    loosen: number[];
    supervisors: Array<{ name: string; count: number; total: number }>;
  }>;

  const loosen: GapLoosen[] = variants
    .map((v, i) => ({
      label: v.label,
      patch: v.patch,
      count: row.loosen[i] ?? 0,
    }))
    .filter((v) => v.count > 0)
    .sort((a, b) => b.count - a.count);

  return {
    reason,
    terms: row.terms.map((t) => ({ term: t.term, count: t.count })),
    allCount: row.all_count,
    anyCount: row.any_count,
    anyRecent:
      since !== null
        ? {
            since,
            count: row.any_years
              .filter((y) => y.year >= since)
              .reduce((n, y) => n + y.count, 0),
          }
        : null,
    anyYears: row.any_years,
    loosen,
    nearest,
    supervisors: row.supervisors,
    supervisorCount: row.supervisor_count,
    similarCount: found.total,
  };
}

// ── Entry point ──────────────────────────────────────────────────────

/**
 * Every state's answer is the same for every student and the catalog changes rarely, so
 * answers are kept in Next's data cache, which outlives a serverless instance: a link or a
 * page someone opened in the last hour comes back without touching the database. The
 * arguments are part of the key; bump the key part when BrowseData's shape changes.
 */
const browseShared = unstable_cache(browseUncached, ["jelajah-browse-v1"], {
  revalidate: 60 * 60,
  tags: ["catalog"],
});

/** The landing state (no query, no filter, page 1) aggregates the whole catalog. */
const LANDING_TTL_MS = 10 * 60 * 1000;
let landing: { at: number; data: Promise<BrowseData> } | null = null;

export async function browseCatalog(state: BrowseState): Promise<BrowseData> {
  if (!state.q && state.page === 1 && activeFilters(state) === 0) {
    if (!landing || Date.now() - landing.at > LANDING_TTL_MS) {
      const data = browseShared(state);
      landing = { at: Date.now(), data };
      data.catch(() => {
        landing = null;
      });
    }
    return { ...(await landing.data), state };
  }
  return browseShared(state);
}

async function browseUncached(state: BrowseState): Promise<BrowseData> {
  const [programs, yearRange] = await Promise.all([
    loadPrograms(),
    loadThesisYears(),
  ]);
  const filters = toFilters(state, programs);
  const data = await (state.q
    ? browseQuery(state, filters, programs, yearRange)
    : browseFilterOnly(state, filters, programs, yearRange));
  return { ...data, scope: filters };
}
