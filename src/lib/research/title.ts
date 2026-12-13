/**
 * About 60% of thesis titles end with the submission form, e.g.
 * "… - Dalam bentuk buku karya ilmiah" or "… - Dalam bentuk pengganti sidang - Artikel
 * Jurnal" (sometimes cut short or doubled). That is catalog bookkeeping, not part of the
 * title: it is split off for display and shown as its own field.
 */
const FORM_RE = /\s+-\s+Dalam bentuk\b(.*)$/i;

export function splitTitle(raw: string): {
  title: string;
  form: string | null;
} {
  const text = raw.replace(/\s+/g, " ").trim();
  const m = text.match(FORM_RE);
  if (!m || m.index === undefined || m.index === 0)
    return { title: text, form: null };
  const form = m[1]
    .split(/\s+-\s+Dalam bentuk\s*/i)[0]
    .replace(/^\s*-?\s*/, "")
    .trim();
  return {
    title: text.slice(0, m.index).trim(),
    form: form ? form.charAt(0).toUpperCase() + form.slice(1) : null,
  };
}
