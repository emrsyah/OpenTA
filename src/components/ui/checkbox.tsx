"use client";

import { Checkbox as CheckboxPrimitive } from "radix-ui";
import type * as React from "react";
import { CheckIcon, MinusIcon } from "@/components/icons";

import { cn } from "@/lib/utils";

/**
 * Board 05c: 16px, radius 4. Off = control recipe (control-raised, edge, drop).
 * On / indeterminate = primary-bg with an 11px primary-fg glyph. 32px invisible hit area.
 */
function Checkbox({
  className,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "group/checkbox focus-ring peer relative grid size-4 shrink-0 place-content-center rounded-sm bg-control-raised text-primary-fg shadow-raised",
        "after:absolute after:-inset-2 after:content-['']",
        "data-[state=checked]:bg-primary-bg data-[state=checked]:shadow-none data-[state=indeterminate]:bg-primary-bg data-[state=indeterminate]:shadow-none",
        "transition-[background-color,box-shadow,scale] duration-150 ease-snappy motion-safe:active:scale-[0.9]",
        "aria-invalid:shadow-[0_0_0_1px_var(--ota-danger-ink)] disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="grid place-content-center"
      >
        <CheckIcon className="size-[11px] group-data-[state=indeterminate]/checkbox:hidden" />
        <MinusIcon className="hidden size-[11px] group-data-[state=indeterminate]/checkbox:block" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
