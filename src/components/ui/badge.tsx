import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Board 05c.
 * - Status (`success`, `warning`, `danger`, `neutral`): pill 22px, 6px dot + label 13/500,
 *   tint fill, hue ink text, edge from its own colour. Match levels: Sangat cocok = success,
 *   Sebagian = warning (brand dot), Kurang cocok = neutral.
 * - `tag`: "Skripsi" / "Tesis" / "Usulan", 12/500 ink-11 on the control recipe, no dot.
 * Hue never ranks importance; it only means a status.
 */
const badgeVariants = cva(
  "inline-flex h-[22px] w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full font-medium tabular-nums [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        success:
          "status-edge bg-success-tint px-2.5 text-meta text-success-ink",
        warning:
          "status-edge bg-warning-tint px-2.5 text-meta text-warning-ink",
        danger: "status-edge bg-danger-tint px-2.5 text-meta text-danger-ink",
        neutral: "bg-control-raised px-2.5 text-meta text-ink-11 shadow-raised",
        tag: "bg-control-raised px-2 text-tag text-ink-11 shadow-raised",
      },
    },
    defaultVariants: {
      variant: "tag",
    },
  },
);

const DOT: Record<string, string> = {
  success: "bg-success-solid",
  warning: "bg-brand",
  danger: "bg-danger-solid",
  neutral: "bg-ink-9",
};

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

/** Legacy shadcn names still used on older screens. */
const LEGACY_VARIANT: Record<string, BadgeVariant> = {
  default: "tag",
  secondary: "tag",
  outline: "tag",
  ghost: "tag",
  destructive: "danger",
};

function Badge({
  className,
  variant = "tag",
  dot,
  asChild = false,
  children,
  ...props
}: React.ComponentProps<"span"> & {
  variant?: BadgeVariant | keyof typeof LEGACY_VARIANT;
  /** Status dot; on by default for status variants. */
  dot?: boolean;
  asChild?: boolean;
}) {
  const Comp = asChild ? Slot.Root : "span";
  const resolved =
    LEGACY_VARIANT[variant as string] ?? (variant as BadgeVariant);
  const showDot = (dot ?? resolved !== "tag") && DOT[resolved];

  return (
    <Comp
      data-slot="badge"
      data-variant={resolved}
      className={cn(badgeVariants({ variant: resolved }), className)}
      {...props}
    >
      {showDot && !asChild && (
        <span
          aria-hidden
          className={cn("size-1.5 shrink-0 rounded-full", DOT[resolved])}
        />
      )}
      {children}
    </Comp>
  );
}

export { Badge, badgeVariants };
