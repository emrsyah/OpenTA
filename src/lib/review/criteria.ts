/**
 * Proposes the first criteria and search queries for a new review project. The student
 * edits them before the project is made; nothing here is stored.
 */
import { generateText, Output } from "ai";
import { z } from "zod";
import { getModel, STRUCTURED_CALL } from "@/lib/ai/model";
import { type CriterionInput, yearLabel } from "./shared";

const proposalSchema = z.object({
  title: z
    .string()
    .describe(
      "The project's name: the research topic itself in Indonesian, 3 to 6 words, sentence case (only the first word and proper nouns capitalised). Example: 'IndoBERT untuk sentimen ulasan aplikasi'. Never about the review process.",
    ),
  criteria: z
    .array(
      z.object({
        label: z
          .string()
          .describe(
            "One condition a thesis must meet, as a short Indonesian phrase starting with a verb, checkable from its abstract. No prefix such as 'Topik:'. Examples: 'Membahas analisis sentimen ulasan aplikasi', 'Memakai model berbasis transformer', 'Memakai data dari Google Play Store'.",
          ),
        kind: z
          .enum(["topic", "method", "free"])
          .describe(
            "topic: what the thesis is about (exactly one criterion). method: the technique or model it uses. free: anything else, such as the data source, population, setting or what is evaluated.",
          ),
        required: z
          .boolean()
          .describe(
            "True only for what the question cannot do without: the topic, and a method or data source the question names. Details such as which metrics are reported are not required.",
          ),
      }),
    )
    .describe(
      "2 to 4 criteria taken from the question: one topic first, then the method and other conditions it names.",
    ),
  year_from: z
    .number()
    .int()
    .nullable()
    .describe("Only if the question names a start year or 'N tahun terakhir'."),
  year_to: z
    .number()
    .int()
    .nullable()
    .describe("Only if the question names an end year."),
  queries: z
    .array(z.string())
    .describe(
      "2 to 3 concise English search queries for the topic, the most direct first.",
    ),
});

export interface Proposal {
  title: string;
  criteria: CriterionInput[];
  queries: string[];
}

export async function proposeCriteria(
  question: string,
  signal?: AbortSignal,
): Promise<Proposal> {
  const year = new Date().getFullYear();
  const { output } = await generateText({
    model: getModel(),
    ...STRUCTURED_CALL,
    abortSignal: signal,
    output: Output.object({ schema: proposalSchema }),
    system: SYSTEM(year),
    prompt: `Research question: ${question}`,
  });

  const criteria: CriterionInput[] = output.criteria
    .map((c) => ({ ...c, label: cleanLabel(c.label) }))
    .filter((c) => c.label)
    .slice(0, 4)
    .map((c) => ({ label: c.label, kind: c.kind, required: c.required }));
  // Only one topic criterion: any further "topic" is a narrower condition.
  let topics = 0;
  for (const c of criteria) {
    if (c.kind === "topic" && topics++ > 0) c.kind = "free";
  }
  // A year range only when the question itself talks about years.
  if (
    (output.year_from || output.year_to) &&
    YEARS_IN_QUESTION.test(question)
  ) {
    const from = output.year_from ?? null;
    const to = output.year_to ?? null;
    criteria.push({
      label: yearLabel(from, to),
      kind: "year",
      required: true,
      yearFrom: from,
      yearTo: to,
    });
  }
  return {
    title: cleanTitle(output.title, question),
    criteria,
    queries: [
      ...new Set(output.queries.map((q) => q.trim()).filter(Boolean)),
    ].slice(0, 3),
  };
}

const SYSTEM = (
  year: number,
) => `You set up a literature review over the Telkom University thesis catalog for an Indonesian student. From the student's research question, write a project name, inclusion criteria that can be checked from a thesis abstract, and English search queries. The current year is ${year}.

Example. Question: "Bagaimana akurasi CNN untuk klasifikasi penyakit daun padi dari citra?"
{"title":"CNN untuk penyakit daun padi","criteria":[{"label":"Membahas klasifikasi penyakit daun padi","kind":"topic","required":true},{"label":"Memakai CNN atau turunannya","kind":"method","required":true},{"label":"Memakai data citra daun","kind":"free","required":false},{"label":"Melaporkan akurasi model","kind":"free","required":false}],"year_from":null,"year_to":null,"queries":["rice leaf disease classification CNN","paddy leaf disease image deep learning"]}

Rules: the name is the research topic, never about the review itself. Labels are plain phrases without a prefix like "Topik:". Exactly one topic criterion. Years only when the question names them. Queries in English.`;

const YEARS_IN_QUESTION = /\b(19|20)\d{2}\b|tahun terakhir|terbaru/i;
const PROCESS_WORDS = /kriteria|query|tinjauan literatur|literature review/i;

/** "Topik: analisis sentimen (Google Play)" → "Analisis sentimen (Google Play)". */
export function cleanLabel(label: string) {
  const s = label
    .replace(/^\s*(topik|metode|bebas|data|objek data|model)\s*:\s*/i, "")
    .trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** The model's name when it names the topic; otherwise the question, shortened. */
export function cleanTitle(title: string, question: string) {
  const t = title.trim();
  if (t && !PROCESS_WORDS.test(t) && t.length <= 80) {
    // Sentence case: keep words that are all caps or mixed (IndoBERT, CNN), lower the rest.
    return t
      .split(" ")
      .map((w, i) =>
        i === 0 || /[A-Z].*[A-Z]|\d/.test(w.slice(1)) || /^[A-Z]{2,}/.test(w)
          ? w
          : w.toLowerCase(),
      )
      .join(" ");
  }
  const q = question.replace(/[?.!]+$/, "").trim();
  return q.length > 60 ? `${q.slice(0, 57).replace(/\s+\S*$/, "")}…` : q;
}
