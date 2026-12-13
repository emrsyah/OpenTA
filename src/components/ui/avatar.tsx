"use client";

import { Avatar as AvatarPrimitive } from "radix-ui";
import type * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Board 05e avatar: a well circle with 2 initials, 500 ink-11.
 * 28 in lists (11px), 36 in cards (13px), 56 on profiles (18px). Only real photos, never fake ones.
 */
function Avatar({
  className,
  size = "default",
  ...props
}: React.ComponentProps<typeof AvatarPrimitive.Root> & {
  size?: "sm" | "default" | "lg";
}) {
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      data-size={size}
      className={cn(
        "group/avatar relative flex shrink-0 overflow-hidden rounded-full select-none",
        "data-[size=sm]:size-7 data-[size=default]:size-9 data-[size=lg]:size-14",
        className,
      )}
      {...props}
    />
  );
}

function AvatarImage({
  className,
  ...props
}: React.ComponentProps<typeof AvatarPrimitive.Image>) {
  return (
    <AvatarPrimitive.Image
      data-slot="avatar-image"
      className={cn("aspect-square size-full object-cover", className)}
      {...props}
    />
  );
}

function AvatarFallback({
  className,
  ...props
}: React.ComponentProps<typeof AvatarPrimitive.Fallback>) {
  return (
    <AvatarPrimitive.Fallback
      data-slot="avatar-fallback"
      className={cn(
        "flex size-full items-center justify-center rounded-full bg-well font-medium text-ink-11 uppercase",
        "group-data-[size=sm]/avatar:text-[11px] group-data-[size=default]/avatar:text-meta group-data-[size=lg]/avatar:text-lg",
        className,
      )}
      {...props}
    />
  );
}

/** Overlapping group: 6px overlap, each ringed in the surface colour. */
function AvatarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group"
      className={cn(
        "flex -space-x-1.5 *:data-[slot=avatar]:ring-1 *:data-[slot=avatar]:ring-raised",
        className,
      )}
      {...props}
    />
  );
}

/** "HW" from "Dr. Hendra Wibowo, M.Kom.": drops titles, takes first + last word. */
function initials(name: string): string {
  const words = name
    .replace(/,.*$/, "")
    .split(/\s+/)
    .filter((w) => w && !/\.$/.test(w));
  if (words.length === 0) return "";
  const first = words[0][0] ?? "";
  const last = words.length > 1 ? (words[words.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}

export { Avatar, AvatarFallback, AvatarGroup, AvatarImage, initials };
