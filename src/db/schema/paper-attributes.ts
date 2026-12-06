/**
 * Structured attributes extracted once per thesis abstract (src/lib/research/enrich.ts).
 * Filled by scripts/enrich-batch.ts. Every key figure was checked against the abstract
 * before it was stored; figures that failed the check are kept in `dropped` for audit.
 */
import {
  index,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type { EnrichOutput } from "@/lib/research/enrich";
import { catalog } from "./catalog";

export const paperAttributes = pgTable(
  "paper_attributes",
  {
    catalogId: integer("catalog_id")
      .primaryKey()
      .references(() => catalog.id, { onDelete: "cascade" }),
    researchType: text("research_type").notNull(),
    problem: text().notNull(),
    methods: text().array().notNull(),
    dataSource: text("data_source"),
    findings: text(),
    keyFigures: jsonb("key_figures")
      .$type<EnrichOutput["key_figures"]>()
      .notNull(),
    keywords: text().array().notNull(),
    language: text().notNull(),
    /** Figures the model gave that failed the quote check. */
    dropped: jsonb().$type<Array<{ display: string; reason: string }>>(),
    /** "haiku-agent" (backfill via Claude Code sub-agents) or "openrouter". */
    method: text().notNull(),
    model: text().notNull(),
    promptVersion: smallint("prompt_version").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("paper_attributes_research_type_idx").on(t.researchType)],
);

export type PaperAttributes = typeof paperAttributes.$inferSelect;
