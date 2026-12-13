/**
 * IEEE and BibTeX entries for a thesis in the Telkom University repository.
 * APA lives with the Beranda citation chips (apaCitation in
 * src/components/beranda/report/citations.tsx); the name handling here matches it:
 * catalog names are "Given Family", with an occasional "Family, Given".
 */

export interface CiteInput {
  id: number;
  title: string;
  authors: string[];
  year: number | null;
  /** "Skripsi", "Tesis", "Disertasi", "TA (D3)". */
  kind: string;
  accessLink: string | null;
}

function nameParts(name: string): { given: string[]; family: string } {
  const clean = name.replace(/\s+/g, " ").trim();
  if (clean.includes(",")) {
    const [family, given] = clean.split(",", 2).map((s) => s.trim());
    return { given: given ? given.split(" ") : [], family };
  }
  const words = clean.split(" ").filter(Boolean);
  if (words.length < 2) return { given: [], family: clean };
  return { given: words.slice(0, -1), family: words.at(-1) ?? "" };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/** "R. A. Pratama" */
function ieeeName(name: string): string {
  const { given, family } = nameParts(name);
  const initials = given.map((g) => `${g.charAt(0).toUpperCase()}.`).join(" ");
  return [initials, cap(family)].filter(Boolean).join(" ");
}

const DEGREE: Record<string, string> = {
  Skripsi: "Skripsi S1",
  Tesis: "Tesis S2",
  Disertasi: "Disertasi S3",
  "TA (D3)": "Tugas Akhir D3",
};

/** IEEE reference for a thesis: authors, "Title," degree, institution, year, link. */
export function ieeeCitation(p: CiteInput): string {
  const names = p.authors.map(ieeeName);
  const who =
    names.length > 2
      ? `${names.slice(0, -1).join(", ")}, and ${names.at(-1)}`
      : names.length === 2
        ? `${names[0]} and ${names[1]}`
        : (names[0] ?? "Tanpa nama");
  const degree = DEGREE[p.kind] ?? p.kind;
  const link = p.accessLink ? ` [Online]. Available: ${p.accessLink}` : "";
  // "t.t." (tanpa tahun) already ends the sentence.
  const year = p.year ? `${p.year}.` : "t.t.";
  return `${who}, "${p.title.trim()}," ${degree}, Telkom University, Bandung, ${year}${link}`;
}

/** Characters BibTeX treats as syntax. */
function bibEscape(s: string): string {
  return s.replace(/([&%$#_{}])/g, "\\$1").replace(/~/g, "\\~{}");
}

function bibKey(p: CiteInput): string {
  const family = nameParts(p.authors[0] ?? "").family;
  const word =
    p.title
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .split(/[^a-z0-9]+/)
      .find((w) => w.length > 3) ?? "ta";
  const base = family
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]/g, "");
  return `${base || "openta"}${p.year ?? ""}${word}`;
}

/** BibTeX entry: @phdthesis for a dissertation, @mastersthesis (with a type) otherwise. */
export function bibtexCitation(p: CiteInput): string {
  const entry = p.kind === "Disertasi" ? "phdthesis" : "mastersthesis";
  const authors = p.authors
    .map((a) => {
      const { given, family } = nameParts(a);
      return given.length ? `${cap(family)}, ${given.join(" ")}` : family;
    })
    .join(" and ");
  // Values are escaped here; the title keeps an inner brace pair so BibTeX styles
  // do not lowercase it, and the URL is left raw (url fields are verbatim).
  const fields: Array<[string, string | null]> = [
    ["author", authors ? bibEscape(authors) : null],
    ["title", `{${bibEscape(p.title.trim())}}`],
    ["school", "Telkom University"],
    ["year", p.year ? String(p.year) : null],
    [
      "type",
      entry === "phdthesis" ? null : bibEscape(DEGREE[p.kind] ?? p.kind),
    ],
    ["url", p.accessLink],
  ];
  const body = fields
    .filter((f): f is [string, string] => !!f[1])
    .map(([k, v]) => `  ${k} = {${v}}`)
    .join(",\n");
  return `@${entry}{${bibKey(p)},\n${body}\n}`;
}
