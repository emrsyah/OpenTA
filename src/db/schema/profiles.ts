import { pgTable, smallint, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "@/lib/auth/schema";

/**
 * One row per student (data-ai-architecture §7), created by scripts/add-user-profiles.ts.
 * Every field may be empty: without a profile the app uses its general defaults.
 * `interests_embedding` from §7 is left out until the DB has room for it.
 */
export const userProfiles = pgTable("user_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  faculty: text(),
  /** A programme key from the catalog list (src/lib/research/programs.ts). */
  program: text(),
  cohortYear: smallint("cohort_year"),
  /** One of PROFILE_STAGES (src/lib/profile/options.ts); validated in code, not by an enum. */
  stage: text(),
  interests: text().array().notNull().default([]),
  onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
  skippedAt: timestamp("skipped_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type UserProfileRow = typeof userProfiles.$inferSelect;
