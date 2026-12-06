import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teach tailwind-merge the custom theme tokens from globals.css, otherwise
// `shadow-raised` is read as a shadow *colour* and never conflicts with
// `shadow-none` / `shadow-sm` passed in by a caller. The same goes for the type
// scale: unknown `text-body` is read as a colour and would drop `text-ink-12`.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "display",
        "page",
        "section",
        "card-title",
        "row",
        "read",
        "body",
        "meta",
        "tag",
      ],
      shadow: ["raised", "card", "menu", "modal", "primary"],
      ease: ["snappy", "move", "drawer"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
