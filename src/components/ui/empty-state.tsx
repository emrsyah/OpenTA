import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Board 05e empty and failed states: a well block, radius 8, padding 16.
 * 18px icon ink-9, two lines (what's empty / what to do), at most one button.
 * Failed load: same layout + one secondary "Coba lagi" (28px).
 */
function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        "flex flex-col items-start gap-1.5 rounded-lg bg-well p-4 [&>svg]:size-[18px] [&>svg]:text-ink-9",
        className,
      )}
    >
      {icon}
      <p className="text-body font-medium text-ink-12">{title}</p>
      {description && <p className="text-meta text-ink-10">{description}</p>}
      {action && <div className="mt-1.5">{action}</div>}
    </div>
  );
}

export { EmptyState };
