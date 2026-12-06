import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "relative inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium tracking-[-0.01em] select-none",
    // Press feedback: interruptible transition, exact properties only, strong ease-out.
    "transition-[color,background-color,box-shadow,scale] duration-150 ease-snappy motion-safe:active:scale-[0.97]",
    "disabled:pointer-events-none disabled:opacity-60",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    // One focus ring for every control, keyboard only.
    "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "aria-invalid:ring-1 aria-invalid:ring-destructive",
  ],
  {
    variants: {
      variant: {
        // The one "do this next" action per surface.
        default:
          "bg-primary text-primary-foreground shadow-primary hover:bg-primary/90",
        destructive:
          "bg-destructive text-white shadow-primary hover:bg-destructive/90 focus-visible:ring-destructive dark:bg-destructive/70 dark:hover:bg-destructive/60",
        // Raised secondary: elevation from a ring + crisp drop, no border.
        outline:
          "bg-background shadow-raised hover:bg-accent hover:text-accent-foreground dark:bg-input/20 dark:hover:bg-input/35",
        secondary:
          "bg-secondary text-secondary-foreground shadow-raised hover:bg-secondary/80",
        ghost:
          "hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/60",
        link: "h-auto px-0 text-primary underline-offset-4 decoration-from-font hover:underline motion-safe:active:scale-100",
      },
      size: {
        // The side with a leading/trailing icon is 2px tighter.
        default:
          "h-9 px-3.5 has-[>svg:first-child]:pl-3 has-[>svg:last-child]:pr-3",
        xs: "h-6 gap-1 px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3 motion-safe:active:scale-[0.94]",
        sm: "h-8 gap-1.5 px-3 has-[>svg:first-child]:pl-2.5 has-[>svg:last-child]:pr-2.5",
        lg: "h-10 px-5 has-[>svg:first-child]:pl-4 has-[>svg:last-child]:pr-4",
        // Smaller targets squeeze a little more.
        icon: "size-9",
        "icon-xs":
          "size-6 [&_svg:not([class*='size-'])]:size-3 motion-safe:active:scale-[0.92]",
        "icon-sm": "size-8 motion-safe:active:scale-[0.94]",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
