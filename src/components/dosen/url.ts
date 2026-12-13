import type { LecturerFilters } from "@/lib/research/lecturers/filters";

/** Builds a /dosen URL; empty values are dropped, selection is never carried over. */
export function dosenUrl(p: {
  q?: string | null;
  topik?: string | null;
  prodi?: string | null;
  filters?: LecturerFilters | null;
}) {
  const params = new URLSearchParams();
  if (p.q?.trim()) params.set("q", p.q.trim());
  if (p.topik) params.set("topik", p.topik);
  if (p.prodi) params.set("prodi", p.prodi);
  if (p.filters?.active) params.set("aktif", String(p.filters.active));
  if (p.filters?.minTheses) params.set("min", String(p.filters.minTheses));
  if (p.filters && p.filters.sort !== "cocok")
    params.set("urut", p.filters.sort);
  const s = params.toString();
  return s ? `/dosen?${s}` : "/dosen";
}
