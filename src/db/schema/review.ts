/**
 * Literatur review: one project = one research question (docs/plans/2026-12-06-data-ai-architecture.md §4).
 * Created by scripts/add-review-tables.ts (additive; touches no existing table).
 */

import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { user } from "@/lib/auth/schema";
import { catalog } from "./catalog";

export type CriterionKind = "topic" | "method" | "free" | "year" | "type";
export type Decision = "pending" | "include" | "maybe" | "exclude";
export type Met = "yes" | "partial" | "no";

export const reviewProjects = pgTable(
  "review_projects",
  {
    id: serial().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text().notNull(),
    question: text().notNull(),
    /** Where it started: Beranda (a conversation), a collection, a gap, or empty. */
    origin: jsonb().$type<{ kind: string; ref?: string | null }>().notNull(),
    /** English search queries the candidates were found with. */
    queries: text().array().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("review_projects_user_idx").on(t.userId)],
);

export const reviewCriteria = pgTable(
  "review_criteria",
  {
    id: serial().primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => reviewProjects.id, { onDelete: "cascade" }),
    position: smallint().notNull(),
    label: text().notNull(),
    kind: text().$type<CriterionKind>().notNull(),
    /** Topic/method/free only: checked in each abstract, with a quote. */
    required: boolean().notNull(),
    /** Year/type only: a catalog filter, never checked by the model. */
    filter: jsonb().$type<{
      yearFrom?: number;
      yearTo?: number;
      kinds?: string[];
    }>(),
  },
  (t) => [index("review_criteria_project_idx").on(t.projectId)],
);

export const reviewPapers = pgTable(
  "review_papers",
  {
    projectId: integer("project_id")
      .notNull()
      .references(() => reviewProjects.id, { onDelete: "cascade" }),
    catalogId: integer("catalog_id")
      .notNull()
      .references(() => catalog.id, { onDelete: "cascade" }),
    addedVia: text("added_via").notNull(),
    /** Search rank (1 = best), so the queue starts with the closest papers. */
    rank: integer().notNull(),
    retrievalScore: real("retrieval_score"),
    decision: text().$type<Decision>().default("pending").notNull(),
    excludeReason: text("exclude_reason"),
    note: text(),
    /** From the criterion checks, by rule (never by the model). Null until checked. */
    suggestion: text().$type<Exclude<Decision, "pending">>(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.catalogId] }),
    index("review_papers_decision_idx").on(t.projectId, t.decision),
  ],
);

export const criterionChecks = pgTable(
  "criterion_checks",
  {
    projectId: integer("project_id").notNull(),
    catalogId: integer("catalog_id").notNull(),
    criterionId: integer("criterion_id")
      .notNull()
      .references(() => reviewCriteria.id, { onDelete: "cascade" }),
    met: text().$type<Met>().notNull(),
    /** Exact words from the abstract; null when the model's quote was not found there. */
    quote: text(),
    note: text(),
    model: text().notNull(),
    promptVersion: smallint("prompt_version").notNull(),
    checkedAt: timestamp("checked_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.catalogId, t.criterionId] }),
    index("criterion_checks_paper_idx").on(t.projectId, t.catalogId),
  ],
);

export type CellStatus = "needs_check" | "verified" | "not_in_abstract";
export type ValueKind = "text" | "number" | "list";
export type PresetKey = "methods" | "data" | "figures" | "findings";

/** Matriks columns. Preset ones read paper_attributes; the rest are filled by the model. */
export const extractionColumns = pgTable(
  "extraction_columns",
  {
    id: serial().primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => reviewProjects.id, { onDelete: "cascade" }),
    position: smallint().notNull(),
    label: text().notNull(),
    instruction: text(),
    valueKind: text("value_kind").$type<ValueKind>().notNull(),
    preset: text().$type<PresetKey>(),
  },
  (t) => [
    index("extraction_columns_project_idx").on(t.projectId),
    uniqueIndex("extraction_columns_preset_uq")
      .on(t.projectId, t.preset)
      .where(sql`${t.preset} is not null`),
  ],
);

/**
 * One cell per (column, paper). For a preset column a row exists only when the student
 * edited or confirmed it. `cache_key` lets the same instruction on the same paper be
 * reused across projects instead of asking the model again.
 */
export const extractionCells = pgTable(
  "extraction_cells",
  {
    columnId: integer("column_id")
      .notNull()
      .references(() => extractionColumns.id, { onDelete: "cascade" }),
    catalogId: integer("catalog_id").notNull(),
    value: text(),
    valueNum: real("value_num"),
    quote: text(),
    note: text(),
    status: text().$type<CellStatus>().notNull(),
    editedByUser: boolean("edited_by_user").default(false).notNull(),
    cacheKey: text("cache_key"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.columnId, t.catalogId] }),
    index("extraction_cells_cache_idx").on(t.cacheKey),
  ],
);

/** Groups of papers by catalog id; every list was checked against the project. */
export interface SynthesisContent {
  themes: Array<{ title: string; summary: string; papers: number[] }>;
  conflicts: Array<{
    question: string;
    sides: Array<{ claim: string; papers: number[] }>;
    cause: string | null;
  }>;
  outline: Array<{ title: string; note: string | null; papers: number[] }>;
  methods: Array<{ label: string; papers: number[] }>;
  data: Array<{ label: string; papers: number[] }>;
}

/** Sintesis, versioned: a new row each time the student asks for it again. */
export const reviewSyntheses = pgTable(
  "review_syntheses",
  {
    id: serial().primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => reviewProjects.id, { onDelete: "cascade" }),
    /** The included papers it was made from, to tell when it is out of date. */
    paperIds: integer("paper_ids").array().notNull(),
    content: jsonb().$type<SynthesisContent>().notNull(),
    model: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("review_syntheses_project_idx").on(t.projectId, t.createdAt)],
);

export type ReviewProject = typeof reviewProjects.$inferSelect;
export type ReviewCriterion = typeof reviewCriteria.$inferSelect;
export type ReviewPaper = typeof reviewPapers.$inferSelect;
export type CriterionCheck = typeof criterionChecks.$inferSelect;
