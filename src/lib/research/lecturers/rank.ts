/**
 * Supervisor ranking for a topic. Pure: the same rows always give the same order and
 * the same "Kenapa cocok" lines, so every claim on the card is a number from SQL.
 *
 * Two signals (data-ai-architecture §3.3: "not from embeddings alone"):
 * - relevant: how many of the lecturer's theses are close to the topic (per-thesis
 *   cosine ≥ RELEVANT_COSINE, or tagged with the topic). Counted over all their theses.
 * - similarity: cosine between the topic and the mean embedding of all their theses.
 *   A lecturer with one thesis has that thesis as the "mean", so it is shrunk toward
 *   the pool mean by THESIS_PRIOR theses' worth of weight.
 */

/**
 * Per-thesis cosine (Voyage voyage-4-lite, query vs thesis) at or above which a thesis
 * counts as on topic. Probed 13 Dec 2026: on-catalog topics have dozens to hundreds of
 * theses above it ("analisis sentimen ulasan aplikasi" 145 ≥ 0.50; "deteksi hoaks
 * berita" keeps "Classification of Fake News…" at 0.476); off-catalog queries
 * ("resep masakan padang", "fisika kuantum") top out at 0.41.
 */
export const RELEVANT_COSINE = 0.47;

/** Weight (in theses) pulling a small lecturer's similarity toward the pool mean. */
export const THESIS_PRIOR = 5;
/** Share of the score from the relevant count; the rest is similarity. */
export const RELEVANT_WEIGHT = 0.6;
/** "ke-N terdekat" is only claimed when N is this good. */
export const SIMILARITY_RANK_SHOWN = 30;

export interface RankRow {
  id: number;
  name: string;
  thesisCount: number;
  /** Theses on this topic (0 allowed). */
  relevant: number;
  /** Centroid cosine; null when the lecturer has no embedded thesis. */
  similarity: number | null;
  /** Theses in the two latest catalog years. */
  recent: number;
  firstYear: number | null;
  lastYear: number | null;
}

export interface Ranked<T extends RankRow> {
  row: T;
  score: number;
  /** Similarity after shrinkage toward the pool mean. */
  adjustedSimilarity: number | null;
  /** Rank of the raw similarity among all lecturers, when it is known exactly. */
  similarityRank: number | null;
}

export interface RankOptions {
  /**
   * Lowest similarity in the top-N-by-similarity part of the pool. Every lecturer above
   * it is in the pool, so their rank among all lecturers is exact; below it, unknown.
   */
  similarityCutoff?: number;
}

const byNumberDesc = (a: number, b: number) => b - a;

export function rankLecturers<T extends RankRow>(
  rows: T[],
  options: RankOptions = {},
): Ranked<T>[] {
  if (!rows.length) return [];
  const sims = rows
    .map((r) => r.similarity)
    .filter((s): s is number => s !== null);
  const mean = sims.length ? sims.reduce((a, b) => a + b, 0) / sims.length : 0;
  const adjusted = rows.map((r) =>
    r.similarity === null
      ? null
      : (r.thesisCount * r.similarity + THESIS_PRIOR * mean) /
        (r.thesisCount + THESIS_PRIOR),
  );
  const present = adjusted.filter((a): a is number => a !== null);
  const lo = Math.min(...present);
  const hi = Math.max(...present);
  const maxRelevant = Math.max(...rows.map((r) => r.relevant));

  const cutoff = options.similarityCutoff;
  const ordered = [...sims].sort(byNumberDesc);
  const rankOf = (s: number | null) => {
    if (s === null || cutoff === undefined || s < cutoff) return null;
    return ordered.findIndex((x) => x <= s) + 1;
  };

  return rows
    .map((row, i) => {
      const adj = adjusted[i];
      const simNorm =
        adj === null
          ? 0
          : hi > lo
            ? (adj - lo) / (hi - lo)
            : present.length
              ? 1
              : 0;
      const relNorm =
        maxRelevant > 0
          ? Math.log1p(row.relevant) / Math.log1p(maxRelevant)
          : 0;
      return {
        row,
        score: RELEVANT_WEIGHT * relNorm + (1 - RELEVANT_WEIGHT) * simNorm,
        adjustedSimilarity: adj,
        similarityRank: rankOf(row.similarity),
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.row.relevant - a.row.relevant ||
        b.row.thesisCount - a.row.thesisCount ||
        a.row.name.localeCompare(b.row.name, "id"),
    );
}

/** Browsing without a topic: most theses in the latest two years, then most overall. */
export function rankByActivity<T extends RankRow>(rows: T[]): T[] {
  return [...rows].sort(
    (a, b) =>
      b.recent - a.recent ||
      b.thesisCount - a.thesisCount ||
      a.name.localeCompare(b.name, "id"),
  );
}

const fmt = (n: number) => n.toLocaleString("id-ID");

export interface ReasonContext {
  /** Lecturers with a centroid, after removing non-names. */
  lecturerTotal: number;
  /** Latest publication year in the catalog. */
  latestYear: number;
  /** Relevance came from topic tags (canon topic), not from closeness to free text. */
  tagged?: boolean;
  /** Projects of the signed-in user that contain theses this lecturer supervised. */
  projects?: Array<{ title: string; theses: number }>;
}

/**
 * "Kenapa cocok": at most three lines, each a fact with its number. Nothing is said
 * that the row does not carry.
 */
export function whyFits(
  ranked: Pick<Ranked<RankRow>, "row" | "similarityRank">,
  ctx: ReasonContext,
): string[] {
  const { row, similarityRank } = ranked;
  const out: string[] = [];
  if (row.relevant > 0) {
    const what = ctx.tagged ? "bertopik utama ini" : "dekat dengan topik ini";
    out.push(
      row.relevant === row.thesisCount
        ? `Semua ${fmt(row.thesisCount)} TA bimbingannya ${what}`
        : `${fmt(row.relevant)} dari ${fmt(row.thesisCount)} TA bimbingannya ${what}`,
    );
  }
  const project = ctx.projects?.[0];
  if (project) {
    out.push(
      `${fmt(project.theses)} TA di proyek “${project.title}” dibimbing beliau`,
    );
  }
  if (similarityRank !== null && similarityRank <= SIMILARITY_RANK_SHOWN) {
    out.push(
      `Arah bimbingannya ke-${similarityRank} terdekat dari ${fmt(ctx.lecturerTotal)} dosen`,
    );
  }
  if (row.recent > 0 && row.lastYear === ctx.latestYear) {
    out.push(
      `Masih aktif: ${fmt(row.recent)} TA di ${ctx.latestYear - 1}–${ctx.latestYear}`,
    );
  }
  return out.slice(0, 3);
}

/** Browsing without a topic: why this lecturer is listed. */
export function whyListed(row: RankRow, latestYear: number): string[] {
  const out: string[] = [];
  if (row.recent > 0) {
    out.push(
      `${fmt(row.recent)} TA dibimbing di ${latestYear - 1}–${latestYear}`,
    );
  }
  if (row.firstYear !== null && row.lastYear !== null) {
    out.push(
      row.firstYear === row.lastYear
        ? `${fmt(row.thesisCount)} TA di katalog, semuanya tahun ${row.firstYear}`
        : `${fmt(row.thesisCount)} TA di katalog sejak ${row.firstYear}`,
    );
  }
  return out;
}
