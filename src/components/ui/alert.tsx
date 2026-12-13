import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Board 05e alert: a message that stays in the page, above the content it affects.
 * Radius 8, tint fill, title 14/500 in the status ink, body 13 ink-11, one optional
 * 28px secondary action on the right. No icon before the title.
 */
const alertVariants = cva(
  "flex w-full items-center gap-4 rounded-lg py-3 pr-3 pl-4",
  {
    variants: {
      variant: {
        info: "bg-well [&_[data-slot=alert-title]]:text-ink-12",
        warning: "bg-warning-tint [&_[data-slot=alert-title]]:text-warning-ink",
        danger: "bg-danger-tint [&_[data-slot=alert-title]]:text-danger-ink",
      },
    },
    defaultVariants: { variant: "info" },
  },
);

function Alert({
  className,
  variant,
  action,
  children,
  ...props
}: React.ComponentProps<"div"> &
  VariantProps<typeof alertVariants> & { action?: React.ReactNode }) {
  return (
    <div
      data-slot="alert"
      role={variant === "danger" ? "alert" : "status"}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">{children}</div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="alert-title"
      className={cn("text-body font-medium", className)}
      {...props}
    />
  );
}

function AlertDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="alert-description"
      className={cn("text-meta text-ink-11", className)}
      {...props}
    />
  );
}

export { Alert, AlertDescription, AlertTitle };
