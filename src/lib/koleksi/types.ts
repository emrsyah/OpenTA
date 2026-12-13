/**
 * Koleksi (DESIGN.md §3 "Koleksi"): the student's saved papers and collections.
 *
 * Storage (unchanged, docs/plans/2026-03-08-saved-papers-design.md): `saved_papers` has one
 * row per (user, paper, collection); a NULL collection means "saved, in no collection".
 * The app treats a paper as saved when it has any row, and its note as one note per paper
 * (written to every row of that paper).
 */

export interface KoleksiCollection {
  id: number;
  name: string;
  /** Distinct papers in it. */
  count: number;
  createdAt: string;
}

export interface KeyFigure {
  metric: string;
  display: string;
  context: string | null;
}

/** One saved paper (deduplicated across collections). No abstract: the list stays light. */
export interface KoleksiPaper {
  catalogId: number;
  title: string;
  authors: string[];
  year: number | null;
  /** Readable kind: "Skripsi", "Tesis", "TA (D3)"… */
  kind: string;
  /** "S1 Informatika", when the catalog names a programme. */
  program: string | null;
  accessLink: string | null;
  note: string | null;
  /** First time it was saved (ISO). */
  savedAt: string;
  collectionIds: number[];
  /** As written in the abstract (raw; normalised for aggregates). */
  methods: string[];
  figures: KeyFigure[];
  supervisors: string[];
}

export interface ReviewProjectRef {
  id: number;
  title: string;
  papers: number;
}

export interface KoleksiLibrary {
  collections: KoleksiCollection[];
  papers: KoleksiPaper[];
  /** Null when Literatur review is not available (no tables). */
  projects: ReviewProjectRef[] | null;
  /** True when the list hit the cap and older papers were left out. */
  truncated: boolean;
}

/** What every "Simpan" control needs: tiny, shared by one SWR key. */
export interface SavedIndex {
  collections: KoleksiCollection[];
  /** catalogId → collection ids (empty array = saved without a collection). */
  saved: Record<number, number[]>;
}

/** A paper suggested to save ("Mirip, belum disimpan", starter papers). */
export interface SuggestedPaper {
  catalogId: number;
  title: string;
  authors: string[];
  year: number | null;
  kind: string;
  accessLink: string | null;
  /** Starter papers: the Beranda question it came from. */
  question?: string;
}

/** Templates for an empty Koleksi: real, empty collections with suggested names. */
export const COLLECTION_TEMPLATES = [
  {
    name: "Bahan BAB 2",
    description: "TA yang akan kamu kutip di tinjauan pustaka",
  },
  {
    name: "Pembanding metode",
    description: "TA dengan metode yang mau kamu bandingkan",
  },
  {
    name: "Referensi dataset",
    description: "TA yang datanya bisa kamu pakai atau tiru",
  },
] as const;

export const LIBRARY_CAP = 1000;
export const NOTE_MAX = 2000;
export const NAME_MAX = 100;
