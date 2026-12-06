/**
 * Topic canon: the OpenAlex taxonomy (CC0), pinned snapshot in data/openalex/.
 * Filled by scripts/classify-topics.ts, which also writes paper_topics.
 */
import {
  date,
  halfvec,
  index,
  integer,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
} from "drizzle-orm/pg-core";
import { catalog } from "./catalog";

export const canonTopics = pgTable(
  "canon_topics",
  {
    /** OpenAlex id, e.g. "T10346". */
    id: text().primaryKey(),
    nameEn: text("name_en").notNull(),
    /** Indonesian label, filled later for topics the corpus actually uses. */
    nameId: text("name_id"),
    subfieldId: text("subfield_id").notNull(),
    subfieldName: text("subfield_name").notNull(),
    fieldId: text("field_id").notNull(),
    fieldName: text("field_name").notNull(),
    domainId: text("domain_id").notNull(),
    domainName: text("domain_name").notNull(),
    description: text(),
    keywords: text().array(),
    embedding: halfvec({ dimensions: 1024 }),
    snapshotDate: date("snapshot_date").notNull(),
  },
  (t) => [index("canon_topics_subfield_idx").on(t.subfieldId)],
);

export const paperTopics = pgTable(
  "paper_topics",
  {
    catalogId: integer("catalog_id")
      .notNull()
      .references(() => catalog.id, { onDelete: "cascade" }),
    topicId: text("topic_id")
      .notNull()
      .references(() => canonTopics.id, { onDelete: "cascade" }),
    /** Cosine similarity between paper and topic embeddings. */
    score: real().notNull(),
    /** 1 = closest topic. */
    rank: smallint().notNull(),
    /** "embedding" now; "llm" if a model later re-picks among candidates. */
    method: text().notNull().default("embedding"),
  },
  (t) => [
    primaryKey({ columns: [t.catalogId, t.topicId] }),
    index("paper_topics_topic_idx").on(t.topicId),
  ],
);
