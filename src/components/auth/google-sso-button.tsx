"use client";

import { Button } from "@/components/ui/button";
import { signInGoogle } from "@/lib/auth/client";

/**
 * Sign-in in the sidebar. Secondary, not primary: the page's own next step keeps the one black button.
 */
export const GoogleSsoButton = () => {
  return (
    <Button
      variant="secondary"
      onClick={() => signInGoogle()}
      className="w-full"
    >
      Masuk dengan Google
    </Button>
  );
};
