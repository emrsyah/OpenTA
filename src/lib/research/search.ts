/**
 * Hybrid catalog search: semantic (Voyage embedding, halfvec HNSW) + keyword
 * (weighted Indonesian full-text), fused with reciprocal rank fusion (RRF),
 * with structured filters applied inside both arms.
 *
 * Indexes: catalog_embedding_halfvec_idx (scripts/apply-search-indexes.ts) and
 * catalog_search_tsv_col_idx on the stored search_tsv column (scripts/add-search-tsv.ts).
 */
import {
  and,
  asc,
  desc,
  gte,
  ilike,
  inArray,
  isNotNull,
  lte,
  type SQL,
  sql,
} from "drizzle-orm";
import { db } from "@/db";
import { catalog, catalogType } from "@/db/schema/catalog";
import { parseEditorField } from "@/lib/lecturer-utils";
import { embedQuery, isVoyageConfigured } from "@/lib/voyage";
import {
  catalogTypesFor,
  KIND_LABEL,
  kindOf,
  programLabel,
  programOf,
} from "./catalog-meta";
import { keywordTerms } from "./stopwords";
import { displayTitle, thesisAuthors } from "./title";
import type {
  FacetBucket,
  PaperCard,
  SearchFacets,
  SearchFilters,
  SearchInput,
  SearchOrder,
  SearchResult,
  WorkKind,
} from "./types";

/** Rows taken from each arm before fusion. */
const CANDIDATES = 100;
/** RRF constant: the usual 60 keeps one arm's top hit from dominating. */
const RRF_K = 60;

const TSV = sql.raw("search_tsv");

interface Row {
  id: number;
  title: string;
  author: string | null;
  editor: string | null;
  publisher: string | null;
  subject: string | null;
  abstract: string | null;
  access_link: string | null;
  publication_year: number | null;
  catalog_type: string | null;
  score: number;
  in_vec: boolean;
  in_fts: boolean;
}

