/**
 * Utility functions for parsing and normalizing lecturer (dosen) names
 * from the catalog editor field
 */

/**
 * Academic titles commonly found in Indonesian academic settings
 */
const ACADEMIC_TITLES = [
  // Bachelor's
  "S.T.P",
  "S.T",
  "S.Tr.T",
  "S.Kom",
  "S.I.Kom",
  "S.Si",
  "S.E",
  "S.Ak",
  "S.Pd",
  "S.Sos",
  "S.Hut",
  "S.P",
  "S.Agr",
  "S.Ds",
  "S.Sn",
  "S.H",
  "S.Psi",
  "S.AB",
  // Master's
  "M.Sc",
  "M.Kom",
  "M.I.Kom",
  "M.T",
  "M.Si",
  "M.Eng",
  "M.B.A",
  "M.BA",
  "MBA",
  "M.M",
  "M.Pd",
  "M.A",
  "M.Ak",
  "M.Sos",
  "M.Ds",
  "M.Sn",
  "M.H",
  "M.Psi",
  "M.AB",
  // Doctoral and professional
  "Ph.D",
  "Dr",
  "Drs",
  "Dra",
  "Prof",
  "Ir",
  "Apt",
  // Dotless spellings seen in the catalog
  "ST",
  "MT",
  "SE",
  "MM",
  "MSc",
];

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A title only counts as a whole token: preceded by start/space/comma/semicolon and
 * followed by an optional dot, then end/space/comma/semicolon. The old pattern used
 * unescaped dots without boundaries, so "M.A" matched "mma" in "Muhammad"
 * ("Muhad") and "Meta Kallista" became "A Kallista".
 */
const TITLE_REGEX = new RegExp(
  `(?<=^|[\\s,;])(?:${ACADEMIC_TITLES.map(escapeRegex).join("|")})\\.?(?=$|[\\s,;])`,
  "gi",
);

/**
 * Parse editor field into individual lecturer names
 * Handles various formats like:
 * - "Hendri Tanjung, Lisa Listiana"
 * - "Isnaini Nursusilawati,S.T.,M.Sc"
 * - "Dr. Hendri Tanjung; Lisa Listiana, M.Kom"
 *
 * @param editor - Raw editor string from catalog
 * @returns Array of cleaned lecturer names
 */
export function parseEditorField(editor: string | null): string[] {
  if (!editor || editor.trim() === "") {
    return [];
  }

  // Split by common delimiters: comma, semicolon, ampersand, "dan"
  const rawNames = editor.split(/[,;]|\band\b|&/i);

  return rawNames
    .map((name) => normalizeLecturerName(name))
    .filter((name) => name !== null) as string[];
}

/**
 * Normalize a single lecturer name by:
 * - Trimming whitespace
 * - Removing academic titles
 * - Standardizing spacing
 * - Title casing
 *
 * @param name - Raw name string
 * @returns Cleaned name or null if invalid
 */
export function normalizeLecturerName(name: string): string | null {
  if (!name || name.trim() === "") {
    return null;
  }

  let cleaned = name
    .trim()
    // Remove academic titles
    .replace(TITLE_REGEX, "")
    // Clean up multiple spaces
    .replace(/\s+/g, " ")
    // Remove leading/trailing punctuation
    .replace(/^[\s,.;-]+|[\s,.;-]+$/g, "")
    .trim();

  // Skip if too short (probably not a real name)
  if (cleaned.length < 3) {
    return null;
  }

  // Title case the name
  cleaned = toTitleCase(cleaned);

  return cleaned;
}

/**
 * Dedupe key for a lecturer: lowercase letters and single spaces only.
 * `lecturers.name_norm` holds this value (scripts/build-lecturers.ts), so a display
 * name from any page or old link resolves to the same row.
 */
export function lecturerKey(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Convert string to title case
 * "hendri tanjung" -> "Hendri Tanjung"
 */
function toTitleCase(str: string): string {
  return str
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
