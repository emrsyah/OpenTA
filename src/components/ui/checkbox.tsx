"use client";

import { Checkbox as CheckboxPrimitive } from "radix-ui";
import type * as React from "react";
import { CheckIcon } from "@/components/icons";

import { cn } from "@/lib/utils";

function Checkbox({
  className,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer relative size-4 shrink-0 rounded-sm border border-input bg-background shadow-raised outline-none dark:bg-input/30",
        // Invisible 32px hit area around the 16px box.
        "after:absolute after:-inset-2 after:content-['']",
        "data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground dark:data-[state=checked]:bg-primary",
        "transition-[background-color,border-color,box-shadow,scale] duration-150 ease-snappy motion-safe:active:scale-[0.9]",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        forceMount
        data-slot="checkbox-indicator"
        className="grid place-content-center text-current transition-[opacity,scale,filter] duration-150 ease-[cubic-bezier(0.2,0,0,1)] data-[state=unchecked]:scale-25 data-[state=unchecked]:opacity-0 data-[state=unchecked]:blur-[4px] motion-reduce:data-[state=unchecked]:scale-100 motion-reduce:data-[state=unchecked]:blur-none"
      >
        <CheckIcon className="size-3.5" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
