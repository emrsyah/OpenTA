import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Board 05a. One `primary` per surface, for the real next step.
 * Destructive is never primary: `destructive` is the trigger (secondary + danger ink);
 * `danger` (solid) is only for the final confirm inside a confirm dialog.
 */
const buttonVariants = cva(
  [
    "relative inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium tracking-[-0.01em] select-none",
    "transition-[color,background-color,box-shadow,scale] duration-150 ease-snappy motion-safe:active:scale-[0.97]",
    "disabled:pointer-events-none disabled:opacity-60",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
    "focus-ring aria-invalid:shadow-[0_0_0_1px_var(--ota-danger-ink)]",
  ],
  {
    variants: {
      variant: {
        primary:
          "bg-primary-bg text-primary-fg shadow-primary hover:bg-primary-hover",
        secondary:
          "bg-control text-ink-12 shadow-raised hover:bg-control-hover [&_svg]:text-ink-12",
        ghost: "text-ink-11 hover:bg-control-hover hover:text-ink-12",
        destructive:
          "bg-control text-danger-ink shadow-raised hover:bg-control-hover",
        danger:
          "bg-danger-solid text-white shadow-primary hover:bg-[color-mix(in_srgb,var(--ota-danger-solid),black_8%)]",
        link: "h-auto px-0 text-brand-ink underline decoration-1 underline-offset-2 hover:decoration-2 motion-safe:active:scale-100",
      },
      size: {
        // 36: page buttons and top bar. The side with an icon is 2px tighter.
        default:
          "h-9 px-3.5 text-body has-[>svg:first-child]:pl-3 has-[>svg:last-child]:pr-3 [&_svg:not([class*='size-'])]:size-3.5",
        // 32: compact toolbar.
        sm: "h-8 px-3.5 text-body has-[>svg:first-child]:pl-3 has-[>svg:last-child]:pr-3 [&_svg:not([class*='size-'])]:size-3.5",
        // 28: tools inside a card.
        xs: "h-7 px-2.5 text-meta has-[>svg:first-child]:pl-2 [&_svg:not([class*='size-'])]:size-3",
        // 24: inside a row.
        "2xs":
          "h-6 rounded-sm px-2.5 text-meta has-[>svg:first-child]:pl-2 [&_svg:not([class*='size-'])]:size-3 motion-safe:active:scale-[0.94]",
        icon: "size-9 [&_svg:not([class*='size-'])]:size-4",
        "icon-sm": "size-8 [&_svg:not([class*='size-'])]:size-4",
        "icon-xs":
          "size-7 [&_svg:not([class*='size-'])]:size-3 motion-safe:active:scale-[0.94]",
        "icon-2xs":
          "size-6 rounded-sm [&_svg:not([class*='size-'])]:size-3 motion-safe:active:scale-[0.92]",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  },
);

type ButtonVariant = NonNullable<
  VariantProps<typeof buttonVariants>["variant"]
>;

/** Legacy shadcn names still used across older screens. */
const LEGACY_VARIANT: Record<string, ButtonVariant> = {
  default: "primary",
  outline: "secondary",
};

function Button({
  className,
  variant = "primary",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  Omit<VariantProps<typeof buttonVariants>, "variant"> & {
    variant?: ButtonVariant | "default" | "outline";
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";
  const resolved =
    (variant && LEGACY_VARIANT[variant]) ?? (variant as ButtonVariant);

  return (
    <Comp
      data-slot="button"
      data-variant={resolved}
      data-size={size}
      className={cn(buttonVariants({ variant: resolved, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
