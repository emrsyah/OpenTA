/**
 * Profil dosen: everything on the profile page, from one base statement (cacheable per
 * lecturer) plus, when a topic is in context, one small statement that applies the same
 * "on topic" test as Cari dosen. Server-only.
 */
import { lecturerKey } from "@/lib/lecturer-utils";
import { embedQuery, isVoyageConfigured } from "@/lib/voyage";
import { KIND_LABEL, kindOf, programLabel, programOf } from "../catalog-meta";
import { displayTitle } from "../title";
import {
  countByYear,
  researchTypeCounts,
  topicYearHeatmap,
  topMethods,
} from "./aggregate";
import {
  type DirectoryRow,
  loadDirectory,
  loadProjectLinks,
  loadTopic,
  profileContextRaw,
  profileRaw,
  type RawProfile,
  type RawProfileContext,
} from "./data";
import { directoryFacts, isTopicId, normaliseQuery } from "./find";
import { formatLecturerName, isLecturerName } from "./names";
import type { LecturerProfile } from "./types";

/** Topic rows in the heatmap before the rest fold into "Topik lain". */
const HEATMAP_ROWS = 6;
const COLLEAGUES = 8;

export interface ProfileDeps {
  embed: (text: string) => Promise<number[]>;
  directory: () => Promise<DirectoryRow[]>;
  base: (key: string) => Promise<RawProfile>;
}

const defaultDeps: ProfileDeps = {
  embed: embedQuery,
  directory: loadDirectory,
  base: profileRaw,
};

/** The URL segment, decoded or not, → the `name_norm` key. */
export function profileKey(segment: string): string {
  let name = segment;
  try {
    name = decodeURIComponent(segment);
  } catch {
    // Already decoded, or a stray "%": use as is.
  }
  return lecturerKey(name);
}

function mostCommon(values: Array<string | null>): string | null {
  const counts = new Map<string, number>();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: string | null = null;
  let max = 0;
  for (const [v, n] of counts) {
    if (n > max) {
      best = v;
      max = n;
    }
  }
  return best;
}

/** "Cocok denganmu": the user's literature-review projects with theses this lecturer supervised. */
export async function withProfileProjects(
  profile: LecturerProfile,
  userId: string | null,
): Promise<LecturerProfile> {
  if (!userId) return profile;
  const links = await loadProjectLinks(userId);
  const projects = links
    .filter((l) => l.lecturerId === profile.id)
    .map((l) => ({ title: l.title, theses: l.theses }));
  return projects.length ? { ...profile, projects } : profile;
}

export async function getLecturerProfile(
  segment: string,
  context: { q?: string | null; topik?: string | null } = {},
  deps: ProfileDeps = defaultDeps,
): Promise<LecturerProfile | null> {
  const key = profileKey(segment);
  if (key.length < 3) return null;
  const query = normaliseQuery(context.q);
  const topicId = isTopicId(context.topik) ? context.topik : null;

  const [directory, raw, topic] = await Promise.all([
    deps.directory(),
    deps.base(key),
    topicId ? loadTopic(topicId) : Promise.resolve(null),
  ]);
  if (!raw.lecturer || !isLecturerName(raw.lecturer.name)) return null;
  const facts = directoryFacts(directory);

  let ctx: RawProfileContext | null = null;
  if (topic) {
    ctx = await profileContextRaw(
      key,
      { kind: "topic", topicId: topic.id },
      facts.exclude,
    );
  } else if (query) {
    let embedding: number[] | null = null;
    if (isVoyageConfigured()) {
      try {
        embedding = await deps.embed(query);
      } catch (error) {
        console.error("[lecturers] embedding failed, keyword only:", error);
      }
    }
    ctx = await profileContextRaw(
      key,
      embedding
        ? { kind: "vector", embedding }
        : { kind: "keyword", text: query },
      facts.exclude,
    );
  }

  const relevantIds = new Set(ctx?.relevant ?? []);
  const theses = raw.theses.map((t) => ({
    id: t.id,
    title: displayTitle(t.title),
    author: t.author,
    year: t.year,
    kind: KIND_LABEL[kindOf(t.catalogType)],
    position: t.position,
    methods: t.methods ?? [],
    researchType: t.researchType,
    topicId: t.topicId,
    topicLabel: t.topicLabel,
    relevant: relevantIds.has(t.id),
  }));
  const years = facts.years;
  const publisher = mostCommon(raw.theses.map((t) => t.publisher));
  const program = programOf(publisher);
  const firsts = theses.filter((t) => t.position === 1).length;
  const onTopic = theses.filter((t) => t.relevant);

  return {
    id: raw.lecturer.id,
    name: raw.lecturer.name,
    displayName: formatLecturerName(raw.lecturer.name),
    thesisCount: theses.length,
    firstYear: raw.lecturer.firstYear,
    lastYear: raw.lecturer.lastYear,
    program: program ? programLabel(program) : null,
    years,
    latestYear: facts.latestYear,
    perYear: countByYear(theses, years),
    perYearTopic: ctx ? countByYear(onTopic, years) : null,
    heatmap: topicYearHeatmap(theses, years, HEATMAP_ROWS),
    methods: topMethods(
      theses.map((t) => t.methods),
      6,
    ),
    researchTypes: researchTypeCounts(theses.map((t) => t.researchType)),
    methodsTopic: ctx
      ? topMethods(
          onTopic.map((t) => t.methods),
          6,
        )
      : null,
    researchTypesTopic: ctx
      ? researchTypeCounts(onTopic.map((t) => t.researchType))
      : null,
    firstPositionShare: theses.length
      ? Math.round((firsts / theses.length) * 100)
      : 0,
    colleagues: raw.colleagues
      .filter((c) => isLecturerName(c.name))
      .slice(0, COLLEAGUES)
      .map((c) => ({ ...c, displayName: formatLecturerName(c.name) })),
    // Per-thesis methods and type are already aggregated above; keep the payload small.
    theses: theses.map(({ methods, researchType, kind, ...t }) => t),
    context: ctx
      ? {
          query: topic ? null : query,
          topic,
          relevant: relevantIds.size,
          similarity:
            ctx.similarity === null
              ? null
              : Math.round(Number(ctx.similarity) * 1000) / 1000,
          similarityRank: ctx.rank === null ? null : Number(ctx.rank),
          lecturerTotal: facts.lecturerTotal,
        }
      : null,
    projects: [],
  };
}
