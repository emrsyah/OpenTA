/**
 * Profile data access. Every function takes the session user's id from the route and only
 * reads or writes that user's row; one statement each (the DB is ~250 ms away).
 */
import { eq, sql } from "drizzle-orm";
import type { PgUpdateSetSource } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { type UserProfileRow, userProfiles } from "@/db/schema/profiles";
import { hasReviewTables } from "@/lib/koleksi/server";
import { loadPrograms, type Program } from "@/lib/research/programs";
import {
  PROFILE_STAGES,
  type ProfileFields,
  type ProfileStage,
  type StudentProfile,
} from "./options";
import { studentContext } from "./suggestions";

export class InvalidProgramError extends Error {}

const STAGES = new Set<string>(PROFILE_STAGES.map((s) => s.value));

function toProfile(row: UserProfileRow, programs: Program[]): StudentProfile {
  const program = row.program
    ? programs.find((p) => p.value === row.program)
    : undefined;
  return {
    faculty: row.faculty as StudentProfile["faculty"],
    // A programme that left the catalog reads as unset, so the next save does not fail on
    // it. Kept when the list itself failed to load (empty), since nothing is known then.
    program: program || programs.length === 0 ? row.program : null,
    programLabel: program?.label ?? null,
    programCount: program?.count ?? null,
    cohortYear: row.cohortYear,
    // A stage this code no longer knows reads as unset rather than breaking the page.
    stage:
      row.stage && STAGES.has(row.stage) ? (row.stage as ProfileStage) : null,
    interests: row.interests,
    onboardedAt: row.onboardedAt?.toISOString() ?? null,
    skippedAt: row.skippedAt?.toISOString() ?? null,
  };
}

async function programsOrEmpty(): Promise<Program[]> {
  try {
    return await loadPrograms();
  } catch (error) {
    // The profile still loads; only the programme name is missing.
    console.error("[profile] programmes failed:", error);
    return [];
  }
}

/** The user's profile, or null when they have never saved or skipped one. */
export async function getProfile(
  userId: string,
): Promise<StudentProfile | null> {
  const [rows, programs] = await Promise.all([
    db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId))
      .limit(1),
    programsOrEmpty(),
  ]);
  return rows[0] ? toProfile(rows[0], programs) : null;
}

/**
 * Upsert the user's row. `fields` replaces every editable field; `onboarding` stamps the
 * first time the flow was finished or skipped (a later stamp never moves it).
 */
export async function saveProfile(
  userId: string,
  update: { fields?: ProfileFields; onboarding?: "done" | "skipped" },
): Promise<StudentProfile> {
  const programs = await loadPrograms();
  const { fields, onboarding } = update;
  if (fields?.program && !programs.some((p) => p.value === fields.program)) {
    throw new InvalidProgramError(fields.program);
  }
  const now = new Date();
  const values = {
    userId,
    ...(fields ?? {}),
    ...(onboarding === "done" ? { onboardedAt: now } : {}),
    ...(onboarding === "skipped" ? { skippedAt: now } : {}),
    updatedAt: now,
  };
  const set: PgUpdateSetSource<typeof userProfiles> = {
    ...(fields ?? {}),
    updatedAt: now,
  };
  // The first stamp wins; `excluded` is the row this insert proposed (a raw Date cannot be
  // bound inside sql``, the driver only takes strings there).
  if (onboarding === "done")
    set.onboardedAt = sql`coalesce(${userProfiles.onboardedAt}, excluded.onboarded_at)`;
  if (onboarding === "skipped")
    set.skippedAt = sql`coalesce(${userProfiles.skippedAt}, excluded.skipped_at)`;
  const [row] = await db
    .insert(userProfiles)
    .values(values)
    .onConflictDoUpdate({ target: userProfiles.userId, set })
    .returning();
  return toProfile(row, programs);
}

export interface AccountStats {
  conversations: number;
  saved: number;
  /** null when the Literatur review tables are not in this database. */
  reviews: number | null;
}

/** Real counts for the Akun header, in one statement. */
export async function accountStats(userId: string): Promise<AccountStats> {
  const reviews = await hasReviewTables();
  const [row] = await db.execute<{
    conversations: number;
    saved: number;
    reviews: number | null;
  }>(sql`
    select
      (select count(*)::int from conversations where user_id = ${userId}) as conversations,
      (select count(distinct catalog_id)::int from saved_papers where user_id = ${userId}) as saved,
      ${
        reviews
          ? sql`(select count(*)::int from review_projects where user_id = ${userId})`
          : sql`null::int`
      } as reviews`);
  return {
    conversations: row?.conversations ?? 0,
    saved: row?.saved ?? 0,
    reviews: row?.reviews ?? null,
  };
}

/** The chat agent's line about the student, or null (no row, or nothing filled in). */
export async function studentContextFor(
  userId: string,
): Promise<string | null> {
  try {
    const profile = await getProfile(userId);
    return studentContext(profile, { programLabel: profile?.programLabel });
  } catch (error) {
    // A missing profile never blocks an answer.
    console.error("[profile] context failed:", error);
    return null;
  }
}
