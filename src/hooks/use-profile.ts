"use client";

import useSWR from "swr";
import { authClient } from "@/lib/auth/client";
import type { ProfileUpdate, StudentProfile } from "@/lib/profile/options";
import type { AccountStats } from "@/lib/profile/server";

export const PROFILE_KEY = "/api/profile";

type ProfileResponse = { profile: StudentProfile | null };
type StatsResponse = { stats: AccountStats };

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

/**
 * The signed-in student's profile (null until they save or skip once). One request shared
 * by the shell's onboarding gate, Beranda and Akun; nothing is fetched when signed out.
 */
export function useProfile() {
  const { data: session, isPending } = authClient.useSession();
  const signedIn = !!session?.user;
  const query = useSWR(
    signedIn ? PROFILE_KEY : null,
    getJson<ProfileResponse>,
    {
      revalidateOnFocus: false,
    },
  );

  const save = async (update: ProfileUpdate): Promise<StudentProfile> => {
    const res = await fetch(PROFILE_KEY, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(update),
    });
    if (!res.ok) throw new Error(String(res.status));
    const { profile } = (await res.json()) as { profile: StudentProfile };
    await query.mutate(
      { profile },
      {
        revalidate: false,
      },
    );
    return profile;
  };

  return {
    signedIn,
    /** Session or profile still loading. */
    isLoading: isPending || (signedIn && query.isLoading),
    profile: query.data?.profile ?? null,
    /** True once the profile request has answered (successfully). */
    loaded: query.data !== undefined,
    error: query.error as Error | undefined,
    retry: () => query.mutate(),
    save,
  };
}

/** Akun header counts; a separate key so Beranda never pays for them. */
export function useAccountStats(enabled: boolean) {
  return useSWR(
    enabled ? `${PROFILE_KEY}?stats=1` : null,
    getJson<StatsResponse>,
    {
      revalidateOnFocus: false,
    },
  );
}
