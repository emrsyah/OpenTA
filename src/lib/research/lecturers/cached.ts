/**
 * Cached entry points for the Dosen pages (Next data cache). Catalog data changes only
 * when the batch scripts run, so a day is safe; the embedding is cached for a week to
 * keep Voyage within budget (one call per distinct question). User-specific parts
 * (literature-review projects) are never cached: add them with `withProjects`.
 */
import { unstable_cache } from "next/cache";
import { embedQuery, isVoyageConfigured } from "@/lib/voyage";
import { loadDirectory, profileRaw } from "./data";
import { type LecturerFilters, NO_FILTERS } from "./filters";
import { findLecturers, normaliseQuery } from "./find";
import { getLecturerProfile } from "./profile";
import type { FindResult } from "./types";

const DAY = 24 * 60 * 60;

const embed = unstable_cache(
  async (text: string) => embedQuery(text),
  ["lecturers-embed-v1"],
  { revalidate: 7 * DAY },
);

export const cachedDirectory = unstable_cache(
  async () => loadDirectory(),
  ["lecturers-directory-v1"],
  { revalidate: DAY, tags: ["lecturers"] },
);

const profileBase = unstable_cache(
  async (key: string) => profileRaw(key),
  ["lecturers-profile-v1"],
  { revalidate: DAY, tags: ["lecturers"] },
);

/** Thrown (so not cached) when Voyage failed and the result fell back to keywords. */
class Degraded extends Error {
  constructor(readonly result: FindResult) {
    super("lecturers: keyword fallback");
  }
}

const find = unstable_cache(
  async (q: string, topik: string, prodi: string, filterKey: string) => {
    const result = await findLecturers(
      {
        q,
        topik,
        prodi,
        filters: JSON.parse(filterKey) as LecturerFilters,
      },
      { embed, directory: cachedDirectory },
    );
    if (result.mode === "keyword" && isVoyageConfigured()) {
      throw new Degraded(result);
    }
    return result;
  },
  ["lecturers-find-v2"],
  { revalidate: DAY, tags: ["lecturers"] },
);

export async function findLecturersCached(params: {
  q?: string | null;
  topik?: string | null;
  prodi?: string | null;
  filters?: LecturerFilters;
}): Promise<FindResult> {
  const f = params.filters ?? NO_FILTERS;
  try {
    return await find(
      normaliseQuery(params.q).toLowerCase(),
      params.topik ?? "",
      params.prodi ?? "",
      // Fixed key order: one cache entry per combination.
      JSON.stringify({
        active: f.active,
        minTheses: f.minTheses,
        sort: f.sort,
      }),
    );
  } catch (error) {
    if (error instanceof Degraded) return error.result;
    throw error;
  }
}

export function getLecturerProfileCached(
  segment: string,
  context: { q?: string | null; topik?: string | null },
) {
  return getLecturerProfile(
    segment,
    { q: normaliseQuery(context.q).toLowerCase(), topik: context.topik },
    { embed, directory: cachedDirectory, base: profileBase },
  );
}
