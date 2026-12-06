import type * as React from "react";
import { CaretDownIcon, CheckIcon, XIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * Board 05c, filter chip: pill 28, secondary recipe (control-raised).
 * Selected = 12px tick + ink-12 text and it stays white, never a black fill.
 * Not selected = ink-10 text. Optional count (12 ink-10), caret (opens a menu) or remove.
 */
function FilterChip({
  className,
  selected,
  count,
  caret,
  children,
  ...props
}: React.ComponentProps<"button"> & {
  selected?: boolean;
  count?: React.ReactNode;
  caret?: boolean;
}) {
  return (
    <button
      type="button"
      data-slot="filter-chip"
      aria-pressed={caret ? undefined : selected}
      className={cn(
        "focus-ring inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-control-raised px-2.5 text-meta font-medium whitespace-nowrap shadow-raised select-none",
        "transition-[color,background-color,scale] duration-150 ease-snappy hover:bg-control-hover motion-safe:active:scale-[0.96]",
        "disabled:pointer-events-none disabled:opacity-60",
        selected || caret ? "text-ink-12" : "text-ink-10",
        className,
      )}
      {...props}
    >
      {selected && !caret && <CheckIcon className="size-3" />}
      {children}
      {count != null && (
        <span className="text-tag font-normal text-ink-10 tabular-nums">
          {count}
        </span>
      )}
      {caret && <CaretDownIcon className="size-[11px] text-ink-9" />}
    </button>
  );
}

/**
 * Board 05c, context chip: square 28, radius 6, on a well. A 14px icon marks the kind
 * (koleksi, @paper, PDF); × removes it.
 */
function ContextChip({
  className,
  icon,
  onRemove,
  removeLabel = "Hapus",
  children,
  ...props
}: React.ComponentProps<"span"> & {
  icon?: React.ReactNode;
  onRemove?: () => void;
  removeLabel?: string;
}) {
  return (
    <span
      data-slot="context-chip"
      className={cn(
        "inline-flex h-7 max-w-full shrink-0 items-center gap-1.5 rounded-md bg-well px-2 text-meta font-medium text-ink-12 [&>svg]:size-3.5 [&>svg]:shrink-0 [&>svg]:text-ink-10",
        className,
      )}
      {...props}
    >
      {icon}
      <span className="truncate">{children}</span>
      {onRemove && <RemoveButton label={removeLabel} onClick={onRemove} />}
    </span>
  );
}

/**
 * Board 05c, tag inside a field ("Harus menyebut", multiselect): 24px, radius 4,
 * control-raised recipe, padding 8 / 6, × 10.
 */
function TagChip({
  className,
  onRemove,
  removeLabel = "Hapus",
  children,
  ...props
}: React.ComponentProps<"span"> & {
  onRemove?: () => void;
  removeLabel?: string;
}) {
  return (
    <span
      data-slot="tag-chip"
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 rounded-sm bg-control-raised pr-1.5 pl-2 text-meta font-medium text-ink-12 shadow-raised",
        className,
      )}
      {...props}
    >
      <span className="truncate">{children}</span>
      {onRemove && <RemoveButton label={removeLabel} onClick={onRemove} />}
    </span>
  );
}

function RemoveButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="focus-ring relative -mr-0.5 grid size-4 shrink-0 place-content-center rounded-full text-ink-10 transition-colors duration-150 ease-snappy after:absolute after:-inset-1.5 hover:text-ink-12"
    >
      <XIcon className="size-2.5" />
    </button>
  );
}

export { ContextChip, FilterChip, TagChip };
