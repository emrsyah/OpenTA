/**
 * MCP tool handlers: SQL and search only, no model calls (the client's model does the
 * reasoning). Built on the shared research layer (src/lib/research/*), the same code the
 * web pages and the chat agent use, so numbers match what OpenTA shows elsewhere.
 *
 * Results are compact JSON with a `note` that states the scope: which catalog, that
 * counts cover the best matches, and that methods/figures come from abstracts.
 */
import { and, inArray, isNotNull, sql } from "drizzle-orm";
import type { z } from "zod";
import { db } from "@/db";
import { catalog, catalogType } from "@/db/schema/catalog";
import {
  catalogTypesFor,
  KIND_LABEL,
  programLabel,
  THESIS_KINDS,
} from "@/lib/research/catalog-meta";
import { analyse, type PaperAttributesRow } from "@/lib/research/report/build";
import { loadAttributes, loadSupervisors } from "@/lib/research/report/data";
import { getPaper, search } from "@/lib/research/search";
import type { PaperCard, SearchFilters, WorkKind } from "@/lib/research/types";
import { displayTitle } from "@/lib/review/shared";
import type { toolInput } from "./tools";

type Input<T extends keyof typeof toolInput> = z.infer<
  z.ZodObject<(typeof toolInput)[T]>
>;

export interface ToolOutput {
  text: string;
  isError?: boolean;
}

/** Top matches used for counts (search() returns at most 100 per page). */
const POOL = 100;
/** Same constant as the search's own fusion. */
const RRF_K = 60;

const json = (value: unknown): ToolOutput => ({ text: JSON.stringify(value) });
const fail = (message: string): ToolOutput => ({
  text: message,
  isError: true,
});

const SCOPE =
  "Telkom University library catalog of final projects (TA D3, skripsi, tesis, disertasi).";
const FROM_ABSTRACTS =
  "Methods, data, findings and key figures were extracted from abstracts; each figure is quoted from its abstract.";

/**
 * Distinct `publisher` values (one per study programme) of thesis rows. A small list,
 * so it is loaded once per instance per hour and matched in memory: a leading-wildcard
 * ilike over the whole catalog on every filtered call would be a full scan each time.
 */
let publisherCache: { at: number; list: Promise<string[]> } | null = null;
const PUBLISHER_TTL_MS = 60 * 60 * 1000;

function thesisPublishers(): Promise<string[]> {
  if (publisherCache && Date.now() - publisherCache.at < PUBLISHER_TTL_MS) {
    return publisherCache.list;
  }
  const list = db
    .selectDistinct({ publisher: catalog.publisher })
    .from(catalog)
    .where(
      and(
        isNotNull(catalog.publisher),
        inArray(
          sql`${catalog.catalogType}::text`,
          catalogTypesFor(THESIS_KINDS, catalogType.enumValues),
        ),
      ),
    )
    .then((rows) => rows.flatMap((r) => (r.publisher ? [r.publisher] : [])));
  publisherCache = { at: Date.now(), list };
  // A failed load must not stick for an hour.
  list.catch(() => {
    publisherCache = null;
  });
  return list;
}

/** Raw `publisher` values whose name contains the programme text (case-insensitive). */
async function publishersFor(program: string): Promise<string[]> {
  const needle = program.toLocaleLowerCase("id-ID");
  return (await thesisPublishers())
    .filter((p) => p.toLocaleLowerCase("id-ID").includes(needle))
    .slice(0, 60);
}

interface FilterInput {
  kinds?: WorkKind[];
  year_from?: number;
  year_to?: number;
  program?: string;
  supervisor?: string;
}

/** Tool filters → SearchFilters; null when the programme matches nothing. */
async function toFilters(input: FilterInput): Promise<SearchFilters | null> {
  // A reversed range (2024 → 2019) is read as the range the caller meant.
  const [yearFrom, yearTo] =
    input.year_from && input.year_to && input.year_from > input.year_to
      ? [input.year_to, input.year_from]
      : [input.year_from, input.year_to];
  const filters: SearchFilters = {
    kinds: input.kinds?.length ? input.kinds : THESIS_KINDS,
    yearFrom,
    yearTo,
    supervisor: input.supervisor,
  };
  if (input.program) {
    const publishers = await publishersFor(input.program);
    if (!publishers.length) return null;
    filters.publishers = publishers;
  }
  return filters;
}

