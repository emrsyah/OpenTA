/**
 * Cari dosen filters beyond the topic and prodi: how recently a lecturer supervised,
 * how many theses they supervised, and the order. They live in the URL
 * (/dosen?aktif=2&min=30&urut=banyak) and are applied on the server before the list is cut.
 * Client-safe.
 */

export const ACTIVE_OPTIONS = [
  { value: null, label: "Kapan saja" },
  { value: 2, label: "2 tahun terakhir" },
  { value: 5, label: "5 tahun terakhir" },
] as const;

export const MIN_OPTIONS = [
  { value: null, label: "Semua" },
  { value: 10, label: "10+ TA" },
  { value: 30, label: "30+ TA" },
  { value: 100, label: "100+ TA" },
] as const;

export type LecturerSort = "cocok" | "banyak" | "terbaru";

export const SORT_OPTIONS: Array<{
  value: LecturerSort;
  /** Label with a topic, and without one (browsing has no "cocok"). */
  label: string;
  browseLabel: string;
}> = [
  { value: "cocok", label: "Paling cocok", browseLabel: "Paling aktif" },
  {
    value: "banyak",
    label: "Paling banyak membimbing",
    browseLabel: "Paling banyak membimbing",
  },
  {
    value: "terbaru",
    label: "Terakhir membimbing",
    browseLabel: "Terakhir membimbing",
  },
];

export interface LecturerFilters {
  /** Supervised a thesis in the last N catalog years. */
  active: 2 | 5 | null;
  /** At least this many theses supervised. */
  minTheses: 10 | 30 | 100 | null;
  sort: LecturerSort;
}

export const NO_FILTERS: LecturerFilters = {
  active: null,
  minTheses: null,
  sort: "cocok",
};

type Raw = string | string[] | undefined | null;
const one = (v: Raw) => (Array.isArray(v) ? v[0] : v) ?? undefined;

export function parseLecturerFilters(p: {
  aktif?: Raw;
  min?: Raw;
  urut?: Raw;
}): LecturerFilters {
  const active = Number(one(p.aktif));
  const min = Number(one(p.min));
  const sort = one(p.urut);
  return {
    active: active === 2 || active === 5 ? active : null,
    minTheses: min === 10 || min === 30 || min === 100 ? min : null,
    sort: sort === "banyak" || sort === "terbaru" ? sort : "cocok",
  };
}

/** Filters other than the order, for the "Filter" badge. */
export function activeLecturerFilters(f: LecturerFilters): number {
  return [f.active, f.minTheses].filter(Boolean).length;
}

/** Rows that pass the filters. `latestYear` is the newest year in the catalog. */
export function passesLecturerFilters(
  row: { thesisCount: number; lastYear: number | null },
  f: LecturerFilters,
  latestYear: number,
): boolean {
  if (f.minTheses && row.thesisCount < f.minTheses) return false;
  if (f.active && (row.lastYear ?? 0) < latestYear - f.active + 1) return false;
  return true;
}

/** Re-orders an already ranked list; "cocok" keeps the ranking. Stable. */
export function sortLecturers<T>(
  items: T[],
  get: (item: T) => {
    thesisCount: number;
    lastYear: number | null;
    recent: number;
  },
  sort: LecturerSort,
): T[] {
  if (sort === "cocok") return items;
  const keyed = items.map((item, i) => ({ item, i, r: get(item) }));
  keyed.sort((a, b) => {
    const d =
      sort === "banyak"
        ? b.r.thesisCount - a.r.thesisCount
        : (b.r.lastYear ?? 0) - (a.r.lastYear ?? 0) || b.r.recent - a.r.recent;
    return d || a.i - b.i;
  });
  return keyed.map((k) => k.item);
}
