/**
 * Supervisors (dosen pembimbing) derived from `catalog.editor`.
 * Created and refreshed by scripts/build-lecturers.ts (idempotent; re-run after new catalog rows).
 */
import {
  halfvec,
  index,
  integer,
  pgTable,
  primaryKey,
  serial,
  smallint,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { catalog } from "./catalog";

export const lecturers = pgTable("lecturers", {
  id: serial().primaryKey(),
  /** Lowercase, letters only: the dedupe key. */
  nameNorm: text("name_norm").notNull().unique(),
  /** Most common cleaned spelling, titles removed. */
  displayName: text("display_name").notNull(),
  thesisCount: integer("thesis_count").notNull().default(0),
  firstYear: smallint("first_year"),
  lastYear: smallint("last_year"),
  /** Mean embedding of supervised theses: "is this lecturer close to my topic?". */
  centroid: halfvec({ dimensions: 1024 }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const paperSupervisors = pgTable(
  "paper_supervisors",
  {
    catalogId: integer("catalog_id")
      .notNull()
      .references(() => catalog.id, { onDelete: "cascade" }),
    lecturerId: integer("lecturer_id")
      .notNull()
      .references(() => lecturers.id, { onDelete: "cascade" }),
    /** 1 = first name in the editor field (usually pembimbing 1). */
    position: smallint().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.catalogId, t.lecturerId] }),
    index("paper_supervisors_lecturer_idx").on(t.lecturerId),
  ],
);

export type Lecturer = typeof lecturers.$inferSelect;
