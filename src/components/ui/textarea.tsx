import type * as React from "react";

import { cn } from "@/lib/utils";

/** Board 05a: well, radius 6, padding 10/12, 14/22 text. Starts at 96px and grows with its content. */
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "field focus-ring flex field-sizing-content min-h-24 w-full px-3 py-2.5 text-base leading-[22px] outline-none pointer-fine:text-body pointer-fine:leading-[22px]",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
