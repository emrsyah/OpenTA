/**
 * Literatur review pieces that both the server and the browser use. No server imports
 * here: client components import this file.
 */
import { z } from "zod";
import type { CriterionKind } from "@/db/schema/review";
import type { WorkKind } from "@/lib/research/types";

/** Criteria checked in each abstract; year and type are catalog filters. */
export const CHECKED_KINDS = ["topic", "method", "free"] as const;

export const isCheckedKind = (k: string) =>
  (CHECKED_KINDS as readonly string[]).includes(k);

export const WORK_KINDS = [
  "ta_d3",
  "skripsi",
  "tesis",
  "disertasi",
  "buku",
  "jurnal",
  "lainnya",
] as const satisfies readonly WorkKind[];

/** One criterion as the editor and the create call see it. */
export const criterionInput = z.object({
  label: z.string().trim().min(1).max(200),
  kind: z.enum(["topic", "method", "free", "year", "type"]),
  required: z.boolean(),
  yearFrom: z.number().int().min(1950).max(2100).nullable().optional(),
  yearTo: z.number().int().min(1950).max(2100).nullable().optional(),
  kinds: z.array(z.enum(WORK_KINDS)).nullable().optional(),
});
export type CriterionInput = z.infer<typeof criterionInput>;

export const KIND_TEXT: Record<CriterionKind, string> = {
  topic: "Topik",
  method: "Metode",
  free: "Bebas",
  year: "Tahun",
  type: "Jenis",
};

export function yearLabel(from: number | null, to: number | null): string {
  if (from && to) return `Terbit ${from}–${to}`;
  if (from) return `Terbit ${from} atau setelahnya`;
  if (to) return `Terbit ${to} atau sebelumnya`;
  return "Semua tahun";
}

/** Workspace tabs, in order; the URL's ?tab= picks one. */
export const TABS = ["ringkasan", "saring", "matriks", "sintesis"] as const;
export type Tab = (typeof TABS)[number];
export const isTab = (v: unknown): v is Tab => TABS.includes(v as Tab);

/** Screening lanes the workspace runs side by side (each takes every SLOTS-th rank). */
export const SLOTS = 3;

/**
 * Catalog titles of other copies carry a suffix: "- Dalam bentuk buku karya ilmiah",
 * "- Dalam bentuk pengganti sidang - Artikel Jurnal".
 */
export function displayTitle(title: string) {
  return title.replace(/\s*-\s*dalam bentuk\b[\s\S]*$/i, "").trim();
}
