/**
 * Cari dosen: a topic (free text or a canon topic) → ranked supervisors, or, without a
 * topic, the most active ones. Server-only. One embedding (cached by the caller) and one
 * or two SQL statements per call; ranking and wording are pure (rank.ts).
 */
import { lecturerKey } from "@/lib/lecturer-utils";
import { embedQuery, isVoyageConfigured } from "@/lib/voyage";
import { programLabel, programOf } from "../catalog-meta";
import { loadPrograms } from "../programs";
import { displayTitle } from "../title";
import { countByYear, mergeMethodCounts, yearSpan } from "./aggregate";
import {
  browseRaw,
  type DirectoryRow,
  findRaw,
  loadDirectory,
  loadProjectLinks,
  loadTopic,
  NEAR_SCAN,
  type RawLecturer,
  type Relevance,
} from "./data";
import {
  type LecturerFilters,
  NO_FILTERS,
  passesLecturerFilters,
  sortLecturers,
} from "./filters";
import { formatLecturerName, isLecturerName } from "./names";
import {
  type RankRow,
  rankByActivity,
  rankLecturers,
  whyFits,
  whyListed,
} from "./rank";
import type {
  FindMode,
  FindResult,
  LecturerCardData,
  NameMatch,
  ProjectMatch,
} from "./types";

/** Lecturers sent to the page: the first CARDS as cards, the rest folded into one row. */
const SENT = 30;
const NAME_MATCHES = 5;

export interface FindParams {
  q?: string | null;
  topik?: string | null;
  prodi?: string | null;
  /** Activity, experience and order (filters.ts); none by default. */
  filters?: LecturerFilters;
}

export interface FindDeps {
  embed: (text: string) => Promise<number[]>;
  directory: () => Promise<DirectoryRow[]>;
}

const defaultDeps: FindDeps = { embed: embedQuery, directory: loadDirectory };

