import type * as React from "react";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        // A well: sunk into its ground, no hard border. 16px text on mobile so iOS doesn't zoom.
        "h-9 w-full min-w-0 rounded-md border border-transparent bg-input/50 px-3 py-1 text-base outline-none placeholder:text-muted-foreground md:text-sm dark:bg-input/30",
        "file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        "transition-[background-color,border-color,box-shadow] duration-150 ease-snappy",
        "hover:bg-input/70 dark:hover:bg-input/40",
        // Focus deepens the well; keyboard focus also gets the shared ring.
        "focus:bg-input/80 dark:focus:bg-input/45 focus-visible:ring-2 focus-visible:ring-ring",
        "aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
