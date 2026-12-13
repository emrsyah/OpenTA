"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Copy without a toast (DESIGN.md never-ship list): the copy icon turns into a tick for
 * 1.6s. Both icons stay mounted and cross-fade (scale .25→1, blur 4→0); reduced motion
 * keeps only the fade. The label changes too, so the state is never motion-only.
 */
export function CopyButton({
  value,
  label = "Salin",
  className,
  size = "icon-xs",
}: {
  value: string;
  label?: string;
  className?: string;
  size?: "icon-xs" | "icon-sm";
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      return;
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1600);
  }

  const icon =
    "absolute inset-0 m-auto size-3.5 transition-[opacity,scale,filter] duration-200 ease-snappy motion-reduce:transition-opacity";
  return (
    <Button
      type="button"
      variant="ghost"
      size={size}
      onClick={copy}
      aria-label={copied ? "Tersalin" : label}
      title={copied ? "Tersalin" : label}
      className={cn(
        "relative text-ink-10 hover:text-ink-12 pointer-coarse:size-11",
        className,
      )}
    >
      <CopyIcon
        aria-hidden
        className={cn(
          icon,
          copied
            ? "scale-25 opacity-0 blur-[4px] motion-reduce:scale-100 motion-reduce:blur-none"
            : "scale-100 opacity-100 blur-none",
        )}
      />
      <CheckIcon
        aria-hidden
        className={cn(
          icon,
          "text-success-ink",
          copied
            ? "scale-100 opacity-100 blur-none"
            : "scale-25 opacity-0 blur-[4px] motion-reduce:scale-100 motion-reduce:blur-none",
        )}
      />
      <span aria-live="polite" className="sr-only">
        {copied ? "Tersalin" : ""}
      </span>
    </Button>
  );
}
