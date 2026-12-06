/**
 * One overlay recipe for every menu (board 05b): select, dropdown, combobox, command.
 * Overlay radius 8, padding 6, items 2px apart. Item padding 8/10, radius 6:
 * icon 16 ink-10, title 14 ink-12, description 12 ink-10, info right 12 ink-10.
 * Highlighted = well-deep. Chosen = well + weight 500, never a tick.
 * Motion: in 150ms from scale .97 + fade, origin at the trigger; out 120ms. Reduced motion: fade only (globals.css).
 */
export const menuMotion =
  "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-97 data-[state=closed]:zoom-out-97 duration-150 data-[state=closed]:duration-120 ease-snappy";

export const menuContent =
  "z-50 flex min-w-[8rem] flex-col gap-0.5 overflow-x-hidden overflow-y-auto rounded-lg bg-raised p-1.5 text-ink-12 shadow-menu outline-none";

/** Shared item look without the disabled rule (cmdk always sets data-disabled="true|false"). */
export const menuItemBase =
  "relative flex w-full cursor-default items-center gap-2.5 rounded-md px-2.5 py-2 text-body text-ink-12 outline-none select-none transition-colors duration-150 ease-snappy [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-ink-10";

/** Radix menu item: data-disabled is present only when disabled. */
export const menuItem = `${menuItemBase} data-[highlighted]:bg-well-deep data-[disabled]:pointer-events-none data-[disabled]:opacity-60`;

/** Chosen item in a single-choice menu. Put before the highlighted style wins. */
export const menuItemChosen =
  "data-[state=checked]:bg-well data-[state=checked]:font-medium data-[state=checked]:data-[highlighted]:bg-well-deep";

export const menuItemDestructive =
  "text-danger-ink [&_svg:not([class*='text-'])]:text-danger-ink";

export const menuLabel = "px-2.5 pt-2 pb-1 text-tag font-medium text-ink-10";

export const menuSeparator = "-mx-1.5 my-1 h-[0.5px] bg-line";

/** Right-hand info ("1.284 TA", "8 TA"); keyboard hints are plain text, never chips. */
export const menuInfo = "ml-auto text-tag text-ink-10 tabular-nums";
