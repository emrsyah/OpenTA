import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teach tailwind-merge the custom theme tokens from globals.css, otherwise
// `shadow-raised` is read as a shadow *colour* and never conflicts with
// `shadow-none` / `shadow-sm` passed in by a caller.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      shadow: ["raised", "card", "menu", "modal", "primary"],
      ease: ["snappy", "move", "drawer"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
