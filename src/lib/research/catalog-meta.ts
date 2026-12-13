/**
 * Readable metadata derived from raw catalog columns: work kind from
 * `catalog_type`, study programme from `publisher`.
 *
 * Audit (6 Dec 2026): thesis rows carry the programme in `publisher`, e.g.
 * "Universitas Telkom, S1 Teknik Informatika - Kampus Purwokerto".
 */
import type { ProgramRef, WorkKind } from "./types";

const KIND_BY_TYPE: Record<string, WorkKind> = {
  "Karya Ilmiah - TA (D3) - Reference": "ta_d3",
  "Karya Ilmiah - Skripsi (S1) - Reference": "skripsi",
  skripsi: "skripsi",
  "Karya Ilmiah - Thesis (S2) - Reference": "tesis",
  "Karya Ilmiah - Disertasi (S3) - Reference": "disertasi",
  "Disertasi - Reference": "disertasi",
  "Jurnal Internasional - Reference": "jurnal",
  "Jurnal Nasional - Reference": "jurnal",
  "Jurnal Terakreditasi DIKTI - Reference": "jurnal",
  "E-Article": "jurnal",
  "e - Article Journal": "jurnal",
  "Proceeding ( Electronic )": "jurnal",
  "Artikel - Restricted Use": "jurnal",
};

export const KIND_LABEL: Record<WorkKind, string> = {
  ta_d3: "TA (D3)",
  skripsi: "Skripsi",
  tesis: "Tesis",
  disertasi: "Disertasi",
  buku: "Buku",
  jurnal: "Jurnal",
  lainnya: "Lainnya",
};

export function kindOf(catalogType: string | null): WorkKind {
  if (!catalogType) return "lainnya";
  const mapped = KIND_BY_TYPE[catalogType];
  if (mapped) return mapped;
  if (catalogType.startsWith("Buku")) return "buku";
  return "lainnya";
}

/** Every raw `catalog_type` value that belongs to the given kinds. */
export function catalogTypesFor(
  kinds: WorkKind[],
  allTypes: readonly string[],
) {
  const wanted = new Set(kinds);
  return allTypes.filter((t) => wanted.has(kindOf(t)));
}

export const THESIS_KINDS: WorkKind[] = [
  "ta_d3",
  "skripsi",
  "tesis",
  "disertasi",
];

const LEVEL_RE = /^(D3|D4|S1 Terapan|S1|S2|S3)\s+(.+)$/i;
const CAMPUS_RE = /\s*-\s*Kampus\s+(.+)$/i;

function slug(s: string) {
  return s
    .toLowerCase()
    .replace(/&/g, " dan ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** "Universitas Telkom, S1 Informatika - Kampus Purwokerto" → ProgramRef. */
export function programOf(publisher: string | null): ProgramRef | null {
  if (!publisher) return null;
  const raw = publisher.trim();
  const comma = raw.indexOf(",");
  if (comma === -1) {
    // e.g. "Institut Teknologi Telkom Jakarta": an institution, no programme.
    return null;
  }
  let rest = raw.slice(comma + 1).trim();
  let campus: string | null = null;
  const c = rest.match(CAMPUS_RE);
  if (c) {
    campus = c[1].trim();
    rest = rest.slice(0, c.index).trim();
  }
  const m = rest.match(LEVEL_RE);
  if (!m) return null;
  const level = m[1]
    .toUpperCase()
    .replace("TERAPAN", "Terapan") as ProgramRef["level"];
  const name = m[2].trim();
  return {
    key: slug([level, name, campus].filter(Boolean).join(" ")),
    level,
    name,
    campus,
    raw,
  };
}

export function programLabel(p: ProgramRef) {
  return `${p.level ? `${p.level} ` : ""}${p.name}${p.campus ? ` (${p.campus})` : ""}`;
}
