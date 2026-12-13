"use client";

import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Board 05c: track `well`, full radius, padding 3; segments 26px.
 * Selected = secondary recipe (control-selected), others transparent with ink-11 text.
 * Used for type/year filters, Dikutip/Semua, Kartu/Tabel, APA/IEEE/BibTeX.
 * Always has one value: clicking the selected segment does nothing.
 */
function Segmented({
  className,
  value,
  onValueChange,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof ToggleGroupPrimitive.Root>,
  "type" | "value" | "defaultValue" | "onValueChange"
> & {
  value: string;
  onValueChange: (value: string) => void;
}) {
  return (
    <ToggleGroupPrimitive.Root
      type="single"
      data-slot="segmented"
      value={value}
      onValueChange={(next) => {
        if (next) onValueChange(next);
      }}
      className={cn(
        "inline-flex h-8 w-fit items-center gap-0.5 rounded-full bg-well p-[3px]",
        className,
      )}
      {...props}
    >
      {children}
    </ToggleGroupPrimitive.Root>
  );
}

function SegmentedItem({
  className,
  count,
  children,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Item> & {
  count?: React.ReactNode;
}) {
  return (
    <ToggleGroupPrimitive.Item
      data-slot="segmented-item"
      className={cn(
        "focus-ring inline-flex h-[26px] items-center justify-center gap-1.5 rounded-full px-2.5 text-meta font-medium whitespace-nowrap text-ink-11 select-none",
        "transition-[color,background-color,box-shadow] duration-150 ease-snappy hover:text-ink-12",
        "data-[state=on]:bg-control-selected data-[state=on]:text-ink-12 data-[state=on]:shadow-raised",
        "has-[>svg:only-child]:px-2 [&>svg]:size-3.5 [&>svg]:text-ink-10 data-[state=on]:[&>svg]:text-ink-12",
        "disabled:pointer-events-none disabled:opacity-60",
        className,
      )}
      {...props}
    >
      {children}
      {count != null && (
        <span className="text-tag font-normal text-ink-10 tabular-nums">
          {count}
        </span>
      )}
    </ToggleGroupPrimitive.Item>
  );
}

export { Segmented, SegmentedItem };
