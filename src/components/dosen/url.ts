/** Builds a /dosen URL; empty values are dropped, selection is never carried over. */
export function dosenUrl(p: {
  q?: string | null;
  topik?: string | null;
  prodi?: string | null;
}) {
  const params = new URLSearchParams();
  if (p.q?.trim()) params.set("q", p.q.trim());
  if (p.topik) params.set("topik", p.topik);
  if (p.prodi) params.set("prodi", p.prodi);
  const s = params.toString();
  return s ? `/dosen?${s}` : "/dosen";
}