function escapeLike(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

/**
 * OR-ed tsquery over the query's meaningful words (stopwords removed first):
 * rows sharing any word match, and the rank sorts by how many and where.
 */
function anyWordQuery(text: string) {
  return sql`to_tsquery('indonesian', replace(plainto_tsquery('indonesian', ${text})::text, ' & ', ' | '))`;
}

/** WHERE parts for structured filters (also used by Jelajah's own aggregate queries). */
export function filterConditions(f: SearchFilters = {}): SQL[] {
  const where: SQL[] = [];
  if (f.kinds?.length) {
    where.push(
      inArray(
        sql`${catalog.catalogType}::text`,
        catalogTypesFor(f.kinds, catalogType.enumValues),
      ),
    );
  }
  if (f.yearFrom) where.push(gte(catalog.publicationYear, f.yearFrom));
  if (f.yearTo) where.push(lte(catalog.publicationYear, f.yearTo));
  if (f.publishers?.length)
    where.push(inArray(catalog.publisher, f.publishers));
  if (f.supervisor?.trim())
    where.push(ilike(catalog.editor, `%${escapeLike(f.supervisor.trim())}%`));
  if (f.ids) where.push(f.ids.length ? inArray(catalog.id, f.ids) : sql`false`);
  if (f.hasLink) where.push(isNotNull(catalog.accessLink));
  for (const term of f.mustMention ?? []) {
    if (term.trim())
      where.push(sql`${TSV} @@ plainto_tsquery('indonesian', ${term.trim()})`);
  }
  return where;
}

function toCard(r: Row): PaperCard {
  const matchedBy: PaperCard["matchedBy"] = [];
  if (r.in_vec) matchedBy.push("semantic");
  if (r.in_fts) matchedBy.push("keyword");
  return {
    id: r.id,
    title: displayTitle(r.title),
    authors: thesisAuthors(r.author),
    year: r.publication_year,
    catalogType: r.catalog_type,
    kind: kindOf(r.catalog_type),
    program: programOf(r.publisher),
    supervisors: parseEditorField(r.editor),
    subject: r.subject,
    abstract: r.abstract,
    accessLink: r.access_link,
    score: Number(r.score),
    matchedBy,
  };
}

function bucketize(
  values: Array<[string, string]>,
  limit?: number,
): FacetBucket[] {
  const map = new Map<string, FacetBucket>();
  for (const [value, label] of values) {
    const b = map.get(value);
    if (b) b.count++;
    else map.set(value, { value, label, count: 1 });
  }
  const out = [...map.values()].sort(
    (a, b) => b.count - a.count || a.label.localeCompare(b.label),
  );
  return limit ? out.slice(0, limit) : out;
}

/** Facets over the candidate set (what the user is looking at, not the whole catalog). */
function facetsOf(cards: PaperCard[]): SearchFacets {
  return {
    kinds: bucketize(
      cards.map((c) => [c.kind, KIND_LABEL[c.kind as WorkKind]]),
    ),
    years: bucketize(
      cards.filter((c) => c.year).map((c) => [String(c.year), String(c.year)]),
    ).sort((a, b) => Number(a.value) - Number(b.value)),
    programs: bucketize(
      cards.flatMap((c) =>
        c.program
          ? [[c.program.raw, programLabel(c.program)] as [string, string]]
          : [],
      ),
      30,
    ),
    supervisors: bucketize(
      cards.flatMap((c) =>
        c.supervisors.map((s) => [s, s] as [string, string]),
      ),
      30,
    ),
  };
}

async function hybridRows(
  query: string,
  where: SQL[],
  filters: SearchFilters | undefined,
  embedding: number[] | null,
  /** 1-based ranks whose abstract is sent; null sends none. The rest only feed total/facets. */
  abstractRanks: { from: number; to: number } | null,
  /** Order of the candidate set; ranks (and the abstract window) follow it. */
  order: SearchOrder = "relevance",
): Promise<Row[]> {
  const filter = where.length ? and(...where) : sql`true`;
  const terms = keywordTerms(query);
  const fts = sql`
    select id, row_number() over (order by ts_rank_cd(${TSV}, q, 32) desc, publication_year desc nulls last) as r
    from ${catalog}, ${anyWordQuery(terms.join(" "))} q
    where ${terms.length ? sql`true` : sql`false`} and ${TSV} @@ q and ${filter}
    order by ts_rank_cd(${TSV}, q, 32) desc, publication_year desc nulls last
    limit ${CANDIDATES}`;

  let fused: SQL;
  if (embedding) {
    // One statement: the function carries hnsw.ef_search / iterative_scan itself
    // (scripts/add-semantic-search-fn.ts), so no BEGIN / SET LOCAL / COMMIT round trips.
    fused = sql`
        with vec as (
          select id, r from catalog_semantic_search(${semanticArgs(embedding, filters)})
        ),
        fts as (${fts}),
        fused as (
          select id,
                 sum(1.0 / (${RRF_K} + r)) as score,
                 bool_or(src = 'v') as in_vec,
                 bool_or(src = 'f') as in_fts
          from (select id, r, 'v' as src from vec union all select id, r, 'f' from fts) u
          group by id
        )`;
  } else {
    fused = sql`
        with fts as (${fts}),
        fused as (select id, 1.0 / (${RRF_K} + r) as score, false as in_vec, true as in_fts from fts)`;
  }
  const rows = await db.execute(sql`
      ${fused}
      , ranked as (
        select f.*, c.publication_year as year,
               row_number() over (order by ${
                 order === "newest"
                   ? sql`c.publication_year desc nulls last, f.score desc`
                   : order === "oldest"
                     ? sql`c.publication_year asc nulls last, f.score desc`
                     : sql`f.score desc, c.publication_year desc nulls last`
               }) as rank
        from fused f join ${catalog} c on c.id = f.id
      )
      select c.id, c.title, c.author, c.editor, c.publisher, c.subject,
             ${
               abstractRanks
                 ? sql`case when k.rank between ${abstractRanks.from} and ${abstractRanks.to} then c.abstract end`
                 : sql`null::text`
             } as abstract,
             c.access_link, c.publication_year, c.catalog_type::text as catalog_type,
             k.score, k.in_vec, k.in_fts
      from ranked k join ${catalog} c on c.id = k.id
      order by k.rank`);
  return rows as unknown as Row[];
}

function textArray(values: string[] | undefined) {
  const v = values?.filter(Boolean) ?? [];
  if (!v.length) return sql`null::text[]`;
  return sql`array[${sql.join(
    v.map((x) => sql`${x}`),
    sql`, `,
  )}]::text[]`;
}

/** Arguments for catalog_semantic_search(); semantics mirror filterConditions(). */
function semanticArgs(embedding: number[], f: SearchFilters = {}) {
  const types = f.kinds?.length
    ? catalogTypesFor(f.kinds, catalogType.enumValues)
    : undefined;
  const ids =
    f.ids === undefined
      ? sql`null::int[]`
      : sql`array[${sql.join(
          [0, ...f.ids].map((x) => sql`${x}`),
          sql`, `,
        )}]::int[]`; // 0 never matches; keeps an empty list meaning "nothing"
  const must = (f.mustMention ?? []).map((t) => t.trim()).filter(Boolean);
  return sql.join(
    [
      sql`${`[${embedding.join(",")}]`}::halfvec(1024)`,
      sql`${CANDIDATES}::int`,
      types ? textArray(types) : sql`null::text[]`,
      sql`${f.yearFrom ?? null}::int`,
      sql`${f.yearTo ?? null}::int`,
      textArray(f.publishers),
      sql`${f.supervisor?.trim() ? `%${escapeLike(f.supervisor.trim())}%` : null}::text`,
      ids,
      textArray(must),
      sql`${f.hasLink ?? false}::boolean`,
    ],
    sql`, `,
  );
}

async function filterOnly(
  where: SQL[],
  limit: number,
  offset: number,
  order: SearchOrder = "relevance",
) {
  const filter = where.length ? and(...where) : undefined;
  const [rows, [{ n }]] = await Promise.all([
    db
      .select({
        id: catalog.id,
        title: catalog.title,
        author: catalog.author,
        editor: catalog.editor,
        publisher: catalog.publisher,
        subject: catalog.subject,
        abstract: catalog.abstract,
        access_link: catalog.accessLink,
        publication_year: catalog.publicationYear,
        catalog_type: sql<string | null>`${catalog.catalogType}::text`,
      })
      .from(catalog)
      .where(filter)
      .orderBy(
        ...(order === "oldest"
          ? [sql`${catalog.publicationYear} asc nulls last`, asc(catalog.id)]
          : [desc(catalog.publicationYear), desc(catalog.id)]),
      )
      .limit(limit)
      .offset(offset),
    db.select({ n: sql<number>`count(*)::int` }).from(catalog).where(filter),
  ]);
  return {
    items: rows.map((r) =>
      toCard({ ...r, score: 0, in_vec: false, in_fts: false }),
    ),
    total: n,
  };
}

export async function search(input: SearchInput): Promise<SearchResult> {
  const limit = Math.max(1, Math.min(input.limit ?? 10, 100));
  const offset = Math.max(0, input.offset ?? 0);
  const where = filterConditions(input.filters);
  const query = input.query?.trim() ?? "";

  if (!query) {
    const { items, total } = await filterOnly(
      where,
      limit,
      offset,
      input.order,
    );
    return { items, total, mode: "filter" };
  }

  let embedding: number[] | null = null;
  if (isVoyageConfigured()) {
    try {
      embedding = await embedQuery(query);
    } catch (error) {
      console.error("[research/search] embedding failed, keyword only:", error);
    }
  }

  const cards = (
    await hybridRows(
      query,
      where,
      input.filters,
      embedding,
      input.withoutAbstracts ? null : { from: offset + 1, to: offset + limit },
      input.order,
    )
  ).map(toCard);
  return {
    items: cards.slice(offset, offset + limit),
    total: cards.length,
    facets: input.withFacets ? facetsOf(cards) : undefined,
    candidateIds: input.withFacets ? cards.map((c) => c.id) : undefined,
    mode: embedding ? "hybrid" : "keyword",
  };
}

/** Full rows for known ids, in the order given. */
export async function getPapers(ids: number[]): Promise<PaperCard[]> {
  if (ids.length === 0) return [];
  const { items } = await filterOnly([inArray(catalog.id, ids)], ids.length, 0);
  const byId = new Map(items.map((c) => [c.id, c]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

export async function getPaper(id: number): Promise<PaperCard | null> {
  const [card] = await getPapers([id]);
  return card ?? null;
}
