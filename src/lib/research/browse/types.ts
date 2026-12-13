/**
 * What the Jelajah pages receive from the server. Every number here is counted in SQL
 * over real rows; every reason comes from a retrieval or filter signal. Client-safe.
 */
import type { SearchFilters, WorkKind } from "../types";
import type { TopicPosition } from "./metrics";
import type { BrowseState } from "./params";

/** One key figure as stored in paper_attributes (quote checked against the abstract). */
export interface KeyFigure {
  metric: string;
  label: string;
  value: number;
  display: string;
  context: string | null;
  quote: string;
}

export interface BrowseItem {
  id: number;
  title: string;
  authors: string[];
  year: number | null;
  kind: WorkKind;
  kindLabel: string;
  program: string | null;
  supervisors: string[];
  accessLink: string | null;
  abstract: string | null;
  /** False for rows the enrichment never read (no usable abstract). */
  hasAttributes: boolean;
  figures: KeyFigure[];
  findings: string | null;
  methods: string[];
  topic: { id: string; name: string } | null;
  /** "Kenapa muncul": plain sentences, strongest first. Empty in browse-only mode. */
  why: string[];
}

export interface FacetOption {
  value: string;
  label: string;
  /** null = not counted (an option filtered out of the current set). */
  count: number | null;
}

export interface YearCount {
  year: number;
  count: number;
}

export interface BrowseFacets {
  kinds: FacetOption[];
  years: YearCount[];
  programs: FacetOption[];
  supervisors: FacetOption[];
  /** Year range of the whole thesis catalog, for the range selects. */
  yearRange: [number, number] | null;
}

export interface BrowseInsight {
  years: YearCount[];
  /** Most named methods; `base` = papers in the set whose abstract was read. */
  methods: { label: string; count: number }[];
  base: number;
  /** The bounded metric most papers in the set report, with its median. */
  metric: { label: string; papers: number; median: string } | null;
  researchTypes: { label: string; count: number }[];
}

export interface GapTerm {
  term: string;
  /** Theses in the current filters that mention the word. */
  count: number;
}

export interface GapLoosen {
  label: string;
  /** Theses mentioning every keyword once this filter or word is dropped. */
  count: number;
  patch: Partial<BrowseState>;
}

/** "Tanpa hasil": no thesis combines the keywords (or the filters leave nothing). */
export interface GapData {
  reason: "filters" | "keywords";
  terms: GapTerm[];
  /** Theses mentioning every keyword together (0 by definition of a keyword gap). */
  allCount: number;
  /** Theses mentioning at least one keyword. */
  anyCount: number;
  /** Of those, how many are from the last three catalog years. */
  anyRecent: { count: number; since: number } | null;
  anyYears: YearCount[];
  loosen: GapLoosen[];
  /** Closest theses by meaning (the semantic arm), at most 3. */
  nearest: BrowseItem[];
  /** Supervisors of the closest theses by meaning. */
  supervisors: { name: string; count: number; total: number }[];
  /** All distinct supervisors of those theses (the list shows the top 4). */
  supervisorCount: number;
  /** How many similar-meaning results the "show anyway" link opens. */
  similarCount: number;
}

/** "Posisi di topik": the thesis's closest topic, and its metric among that topic's theses. */
export interface PositionData {
  topic: { id: string; name: string };
  /** Theses whose closest topic is this one. */
  topicCount: number;
  years: YearCount[];
  metric: TopicPosition | null;
}

export interface SimilarItem {
  id: number;
  title: string;
  authors: string[];
  year: number | null;
  kindLabel: string;
  figure: KeyFigure | null;
}

export interface PaperDetail {
  id: number;
  title: string;
  /** Submission form split off the raw title ("Buku karya ilmiah"). */
  form: string | null;
  authors: string[];
  year: number | null;
  kind: WorkKind;
  kindLabel: string;
  program: string | null;
  accessLink: string | null;
  abstract: string | null;
  /** "Data katalog" rows, only the fields the catalog actually has. */
  catalog: Array<{ label: string; value: string }>;
  /** "Metode dan data", read from the abstract; null when the abstract was never read. */
  attributes: {
    researchType: string;
    problem: string;
    methods: string[];
    dataSource: string | null;
    findings: string | null;
    keywords: string[];
  } | null;
  figures: KeyFigure[];
  topics: Array<{ id: string; name: string; subfield: string }>;
  /** Linked supervisors (lecturers table), or names parsed from the catalog when unlinked. */
  supervisors: Array<{ name: string; total: number | null; linked: boolean }>;
  similar: SimilarItem[];
  position: PositionData | null;
}

export interface BrowseData {
  state: BrowseState;
  mode: "hybrid" | "keyword" | "filter";
  /** Candidates (with a query: the fused set, capped) or matching rows (no query). */
  total: number;
  items: BrowseItem[];
  facets: BrowseFacets;
  insight: BrowseInsight | null;
  gap: GapData | null;
  /** The same filters as search scope, for handing the question to Beranda. */
  scope?: SearchFilters;
}
