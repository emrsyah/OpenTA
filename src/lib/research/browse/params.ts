/**
 * Jelajah URL state. Every filter lives in the query string so a result list can be
 * shared and the back button restores it. Client-safe (no server imports).
 *
 *   /jelajah?q=deteksi+hoaks&jenis=skripsi,tesis&dari=2022&sampai=2024
 *           &prodi=s1-informatika&dosen=Nama&online=1&urut=terbaru&hal=2&pilih=123&tetap=1
 */
import { THESIS_KINDS } from "../catalog-meta";
import type { WorkKind } from "../types";

export const PAGE_SIZE = 20;
export const MAX_QUERY = 200;

export interface BrowseState {
  q: string;
  /** Thesis kinds to show; all four when the URL has no `jenis`. */
  kinds: WorkKind[];
  yearFrom: number | null;
  yearTo: number | null;
  /** Programme keys (see src/lib/research/programs.ts). */
  programs: string[];
  /** One supervisor name, matched as a substring of the catalog's editor field. */
  supervisor: string | null;
  /** 1-based. */
  page: number;
  /** Keep the similar-meaning results even when the query is a gap (see gap.ts). */
  showAll: boolean;
  /** "relevan" = best match first with a query, newest first without one. */
  sort: BrowseSort;
  /** Only theses with a link to open them online. */
  online: boolean;
}

export type BrowseSort = "relevan" | "terbaru" | "terlama";

export const SORTS: Array<{ value: BrowseSort; label: string }> = [
  { value: "relevan", label: "Paling relevan" },
  { value: "terbaru", label: "Terbaru" },
  { value: "terlama", label: "Terlama" },
];

/** The sort's label; without a query "relevan" is the same as newest first. */
export function sortLabel(sort: BrowseSort, hasQuery: boolean): string {
  if (sort === "relevan" && !hasQuery) return "Terbaru";
  return SORTS.find((s) => s.value === sort)?.label ?? "Paling relevan";
}

export type RawParams =
  | URLSearchParams
  | Record<string, string | string[] | undefined>;

function read(params: RawParams, key: string): string | undefined {
  if (params instanceof URLSearchParams) return params.get(key) ?? undefined;
  const v = params[key];
  return Array.isArray(v) ? v[0] : v;
}

function list(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function year(value: string | undefined): number | null {
  if (!value || !/^\d{4}$/.test(value)) return null;
  const n = Number(value);
  return n >= 1950 && n <= 2100 ? n : null;
}

const PROGRAM_KEY = /^[a-z0-9-]{2,80}$/;

export function parseBrowseParams(params: RawParams): BrowseState {
  const q = (read(params, "q") ?? "").replace(/\s+/g, " ").trim();
  const kindSet = new Set(list(read(params, "jenis")));
  const kinds = THESIS_KINDS.filter((k) => kindSet.has(k));
  let yearFrom = year(read(params, "dari"));
  let yearTo = year(read(params, "sampai"));
  if (yearFrom && yearTo && yearFrom > yearTo)
    [yearFrom, yearTo] = [yearTo, yearFrom];
  const page = Number(read(params, "hal"));
  const supervisor = (read(params, "dosen") ?? "").trim().slice(0, 80);
  const urut = read(params, "urut");
  return {
    q: q.slice(0, MAX_QUERY),
    kinds: kinds.length ? kinds : [...THESIS_KINDS],
    yearFrom,
    yearTo,
    programs: [
      ...new Set(
        list(read(params, "prodi")).filter((p) => PROGRAM_KEY.test(p)),
      ),
    ].slice(0, 20),
    supervisor: supervisor || null,
    page: Number.isInteger(page) && page >= 1 && page <= 50 ? page : 1,
    showAll: read(params, "tetap") === "1",
    sort: urut === "terbaru" || urut === "terlama" ? urut : "relevan",
    online: read(params, "online") === "1",
  };
}

export function isDefaultKinds(kinds: WorkKind[]): boolean {
  return (
    kinds.length === THESIS_KINDS.length &&
    THESIS_KINDS.every((k) => kinds.includes(k))
  );
}

/** Query string for a state (no leading "?"); defaults are left out. */
export function browseQuery(state: BrowseState): string {
  const p = new URLSearchParams();
  if (state.q) p.set("q", state.q);
  if (!isDefaultKinds(state.kinds)) {
    p.set(
      "jenis",
      THESIS_KINDS.filter((k) => state.kinds.includes(k)).join(","),
    );
  }
  if (state.yearFrom) p.set("dari", String(state.yearFrom));
  if (state.yearTo) p.set("sampai", String(state.yearTo));
  if (state.programs.length) p.set("prodi", state.programs.join(","));
  if (state.supervisor) p.set("dosen", state.supervisor);
  if (state.online) p.set("online", "1");
  if (state.sort !== "relevan") p.set("urut", state.sort);
  if (state.page > 1) p.set("hal", String(state.page));
  if (state.showAll) p.set("tetap", "1");
  return p.toString();
}

/**
 * Link to Jelajah with some fields changed. Any change other than the page itself
 * starts again at page 1, and leaves the "show anyway" choice behind.
 */
export function browseHref(
  state: BrowseState,
  patch: Partial<BrowseState> = {},
): string {
  const resetsPage = Object.keys(patch).some((k) => k !== "page");
  const next: BrowseState = {
    ...state,
    ...(resetsPage ? { page: 1, showAll: false } : {}),
    ...patch,
  };
  const qs = browseQuery(next);
  return qs ? `/jelajah?${qs}` : "/jelajah";
}

/** Number of filters in use besides the query (the badge on "Saring" for phones). */
export function activeFilters(state: BrowseState): number {
  return [
    !isDefaultKinds(state.kinds),
    state.yearFrom || state.yearTo,
    state.programs.length,
    state.supervisor,
    state.online,
  ].filter(Boolean).length;
}

/** Every filter off (query, page and sort stay). */
export const NO_BROWSE_FILTERS: Partial<BrowseState> = {
  kinds: [...THESIS_KINDS],
  yearFrom: null,
  yearTo: null,
  programs: [],
  supervisor: null,
  online: false,
};
