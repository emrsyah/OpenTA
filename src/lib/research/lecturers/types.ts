/**
 * Shapes for Dosen pembimbing, shared by the server (find/profile) and the pages.
 * Everything here is serialisable: it crosses the server/client boundary.
 */
import type { CountRow, Heatmap } from "./aggregate";
import type { LecturerFilters } from "./filters";

export type FindMode = "query" | "keyword" | "topic" | "browse";

export interface ThesisRef {
  id: number;
  title: string;
  year: number | null;
}

export interface TopicCount {
  id: string;
  label: string;
  count: number;
}

export interface LecturerCardData {
  id: number;
  /** Catalog spelling: the link key. */
  name: string;
  /** Cleaned for display (names.ts). */
  displayName: string;
  thesisCount: number;
  firstYear: number | null;
  lastYear: number | null;
  /** Theses in the two latest catalog years. */
  recent: number;
  /** Theses on this topic (0 when browsing). */
  relevant: number;
  /** Centroid cosine with the topic, 3 decimals; null without topic or centroid. */
  similarity: number | null;
  /** Rank of that cosine among all lecturers, when exact. */
  similarityRank: number | null;
  /** Most common study programme of their theses. */
  program: string | null;
  /** Per year, aligned with FindResult.years: on-topic theses (or all when browsing). */
  series: number[];
  topics: TopicCount[];
  methods: CountRow[];
  /** Newest thesis on this topic (or newest overall when browsing). */
  latest: ThesisRef | null;
  /** Up to three theses closest to the topic. */
  closest: ThesisRef[];
  /** "Kenapa cocok" (with a topic) or "Kenapa muncul" (browsing). */
  reasons: string[];
}

export interface NameMatch {
  id: number;
  name: string;
  displayName: string;
  thesisCount: number;
}

export interface FindStrip {
  /** On-topic theses (topic modes) or all theses per year (browsing). */
  total: number;
  /** True when the count hit the scan limit, so it reads "N+". */
  capped: boolean;
  perYear: number[];
  methods: CountRow[];
  /** Lecturers with at least one on-topic thesis (topic modes) or active in the latest year. */
  lecturers: number;
}

export interface ProjectMatch {
  projectId: number;
  title: string;
  /** Lecturers who supervised theses in this project, most first. */
  lecturers: Array<{
    id: number;
    name: string;
    displayName: string;
    theses: number;
  }>;
}

export interface FindResult {
  mode: FindMode;
  query: string | null;
  topic: { id: string; label: string } | null;
  program: { value: string; label: string } | null;
  years: number[];
  latestYear: number;
  /** Real lecturers with a centroid (the "dari N dosen" denominator). */
  lecturerTotal: number;
  strip: FindStrip;
  lecturers: LecturerCardData[];
  /** Topic modes with no on-topic thesis: closest lecturers by centroid only. */
  nearestOnly: boolean;
  nearbyTopics: TopicCount[];
  nameMatches: NameMatch[];
  projects: ProjectMatch[];
  /** The filters this result was found with (filters.ts). */
  filters: LecturerFilters;
}

export interface ProfileThesis {
  id: number;
  title: string;
  author: string | null;
  year: number | null;
  /** 1 = first name in the editor field (usually pembimbing 1). */
  position: number;
  topicId: string | null;
  topicLabel: string | null;
  /** On the topic in context (always false without one). */
  relevant: boolean;
}

export interface Colleague {
  id: number;
  name: string;
  displayName: string;
  shared: number;
}

export interface LecturerProfile {
  id: number;
  name: string;
  displayName: string;
  thesisCount: number;
  firstYear: number | null;
  lastYear: number | null;
  program: string | null;
  years: number[];
  latestYear: number;
  perYear: number[];
  /** Per year on the topic in context; null without one. */
  perYearTopic: number[] | null;
  heatmap: Heatmap;
  methods: CountRow[];
  researchTypes: CountRow[];
  /** The same two, over the on-topic theses only; null without a topic in context. */
  methodsTopic: CountRow[] | null;
  researchTypesTopic: CountRow[] | null;
  /** Share of theses where they are the first name, 0–100. */
  firstPositionShare: number;
  colleagues: Colleague[];
  theses: ProfileThesis[];
  context: {
    query: string | null;
    topic: { id: string; label: string } | null;
    relevant: number;
    similarity: number | null;
    similarityRank: number | null;
    lecturerTotal: number;
  } | null;
  projects: Array<{ title: string; theses: number }>;
}
