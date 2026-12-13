/**
 * Citation formats for catalog papers (Telkom University repository theses).
 * Pure: shared by the Beranda reference panel and Koleksi (daftar pustaka, exports).
 * Catalog author names are "Given Family" ("Rizky Aditya Pratama").
 */

export interface CiteInput {
  title: string;
  authors: string[];
  year: number | null;
  /** Readable work kind: "Skripsi", "Tesis", "TA (D3)"… */
  kind?: string | null;
  accessLink?: string | null;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

function nameParts(name: string): { family: string; given: string[] } {
  const trimmed = name.trim();
  // Already "Family, Given".
  if (trimmed.includes(",")) {
    const [family, given = ""] = trimmed.split(",", 2);
    return {
      family: family.trim(),
      given: given.trim().split(/\s+/).filter(Boolean),
    };
  }
  const parts = trimmed.split(/\s+/).filter(Boolean);
  return { family: parts.at(-1) ?? "", given: parts.slice(0, -1) };
}

/** "Pratama, R. A." from "Rizky Aditya Pratama". */
function apaName(name: string): string {
  const { family, given } = nameParts(name);
  if (!given.length) return name.trim();
  const initials = given.map((p) => `${p.charAt(0).toUpperCase()}.`).join(" ");
  return `${cap(family)}, ${initials}`;
}

/** APA 7 for a thesis in the Telkom University repository. */
export function apaCitation(p: CiteInput): string {
  const authors = p.authors.map(apaName);
  const who =
    authors.length > 1
      ? `${authors.slice(0, -1).join(", ")}, & ${authors.at(-1)}`
      : (authors[0] ?? "Tanpa nama");
  const kind = p.kind ? ` [${p.kind}, Telkom University]` : "";
  const link = p.accessLink ? ` ${p.accessLink}` : "";
  return `${who} (${p.year ?? "t.t."}). ${p.title.trim()}${kind}.${link}`;
}

/** A reference list: APA entries sorted by author, one blank line apart. */
export function apaList(papers: CiteInput[]): string {
  return papers
    .map(apaCitation)
    .sort((a, b) => a.localeCompare(b, "id"))
    .join("\n\n");
}

/** "Pratama 2023": the first author's family name + year. */
export function citeLabel(p: Pick<CiteInput, "authors" | "year">): string {
  const family = p.authors[0] ? nameParts(p.authors[0]).family : "";
  const name = family ? cap(family) : "Tanpa nama";
  return p.year ? `${name} ${p.year}` : name;
}

// ── IEEE ────────────────────────────────────────────────────────────

const DEGREE: Record<string, string> = {
  Skripsi: "Skripsi S1",
  Tesis: "Tesis S2",
  Disertasi: "Disertasi S3",
  "TA (D3)": "Tugas Akhir D3",
};

/** "R. A. Pratama" */
function ieeeName(name: string): string {
  const { given, family } = nameParts(name);
  const initials = given.map((g) => `${g.charAt(0).toUpperCase()}.`).join(" ");
  return [initials, cap(family)].filter(Boolean).join(" ");
}

/** IEEE reference for a thesis: authors, "Title," degree, institution, year, link. */
export function ieeeCitation(p: CiteInput): string {
  const names = p.authors.map(ieeeName);
  const who =
    names.length > 2
      ? `${names.slice(0, -1).join(", ")}, and ${names.at(-1)}`
      : names.length === 2
        ? `${names[0]} and ${names[1]}`
        : (names[0] ?? "Tanpa nama");
  const degree = p.kind ? `${DEGREE[p.kind] ?? p.kind}, ` : "";
  const link = p.accessLink ? ` [Online]. Available: ${p.accessLink}` : "";
  // "t.t." (tanpa tahun) already ends the sentence.
  const year = p.year ? `${p.year}.` : "t.t.";
  return `${who}, "${p.title.trim()}," ${degree}Telkom University, Bandung, ${year}${link}`;
}

// ── BibTeX ──────────────────────────────────────────────────────────

const BIB_SPECIAL = /[\\{}&%$#_^~]/g;
const BIB_ESCAPE: Record<string, string> = {
  "\\": "\\textbackslash{}",
  "{": "\\{",
  "}": "\\}",
  "&": "\\&",
  "%": "\\%",
  $: "\\$",
  "#": "\\#",
  _: "\\_",
  "^": "\\^{}",
  "~": "\\~{}",
};
const bibText = (s: string) =>
  s
    .replace(/\s+/g, " ")
    .trim()
    .replace(BIB_SPECIAL, (c) => BIB_ESCAPE[c]);

/** Entry type + the `type` label standard styles print in its place. */
function bibType(kind: string | null | undefined): {
  entry: string;
  label?: string;
} {
  switch (kind) {
    case "Skripsi":
      return { entry: "mastersthesis", label: "Skripsi" };
    case "TA (D3)":
      return { entry: "mastersthesis", label: "Tugas Akhir" };
    case "Tesis":
      return { entry: "mastersthesis", label: "Tesis" };
    case "Disertasi":
      return { entry: "phdthesis", label: "Disertasi" };
    default:
      return { entry: "misc" };
  }
}

function bibKey(p: CiteInput, taken: Set<string>): string {
  const family = p.authors[0] ? nameParts(p.authors[0]).family : "anon";
  const word =
    p.title
      .normalize("NFD")
      .replace(/[^\w\s]/g, "")
      .split(/\s+/)
      .find((w) => w.length > 3) ?? "";
  const base =
    `${family}${p.year ?? ""}${word}`
      .normalize("NFD")
      .replace(/[^A-Za-z0-9]/g, "")
      .toLowerCase() || "paper";
  // Same author, year and word: pratama2023analisis, …a, …b (then numbers).
  let key = base;
  for (let i = 0; taken.has(key); i++)
    key = `${base}${i < 26 ? String.fromCharCode(97 + i) : i}`;
  taken.add(key);
  return key;
}

/** BibTeX entries; theses use `type` so standard styles print "Skripsi" etc. */
export function bibtexList(papers: CiteInput[]): string {
  const taken = new Set<string>();
  return papers
    .map((p) => {
      const { entry, label } = bibType(p.kind);
      const authors = p.authors
        .map((a) => {
          const { family, given } = nameParts(a);
          return given.length
            ? `${bibText(cap(family))}, ${bibText(given.join(" "))}`
            : bibText(a);
        })
        .join(" and ");
      const fields: Array<[string, string | number | null | undefined]> = [
        ["author", authors || null],
        ["title", `{${bibText(p.title)}}`],
        ["year", p.year],
        entry === "misc"
          ? ["howpublished", "Telkom University"]
          : ["school", "Telkom University"],
        ["type", label],
        ["url", p.accessLink ? p.accessLink.trim() : null],
      ];
      const body = fields
        .filter(([, v]) => v !== null && v !== undefined && v !== "")
        .map(([k, v]) => `  ${k} = {${v}}`)
        .join(",\n");
      return `@${entry}{${bibKey(p, taken)},\n${body}\n}`;
    })
    .join("\n\n");
}

// ── CSV ─────────────────────────────────────────────────────────────

/** RFC 4180 cell; a leading = + - @ is prefixed so spreadsheets never run it as a formula. */
function csvCell(value: string | number | null | undefined): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function csvTable(
  head: string[],
  rows: Array<Array<string | number | null | undefined>>,
): string {
  return [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
}
