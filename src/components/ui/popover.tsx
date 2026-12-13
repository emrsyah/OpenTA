"use client";

import { Popover as PopoverPrimitive } from "radix-ui";
import type * as React from "react";
import { menuMotion } from "@/components/ui/menu-styles";
import { cn } from "@/lib/utils";

/**
 * Board 05d popover: rich content attached to its trigger (evidence per criterion,
 * lecturer info, number breakdown, the Beranda filter). Width 320–440, radius 8, padding 16,
 * raised + edge + menu shadow. Same motion as menus.
 */
function Popover(props: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />;
}

function PopoverTrigger(
  props: React.ComponentProps<typeof PopoverPrimitive.Trigger>,
) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
}

function PopoverAnchor(
  props: React.ComponentProps<typeof PopoverPrimitive.Anchor>,
) {
  return <PopoverPrimitive.Anchor data-slot="popover-anchor" {...props} />;
}

function PopoverContent({
  className,
  align = "start",
  sideOffset = 4,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "z-50 flex w-90 max-w-[calc(100vw-2rem)] origin-(--radix-popover-content-transform-origin) flex-col gap-2.5 rounded-lg bg-raised p-4 text-ink-12 shadow-menu outline-none",
          menuMotion,
          className,
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}

export { Popover, PopoverAnchor, PopoverContent, PopoverTrigger };