/** "  Analisis   Sentimen " → "analisis sentimen": one cache key per question. */
export function normaliseQuery(q: string | null | undefined): string {
  return (q ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
}

export const isTopicId = (id: string | null | undefined): id is string =>
  !!id && /^T\d{3,6}$/.test(id);

/** Facts from the directory every screen needs. */
export function directoryFacts(rows: DirectoryRow[]) {
  const real = rows.filter((r) => isLecturerName(r.name));
  const lastYears = rows.flatMap((r) => (r.lastYear ? [r.lastYear] : []));
  const firstYears = rows.flatMap((r) => (r.firstYear ? [r.firstYear] : []));
  const latestYear = Math.max(...lastYears);
  return {
    exclude: rows.filter((r) => !isLecturerName(r.name)).map((r) => r.id),
    latestYear,
    years: yearSpan(Math.min(...firstYears), latestYear),
    lecturerTotal: real.filter((r) => r.hasCentroid).length,
  };
}

/** Lecturers whose name contains every word of the query, most theses first. */
export function matchNames(rows: DirectoryRow[], q: string): NameMatch[] {
  const words = lecturerKey(q)
    .split(" ")
    .filter((w) => w.length >= 3);
  if (!words.length) return [];
  return rows
    .filter((r) => isLecturerName(r.name))
    .filter((r) => {
      const key = ` ${lecturerKey(r.name)}`;
      return words.every((w) => key.includes(` ${w}`));
    })
    .sort((a, b) => b.thesisCount - a.thesisCount)
    .slice(0, NAME_MATCHES)
    .map((r) => ({
      id: r.id,
      name: r.name,
      displayName: formatLecturerName(r.name),
      thesisCount: r.thesisCount,
    }));
}

const tidyLatest = <T extends { title: string }>(t: T | null) =>
  t ? { ...t, title: displayTitle(t.title) } : null;

function toRankRow(l: RawLecturer): RankRow & { raw: RawLecturer } {
  return {
    id: l.id,
    name: l.name,
    thesisCount: l.thesisCount,
    relevant: l.relevant,
    similarity: l.similarity === null ? null : Number(l.similarity),
    recent: l.recent,
    firstYear: l.firstYear,
    lastYear: l.lastYear,
    raw: l,
  };
}

const round3 = (n: number | null) =>
  n === null ? null : Math.round(n * 1000) / 1000;

function toCard(
  row: RankRow & { raw: RawLecturer },
  similarityRank: number | null,
  mode: FindMode,
  years: number[],
  reasons: string[],
): LecturerCardData {
  const l = row.raw;
  const program = programOf(l.publisher);
  const browsing = mode === "browse";
  return {
    id: l.id,
    name: l.name,
    displayName: formatLecturerName(l.name),
    thesisCount: l.thesisCount,
    firstYear: l.firstYear,
    lastYear: l.lastYear,
    recent: l.recent,
    relevant: l.relevant,
    similarity: round3(row.similarity),
    similarityRank,
    program: program ? programLabel(program) : null,
    series: countByYear(
      (browsing ? l.allYears : l.relYears).map((year) => ({ year })),
      years,
    ),
    topics: l.topics,
    methods: mergeMethodCounts(l.methods, 4),
    latest: tidyLatest(browsing ? l.latest : (l.latestRelevant ?? l.latest)),
    closest: browsing ? [] : l.closest,
    reasons,
  };
}

/**
 * Everything on the Cari dosen screen that does not depend on who is signed in.
 * Cache it by its params; add the user's projects with `withProjects`.
 */
export async function findLecturers(
  params: FindParams,
  deps: FindDeps = defaultDeps,
): Promise<FindResult> {
  const query = normaliseQuery(params.q);
  const [directory, programs, topic] = await Promise.all([
    deps.directory(),
    params.prodi ? loadPrograms() : Promise.resolve([]),
    isTopicId(params.topik) ? loadTopic(params.topik) : Promise.resolve(null),
  ]);
  const facts = directoryFacts(directory);
  const program = params.prodi
    ? (programs.find((p) => p.value === params.prodi) ?? null)
    : null;
  const publishers = program?.publishers ?? null;

  let relevance: Relevance = { kind: "browse" };
  let mode: FindMode = "browse";
  if (topic) {
    relevance = { kind: "topic", topicId: topic.id };
    mode = "topic";
  } else if (query) {
    mode = "keyword";
    relevance = { kind: "keyword", text: query };
    if (isVoyageConfigured()) {
      try {
        relevance = { kind: "vector", embedding: await deps.embed(query) };
        mode = "query";
      } catch (error) {
        console.error("[lecturers] embedding failed, keyword only:", error);
      }
    }
  }

  const input = {
    relevance,
    publishers,
    exclude: facts.exclude,
    latestYear: facts.latestYear,
  };
  const [raw, browse] = await Promise.all([
    findRaw(input),
    mode === "browse"
      ? browseRaw(publishers, facts.exclude, facts.latestYear)
      : Promise.resolve(null),
  ]);

  const filters = params.filters ?? NO_FILTERS;
  const rows = raw.lecturers
    .filter((l) => isLecturerName(l.name))
    .map(toRankRow);
  // Ranked over everyone (ranks stay "of all lecturers"), then filtered before the cut,
  // so the list is the best 30 that pass rather than 30 cut down.
  const passes = (r: RankRow) =>
    passesLecturerFilters(r, filters, facts.latestYear);
  const ctx = {
    lecturerTotal: facts.lecturerTotal,
    latestYear: facts.latestYear,
    tagged: mode === "topic",
  };

  let cards: LecturerCardData[];
  let nearestOnly = false;
  if (mode === "browse") {
    cards = sortLecturers(
      rankByActivity(rows).filter(passes),
      (r) => r,
      filters.sort,
    )
      .slice(0, SENT)
      .map((r) =>
        toCard(r, null, mode, facts.years, whyListed(r, facts.latestYear)),
      );
  } else {
    // With a prodi filter the pool is only part of all lecturers, so a rank counted in it
    // would understate "ke-N dari semua dosen": leave the rank out then.
    const ranked = rankLecturers(rows, {
      similarityCutoff: publishers ? undefined : (raw.cutoff ?? undefined),
    });
    const onTopic = ranked.filter((r) => r.row.relevant > 0);
    // Filters that remove every on-topic lecturer leave an empty list (the page says
    // so); only a topic nobody supervised falls back to the nearest by centroid.
    let shown = onTopic.filter((r) => passes(r.row));
    if (!onTopic.length) {
      nearestOnly = true;
      shown = ranked
        .filter((r) => r.row.similarity !== null && passes(r.row))
        .sort((a, b) => (b.row.similarity ?? 0) - (a.row.similarity ?? 0))
        .slice(0, 8);
    }
    cards = sortLecturers(shown, (r) => r.row, filters.sort)
      .slice(0, SENT)
      .map((r) =>
        toCard(r.row, r.similarityRank, mode, facts.years, whyFits(r, ctx)),
      );
  }

  const topicMode = mode !== "browse";
  const scanCapped =
    mode !== "topic" &&
    raw.near.scanned >= NEAR_SCAN &&
    raw.near.total >= raw.near.scanned;
  const strip = topicMode
    ? {
        total: raw.near.total,
        capped: scanCapped,
        perYear: countByYear(
          raw.near.years.map((year) => ({ year })),
          facts.years,
        ),
        methods: mergeMethodCounts(raw.nearMethods, 5),
        lecturers: rows.filter((r) => r.relevant > 0).length,
      }
    : {
        total: (browse?.years ?? []).reduce((a, y) => a + y.count, 0),
        capped: false,
        perYear: facts.years.map(
          (y) => browse?.years.find((b) => b.year === y)?.count ?? 0,
        ),
        methods: mergeMethodCounts(browse?.methods ?? [], 5),
        lecturers: browse?.active ?? 0,
      };

  return {
    mode,
    query: query || null,
    topic,
    program: program ? { value: program.value, label: program.label } : null,
    years: facts.years,
    latestYear: facts.latestYear,
    lecturerTotal: facts.lecturerTotal,
    strip,
    lecturers: cards,
    nearestOnly,
    nearbyTopics: (topicMode ? raw.nearTopics : (browse?.topics ?? [])).filter(
      (t) => t.id !== topic?.id,
    ),
    nameMatches: query ? matchNames(directory, query) : [],
    projects: [],
    filters,
  };
}

/**
 * The signed-in user's literature-review projects: one strip card and one more
 * "Kenapa cocok" line on lecturers who supervised theses kept in a project.
 */
export async function withProjects(
  result: FindResult,
  userId: string | null,
  directoryOf: () => Promise<DirectoryRow[]> = loadDirectory,
): Promise<FindResult> {
  if (!userId) return result;
  const links = await loadProjectLinks(userId);
  if (!links.length) return result;
  const byProject = new Map<number, ProjectMatch>();
  const names = new Map(result.lecturers.map((l) => [l.id, l]));
  const directory = await directoryOf();
  const dirNames = new Map(directory.map((d) => [d.id, d.name]));
  for (const link of links) {
    const name =
      names.get(link.lecturerId)?.name ?? dirNames.get(link.lecturerId);
    if (!name || !isLecturerName(name)) continue;
    const p = byProject.get(link.projectId) ?? {
      projectId: link.projectId,
      title: link.title,
      lecturers: [],
    };
    p.lecturers.push({
      id: link.lecturerId,
      name,
      displayName: formatLecturerName(name),
      theses: link.theses,
    });
    byProject.set(link.projectId, p);
  }
  const projects = [...byProject.values()];
  const perLecturer = (id: number) =>
    projects.flatMap((p) => {
      const hit = p.lecturers.find((l) => l.id === id);
      return hit ? [{ title: p.title, theses: hit.theses }] : [];
    });
  const ctx = {
    lecturerTotal: result.lecturerTotal,
    latestYear: result.latestYear,
    tagged: result.mode === "topic",
  };
  return {
    ...result,
    projects,
    lecturers:
      result.mode === "browse"
        ? result.lecturers
        : result.lecturers.map((card) => {
            const mine = perLecturer(card.id);
            if (!mine.length) return card;
            return {
              ...card,
              reasons: whyFits(
                { row: card, similarityRank: card.similarityRank },
                { ...ctx, projects: mine },
              ),
            };
          }),
  };
}
