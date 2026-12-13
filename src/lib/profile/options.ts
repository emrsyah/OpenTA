/**
 * Student profile (data-ai-architecture §7): the fixed choices, limits and validation.
 * Client-safe: the onboarding dialog, the Akun page and /api/profile all use this file.
 */
import { z } from "zod";

/**
 * Faculties as listed on telkomuniversity.ac.id ("8 Fakultas", checked 13 Dec 2026).
 * The catalog has no faculty column and the programme-to-faculty mapping keeps moving
 * (Administrasi Bisnis moved to FEB in 2024), so the student picks it; we never derive it.
 */
export const FACULTIES = [
  "Fakultas Teknik Elektro",
  "Fakultas Rekayasa Industri",
  "Fakultas Informatika",
  "Fakultas Ekonomi dan Bisnis",
  "Fakultas Komunikasi dan Ilmu Sosial",
  "Fakultas Industri Kreatif",
  "Fakultas Ilmu Terapan",
  "Fakultas Kedokteran",
] as const;
export type Faculty = (typeof FACULTIES)[number];

/** Thesis stages, in order. Stored as text; the keys are the contract with saved rows. */
export const PROFILE_STAGES = [
  {
    value: "belum_mulai",
    label: "Belum mulai",
    description: "Masih melihat-lihat sebelum semester TA",
  },
  {
    value: "cari_topik",
    label: "Cari topik",
    description: "Mencari topik dan celah yang masih jarang diteliti",
  },
  {
    value: "proposal",
    label: "Proposal",
    description: "Menyusun latar belakang, rumusan masalah dan metode",
  },
  {
    value: "penelitian",
    label: "Penelitian",
    description: "Mengumpulkan data, membangun dan menguji",
  },
  {
    value: "sidang",
    label: "Menjelang sidang",
    description: "Merapikan laporan dan bersiap sidang",
  },
] as const;
export type ProfileStage = (typeof PROFILE_STAGES)[number]["value"];

const STAGE_VALUES = PROFILE_STAGES.map((s) => s.value) as [
  ProfileStage,
  ...ProfileStage[],
];

export const stageLabel = (stage: ProfileStage | null | undefined) =>
  PROFILE_STAGES.find((s) => s.value === stage)?.label ?? null;

export const INTERESTS_MAX = 5;
export const INTEREST_MAX_LENGTH = 40;
export const COHORT_MIN = 2010;

/** The newest cohort that can exist: this year's intake. */
export const cohortMax = (now = new Date()) => now.getFullYear();

/** Years for the Angkatan select, newest first. */
export function cohortYears(now = new Date()): number[] {
  const years: number[] = [];
  for (let y = cohortMax(now); y >= COHORT_MIN; y--) years.push(y);
  return years;
}

/** Control, format and line/paragraph separator characters. */
const UNSAFE_CHARS = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu;

/**
 * One interest as typed: unsafe characters become spaces, runs of space collapse, and it
 * is cut to the limit. It is shown back to the student and read by the chat agent, so
 * nothing that could break a line survives.
 */
export function cleanInterest(raw: string): string {
  return raw
    .replace(UNSAFE_CHARS, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, INTEREST_MAX_LENGTH)
    .trim();
}

/** Cleaned, without empties or case-insensitive repeats, at most INTERESTS_MAX. */
export function cleanInterests(list: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const value = cleanInterest(raw);
    const key = value.toLocaleLowerCase("id");
    if (value.length < 2 || seen.has(key)) continue;
    seen.add(key);
    out.push(value);
    if (out.length === INTERESTS_MAX) break;
  }
  return out;
}

/** Programme keys come from programOf() slugs, e.g. "s1-informatika-purwokerto". */
export const PROGRAM_KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The editable fields. Every one may be empty. */
export const profileFieldsSchema = z.object({
  faculty: z.enum(FACULTIES).nullable(),
  program: z.string().max(120).regex(PROGRAM_KEY).nullable(),
  cohortYear: z
    .number()
    .int()
    .min(COHORT_MIN)
    .refine((y) => y <= cohortMax(), "Angkatan belum ada")
    .nullable(),
  stage: z.enum(STAGE_VALUES).nullable(),
  // Raw strings are checked loosely, then cleaned: a long paste is cut, not rejected.
  interests: z
    .array(z.string().max(200))
    .max(20)
    .transform((list) => cleanInterests(list)),
});
export type ProfileFields = z.output<typeof profileFieldsSchema>;

/** PUT /api/profile body: new field values and/or an onboarding outcome. */
export const profileUpdateSchema = z
  .object({
    fields: profileFieldsSchema.optional(),
    onboarding: z.enum(["done", "skipped"]).optional(),
  })
  .refine((b) => b.fields || b.onboarding, "Nothing to update");
export type ProfileUpdate = z.input<typeof profileUpdateSchema>;

/** What /api/profile returns. */
export interface StudentProfile extends ProfileFields {
  /** Readable programme name, or null when the key is no longer in the catalog list. */
  programLabel: string | null;
  /** Theses of this programme in the catalog. */
  programCount: number | null;
  onboardedAt: string | null;
  skippedAt: string | null;
}

export const EMPTY_FIELDS: ProfileFields = {
  faculty: null,
  program: null,
  cohortYear: null,
  stage: null,
  interests: [],
};

export function fieldsOf(p: StudentProfile | null | undefined): ProfileFields {
  if (!p) return EMPTY_FIELDS;
  return {
    faculty: p.faculty,
    program: p.program,
    cohortYear: p.cohortYear,
    stage: p.stage,
    interests: p.interests,
  };
}

export function sameFields(a: ProfileFields, b: ProfileFields): boolean {
  return (
    a.faculty === b.faculty &&
    a.program === b.program &&
    a.cohortYear === b.cohortYear &&
    a.stage === b.stage &&
    a.interests.length === b.interests.length &&
    a.interests.every((x, i) => x === b.interests[i])
  );
}

/** The onboarding has been answered (finished or skipped): never show it again. */
export const onboardingSettled = (p: StudentProfile | null | undefined) =>
  !!p && (p.onboardedAt !== null || p.skippedAt !== null);
