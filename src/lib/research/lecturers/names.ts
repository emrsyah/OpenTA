/**
 * Lecturer names as the catalog spells them, made safe to show and to link.
 *
 * `lecturers.display_name` comes from parsing `catalog.editor` (lecturer-utils). The parser
 * leaves some degree fragments behind as if they were people ("S.st" with 61 theses,
 * "M. T", "B.sc") and some cosmetic damage ("M.irfan Maulana", "Al-anshary"). The data is
 * not edited; these helpers decide what is a person and how a name is shown.
 */

/** Degree abbreviations of 3+ letters that appear as their own token in editor fields. */
const DEGREE_TOKENS = new Set([
  "kom",
  "ikom",
  "skom",
  "mkom",
  "phil",
  "stat",
  "eng",
  "mba",
  "msc",
  "bsc",
  "sos",
  "psi",
  "hut",
  "agr",
  "tech",
  "mgt",
  "sst",
  "mmt",
  "mts",
  "kes",
  "ked",
  "farm",
  "pdi",
  "par",
  "ars",
  "des",
  "sds",
  "phd",
  "mat",
  "msi",
  "han",
  "pmp",
  "ing",
  "csca",
  "cswa",
  // "#NAME?": a spreadsheet error that reached the catalog.
  "name",
]);

function tokens(name: string): string[] {
  return name
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
}

/**
 * True when the name has at least one real word: 3+ letters and not a degree
 * abbreviation. "S.st", "M. T", "B.sc", "M.phil" are false; "M. Yusuf" and
 * "Fernando Septony S" are true.
 */
export function isLecturerName(name: string): boolean {
  return tokens(name).some((t) => t.length >= 3 && !DEGREE_TOKENS.has(t));
}

/**
 * A dotted degree left at the end, at least two letter groups: " S.kom", ".s.t",
 * ". S.t.. M. Eng". One group ("Budi S.") is an initial and stays.
 */
const TRAILING_DEGREE = /[\s.]+((?:[A-Za-z]{1,4}\.+\s*)+[A-Za-z]{1,4}\.?)$/;
const LEADING_TITLE = /^(?:dr|prof|ir|drs|dra)\.(?:\s*ing\.)?\s*/i;

/** Short degrees written letter by letter ("S.T", "S. S", "B.Sc"), letters joined. */
const SPELLED_DEGREES = new Set([
  "st",
  "ss",
  "se",
  "sh",
  "sp",
  "sab",
  "stp",
  "sst",
  "bsc",
  "msc",
  "mt",
  "mm",
  "mms",
  "mcs",
  "mim",
  "phd",
  "stmt",
  "stmsc",
]);

/** The trailing chunk is a degree, not initials: "S.t", "B.sc", "S.t.. M. Eng" yes; "Y. W" no. */
function isDegreeChunk(chunk: string): boolean {
  const parts = tokens(chunk);
  if (!parts.every((t) => t.length <= 3 || DEGREE_TOKENS.has(t))) return false;
  return (
    parts.some((t) => DEGREE_TOKENS.has(t)) ||
    SPELLED_DEGREES.has(parts.join(""))
  );
}

/**
 * Display form: titles left at either end removed, a space after an initial's dot, and
 * a capital after a hyphen or dot. "M.irfan Maulana" → "M. Irfan Maulana",
 * "Faishal Mufied Al-anshary" → "Faishal Mufied Al-Anshary", "Fa'rifah" stays.
 * Never used as a key.
 */
export function formatLecturerName(name: string): string {
  let out = name.replace(/\s+/g, " ").trim();
  const lead = out.replace(LEADING_TITLE, "");
  if (isLecturerName(lead)) out = lead;
  const m = out.match(TRAILING_DEGREE);
  if (m && isDegreeChunk(m[1])) {
    const rest = out.slice(0, m.index);
    if (isLecturerName(rest)) out = rest;
  }
  out = out.replace(/[\s.,;-]+$/, "");
  out = out.replace(/\.(?=[A-Za-z])/g, ". ");
  return out.replace(
    /(^|[\s\-.])([a-z])/g,
    (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`,
  );
}

/**
 * Profile URL. The path keeps the catalog spelling (not the display form) because
 * Beranda and old links use it, and `/dosen/[name]` resolves it through `lecturerKey`.
 */
export function lecturerHref(
  displayName: string,
  context?: { q?: string; topik?: string; prodi?: string },
): string {
  const params = new URLSearchParams();
  if (context?.q) params.set("q", context.q);
  if (context?.topik) params.set("topik", context.topik);
  // Not used by the profile; carried so "Kembali ke hasil" restores the filter.
  if (context?.prodi) params.set("prodi", context.prodi);
  const qs = params.toString();
  return `/dosen/${encodeURIComponent(displayName)}${qs ? `?${qs}` : ""}`;
}
