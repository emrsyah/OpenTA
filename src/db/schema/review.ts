/**
 * Literatur review: one project = one research question (docs/plans/2026-12-06-data-ai-architecture.md §4).
 * Created by scripts/add-review-tables.ts (additive; touches no existing table).
 */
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

export type ReviewProject = typeof reviewProjects.$inferSelect;
export type ReviewCriterion = typeof reviewCriteria.$inferSelect;
export type ReviewPaper = typeof reviewPapers.$inferSelect;
export type CriterionCheck = typeof criterionChecks.$inferSelect;
