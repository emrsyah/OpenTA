"use client";

import { Switch as SwitchPrimitive } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Board 05c: 34×20, 16px knob 2px in. Off = ink-9 track + raised knob with its edge.
 * On = ink-12 track + primary-fg knob. Knob slides with the strong ease-out;
 * reduced motion moves it at once.
 */
function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "focus-ring peer relative inline-flex h-5 w-[34px] shrink-0 items-center rounded-full p-0.5",
        "bg-ink-9 shadow-[0_0_0_var(--edge-w)_var(--ota-edge-panel)] data-[state=checked]:bg-ink-12 data-[state=checked]:shadow-none",
        "transition-[background-color] duration-150 ease-snappy",
        "after:absolute after:-inset-x-1 after:-inset-y-3 after:content-['']",
        "disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "pointer-events-none block size-4 rounded-full bg-raised shadow-raised",
          "data-[state=checked]:translate-x-3.5 data-[state=checked]:bg-primary-fg data-[state=checked]:shadow-none",
          "transition-[translate,background-color] duration-200 ease-snappy motion-reduce:transition-none",
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
