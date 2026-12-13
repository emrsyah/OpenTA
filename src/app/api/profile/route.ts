/**
 * The signed-in student's own profile. The user id always comes from the session, never the
 * request, so a student can only read and write their own row.
 *   GET            → { profile }            (null until they save or skip once)
 *   GET ?stats=1   → { stats }              (Akun header counts)
 *   PUT { fields?, onboarding? } → { profile }
 */
import { NextResponse } from "next/server";
import { body, guard, json, sessionUser } from "@/lib/koleksi/http";
import { profileUpdateSchema } from "@/lib/profile/options";
import {
  accountStats,
  getProfile,
  InvalidProgramError,
  saveProfile,
} from "@/lib/profile/server";

export async function GET(req: Request) {
  const user = await sessionUser(req);
  if (user instanceof NextResponse) return user;
  const withStats = new URL(req.url).searchParams.get("stats") === "1";
  return guard("read profile", async () =>
    // Akun already holds the profile from the plain request; stats come alone.
    json(
      withStats
        ? { stats: await accountStats(user) }
        : { profile: await getProfile(user) },
    ),
  );
}

export async function PUT(req: Request) {
  const user = await sessionUser(req);
  if (user instanceof NextResponse) return user;
  const input = await body(req, profileUpdateSchema);
  if (input instanceof NextResponse) return input;
  try {
    return json({ profile: await saveProfile(user, input) });
  } catch (error) {
    if (error instanceof InvalidProgramError) {
      return NextResponse.json(
        { error: "Program studi tidak dikenal" },
        { status: 400 },
      );
    }
    console.error("[profile] save:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