function noProgram(program: string | undefined) {
  return json({
    note: `No study programme in the catalog matches "${program}". Try a shorter name, e.g. "Informatika".`,
    results: [],
  });
}

/** Without the printed-copy suffix and the catalog's double spaces. */
function titleOf(title: string) {
  return displayTitle(title).replace(/\s+/g, " ");
}

/**
 * The catalog holds some theses twice (an online and a printed copy with the same
 * title and author). Counts keep the better-ranked one.
 */
function uniqueTheses(items: PaperCard[]): PaperCard[] {
  const seen = new Set<string>();
  return items.filter((c) => {
    const k = `${titleOf(c.title).toLowerCase()}|${c.authors.join(",").toLowerCase()}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function excerpt(text: string | null, max = 420): string | null {
  if (!text) return null;
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 40))}…`;
}

function figuresOf(attr: PaperAttributesRow | undefined, max: number) {
  return (attr?.keyFigures ?? []).slice(0, max).map((f) => ({
    metric: f.label || f.metric,
    value: f.display,
    context: f.context ?? undefined,
  }));
}

function cardOf(c: PaperCard, attr: PaperAttributesRow | undefined) {
  return {
    id: c.id,
    title: titleOf(c.title),
    authors: c.authors,
    year: c.year,
    kind: KIND_LABEL[c.kind],
    program: c.program ? programLabel(c.program) : null,
    supervisors: c.supervisors,
    abstract_excerpt: excerpt(c.abstract),
    methods: attr?.methods.slice(0, 4) ?? [],
    findings: attr?.findings ?? null,
    key_figures: figuresOf(attr, 3),
    link: c.accessLink,
  };
}

export async function searchTheses(
  input: Input<"search_theses">,
): Promise<ToolOutput> {
  const filters = await toFilters(input);
  if (!filters) return noProgram(input.program);
  const limit = input.limit ?? 8;
  // A few extra rows so printed-copy duplicates can be dropped without a short page.
  const result = await search({
    query: input.query,
    filters,
    limit: limit + 4,
  });
  const items = uniqueTheses(result.items).slice(0, limit);
  const attrs = await loadAttributes(items.map((c) => c.id));
  return json({
    note: `${SCOPE} ${result.total} candidate matches, best ${items.length} shown, ranked by relevance${
      result.mode === "keyword" ? " (keyword search only right now)" : ""
    }. ${FROM_ABSTRACTS} findings null = the abstract states no result.`,
    total_candidates: result.total,
    results: items.map((c) => cardOf(c, attrs.get(c.id))),
  });
}

export async function getThesis(
  input: Input<"get_thesis">,
): Promise<ToolOutput> {
  const card = await getPaper(input.id);
  if (!card || !THESIS_KINDS.includes(card.kind)) {
    return fail(`No thesis with id ${input.id} in the catalog.`);
  }
  const attr = (await loadAttributes([card.id])).get(card.id);
  return json({
    note: `${SCOPE} ${FROM_ABSTRACTS} A null field means the abstract does not state it.`,
    thesis: {
      id: card.id,
      title: titleOf(card.title),
      authors: card.authors,
      year: card.year,
      kind: KIND_LABEL[card.kind],
      program: card.program ? programLabel(card.program) : null,
      supervisors: card.supervisors,
      subject_keywords: card.subject,
      abstract: card.abstract,
      research_type: attr?.researchType ?? null,
      problem: attr?.problem ?? null,
      methods: attr?.methods ?? [],
      data_source: attr?.dataSource ?? null,
      findings: attr?.findings ?? null,
      key_figures: (attr?.keyFigures ?? []).map((f) => ({
        metric: f.label || f.metric,
        value: f.display,
        context: f.context ?? undefined,
        quote: f.quote,
      })),
      link: card.accessLink,
    },
  });
}

export async function findSupervisors(
  input: Input<"find_supervisors">,
): Promise<ToolOutput> {
  const filters = await toFilters(input);
  if (!filters) return noProgram(input.program);
  const items = uniqueTheses(
    (
      await search({
        query: input.topic,
        filters,
        limit: POOL,
        withoutAbstracts: true,
      })
    ).items,
  );
  const rank = new Map(items.map((c, i) => [c.id, i]));
  const byId = new Map(items.map((c) => [c.id, c]));
  const sups = await loadSupervisors(items.map((c) => c.id));

  const lecturers = new Map<
    string,
    { score: number; total: number; ids: number[] }
  >();
  for (const s of sups) {
    const r = rank.get(s.catalogId);
    if (r === undefined) continue;
    const entry = lecturers.get(s.name) ?? {
      score: 0,
      total: s.total,
      ids: [],
    };
    if (entry.ids.includes(s.catalogId)) continue;
    entry.score += 1 / (RRF_K + r + 1);
    entry.ids.push(s.catalogId);
    lecturers.set(s.name, entry);
  }
  const ranked = [...lecturers]
    .sort(
      (a, b) => b[1].score - a[1].score || b[1].ids.length - a[1].ids.length,
    )
    .slice(0, input.limit ?? 5)
    .map(([name, e]) => {
      const theses = e.ids
        .sort((a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0))
        .flatMap((id) => byId.get(id) ?? []);
      const years = theses.flatMap((t) => (t.year ? [t.year] : []));
      return {
        name,
        matching_theses: theses.length,
        total_supervised: e.total,
        years: years.length
          ? { from: Math.min(...years), to: Math.max(...years) }
          : null,
        examples: theses
          .slice(0, 3)
          .map((t) => ({ id: t.id, title: titleOf(t.title), year: t.year })),
      };
    });
  return json({
    note: `${SCOPE} Ranked among the ${items.length} theses that best match the topic, weighted by match rank; matching_theses counts only those, total_supervised counts the whole catalog. The catalog has no expertise groups (KK) or publications.`,
    results: ranked,
  });
}

export async function topicStats(
  input: Input<"topic_stats">,
): Promise<ToolOutput> {
  const filters = await toFilters(input);
  if (!filters) return noProgram(input.program);
  const result = await search({
    query: input.topic,
    filters,
    limit: POOL,
    withoutAbstracts: true,
  });
  const { total, mode } = result;
  const items = uniqueTheses(result.items);
  if (!items.length) {
    return json({ note: `${SCOPE} No theses match this topic.`, papers: 0 });
  }
  const attributes = await loadAttributes(items.map((c) => c.id));
  const a = analyse({
    depth: "cepat",
    format: "auto",
    queries: [input.topic],
    found: total,
    screened: false,
    papers: items.map((c) => ({
      id: c.id,
      title: c.title,
      authors: c.authors,
      year: c.year,
      kind: KIND_LABEL[c.kind],
      abstract: null,
      accessLink: c.accessLink,
    })),
    attributes,
    supervisors: [],
  });

  const perYear = new Map<number, number>();
  const perKind = new Map<string, number>();
  for (const c of items) {
    if (c.year) perYear.set(c.year, (perYear.get(c.year) ?? 0) + 1);
    perKind.set(KIND_LABEL[c.kind], (perKind.get(KIND_LABEL[c.kind]) ?? 0) + 1);
  }
  const withAttrs = items.filter((c) => attributes.has(c.id)).length;
  const withFindings = items.filter(
    (c) => attributes.get(c.id)?.findings,
  ).length;

  return json({
    note: `${SCOPE} Counts cover the ${items.length} theses that best match the topic${
      mode === "keyword" ? " (keyword search only right now)" : ""
    }, not every thesis that mentions it, and may include loosely related ones. ${FROM_ABSTRACTS} Metric medians compare different datasets, so treat them as context, not a benchmark.`,
    papers: items.length,
    per_year: [...perYear]
      .sort((x, y) => x[0] - y[0])
      .map(([year, count]) => ({ year, count })),
    per_kind: [...perKind].map(([kind, count]) => ({ kind, count })),
    top_methods: a.methodCounts
      .slice(0, 10)
      .map((m) => ({ method: m.label, papers: m.count })),
    research_types: a.researchTypes ?? [],
    metrics: a.metrics.slice(0, 2).flatMap((m) => {
      const spread = a.metric(m.key);
      if (!spread) return [];
      return [
        {
          metric: spread.label,
          scale: "median as a 0-1 fraction of each paper's best reported value",
          papers_reporting: spread.papers,
          by_method: spread.rows.map((r) => ({
            method: r.method,
            papers: r.values.length,
            median: Number(r.median.toFixed(3)),
          })),
        },
      ];
    }),
    abstracts_with_extracted_attributes: withAttrs,
    abstracts_stating_a_result: withFindings,
  });
}

export const handlers = {
  search_theses: searchTheses,
  get_thesis: getThesis,
  find_supervisors: findSupervisors,
  topic_stats: topicStats,
} as const;
