"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useProfile } from "@/hooks/use-profile";
import { onboardingSettled } from "@/lib/profile/options";
import { OnboardingDialog } from "./onboarding-dialog";

/**
 * Shows the onboarding once, after sign-in: only when the profile request has answered and
 * the student has neither finished nor skipped it. A failed request shows nothing (it must
 * never block), and closing it hides it for the rest of the visit even if the save fails.
 */
export function OnboardingGate() {
  const router = useRouter();
  const pathname = usePathname();
  const { profile, loaded, error, save } = useProfile();
  const [closed, setClosed] = useState(false);

  // /dev pages are design tools; the flow would only get in the way there. Akun holds the
  // same questions (and its own "Ulangi pengenalan"), so two dialogs never stack.
  const due =
    loaded &&
    !error &&
    !onboardingSettled(profile) &&
    !pathname.startsWith("/dev") &&
    !pathname.startsWith("/akun");

  if (!due && !closed) return null;

  return (
    <OnboardingDialog
      open={due && !closed}
      profile={profile}
      save={save}
      onClose={(finished) => {
        setClosed(true);
        // Finished: land on Beranda, where the examples now follow the answers.
        if (finished && pathname !== "/") router.push("/");
      }}
    />
  );
}
