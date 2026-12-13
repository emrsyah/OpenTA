/**
 * About 60% of thesis titles end with the submission form, e.g.
 * "… - Dalam bentuk buku karya ilmiah" or "… - Dalam bentuk pengganti sidang - Artikel
 * Jurnal" (sometimes cut short or doubled). That is catalog bookkeeping, not part of the
 * title: it is split off for display and shown as its own field.
 */
/**
 * Author names are often stored in capitals ("ANANDITA PRAKARSA MAULIDA"). Names, unlike
 * titles, carry no acronyms, so an all-caps name is shown in name case. Mixed-case names
 * are left exactly as catalogued.
 */
export function tidyName(name: string): string {
  const clean = name.replace(/\s+/g, " ").trim();
  if (!/\p{Lu}/u.test(clean) || clean !== clean.toUpperCase()) return clean;
  return clean
    .toLowerCase()
    .replace(
      /(^|[\s'’.-])(\p{L})/gu,
      (_, sep: string, ch: string) => sep + ch.toUpperCase(),
    );
}

/**
 * Authors of a thesis. A thesis has one author, and about 140 rows store it as
 * "FAMILY, GIVEN"; splitting on ", " would make that two people. Only a value with
 * several commas is a list.
 */
export function thesisAuthors(raw: string | null | undefined): string[] {
  const value = raw?.replace(/\s+/g, " ").trim();
  if (!value) return [];
  const parts = value.split(", ").filter(Boolean);
  return (parts.length === 2 ? [value] : parts).map(tidyName);
}

// "- Dalam bentuk …", also when the catalog's length limit cut it ("- Dalam bentu").
/** The title without the submission form: what every screen shows. */
export const displayTitle = (raw: string) => splitTitle(raw).title;

const FORM_RE = /\s*-\s*Dalam\s+ben(?:t(?:uk?)?)?(?=\s|$)(.*)$/i;

export function splitTitle(raw: string): {
  title: string;
  form: string | null;
} {
  const text = raw.replace(/\s+/g, " ").trim();
  const m = text.match(FORM_RE);
  if (!m || m.index === undefined || m.index === 0)
    return { title: text, form: null };
  const form = m[1]
    .split(/\s*-\s*Dalam\s+bentuk\s*/i)[0]
    .replace(/^\s*-?\s*/, "")
    .trim();
  return {
    title: text.slice(0, m.index).trim(),
    form: form ? form.charAt(0).toUpperCase() + form.slice(1) : null,
  };
}
