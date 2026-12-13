"use client";

import { useEffect, useState } from "react";

/**
 * Copy with inline feedback (DESIGN.md: never a toast for copy). The state shows on the
 * click and reverts after 1.6 s; "failed" if the clipboard refuses.
 */
export function useCopy() {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 1600);
    return () => clearTimeout(t);
  }, [state]);
  const copy = (text: string) => {
    setState("done");
    navigator.clipboard.writeText(text).catch(() => setState("failed"));
  };
  return [state, copy] as const;
}
