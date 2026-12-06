import type * as React from "react";

import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-md border border-transparent bg-input/50 px-3 py-2 text-base leading-normal outline-none placeholder:text-muted-foreground md:text-sm dark:bg-input/30",
        "transition-[background-color,border-color,box-shadow] duration-150 ease-snappy",
        "hover:bg-input/70 dark:hover:bg-input/40",
        "focus:bg-input/80 dark:focus:bg-input/45 focus-visible:ring-2 focus-visible:ring-ring",
        "aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive",
        "disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
