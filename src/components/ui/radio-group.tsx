"use client";

import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/utils";

function RadioGroup({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      className={cn("flex flex-col gap-3", className)}
      {...props}
    />
  );
}

/** Board 05c: 16px round. Off = control recipe; on = primary-bg with a 6px primary-fg dot. */
function RadioGroupItem({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        "focus-ring peer relative grid size-4 shrink-0 place-content-center rounded-full bg-control-raised shadow-raised",
        "after:absolute after:-inset-2 after:content-['']",
        "data-[state=checked]:bg-primary-bg data-[state=checked]:shadow-none",
        "transition-[background-color,box-shadow,scale] duration-150 ease-snappy motion-safe:active:scale-[0.9]",
        "disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator className="size-1.5 rounded-full bg-primary-fg" />
    </RadioGroupPrimitive.Item>
  );
}

export { RadioGroup, RadioGroupItem };
