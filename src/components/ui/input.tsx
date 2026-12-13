import type * as React from "react";

import { cn } from "@/lib/utils";

/** Board 05a: a 36px well, radius 6, padding 12, 14px text (16px on touch so iOS won't zoom). */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "field focus-ring h-9 w-full min-w-0 px-3 text-base outline-none pointer-fine:text-body",
        "file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-meta file:font-medium file:text-ink-12",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
