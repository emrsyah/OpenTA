/**
 * Cached entry points for the Dosen pages (Next data cache). Catalog data changes only
 * when the batch scripts run, so a day is safe; the embedding is cached for a week to
 * keep Voyage within budget (one call per distinct question). User-specific parts
 * (literature-review projects) are never cached: add them with `withProjects`.
 */
import { unstable_cache } from "next/cache";
import { embedQuery } from "@/lib/voyage";
import { loadDirectory, profileRaw } from "./data";
import { findLecturers, normaliseQuery } from "./find";
import { getLecturerProfile } from "./profile";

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

const find = unstable_cache(
  async (q: string, topik: string, prodi: string) =>
    findLecturers({ q, topik, prodi }, { embed, directory: cachedDirectory }),
  ["lecturers-find-v1"],
  { revalidate: DAY, tags: ["lecturers"] },
);

export function findLecturersCached(params: {
  q?: string | null;
  topik?: string | null;
  prodi?: string | null;
}) {
  return find(
    normaliseQuery(params.q).toLowerCase(),
    params.topik ?? "",
    params.prodi ?? "",
  );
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
