import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Board 05e figure: 24/500 ink-12 number with tabular figures, 13 ink-10 label right under it.
 * Numbers use Indonesian formatting (252, 0,94, 8.420). Missing values are an en dash.
 * Never animate data figures.
 */
function Figure({
  value,
  label,
  size = "default",
  className,
}: {
  value: React.ReactNode;
  label: React.ReactNode;
  size?: "default" | "sm";
  className?: string;
}) {
  return (
    <div data-slot="figure" className={cn("flex flex-col gap-0.5", className)}>
      <span
        className={cn(
          "font-medium text-ink-12 tabular-nums",
          size === "sm" ? "text-card-title" : "text-page",
        )}
      >
        {value ?? "–"}
      </span>
      <span
        className={cn("text-ink-10", size === "sm" ? "text-tag" : "text-meta")}
      >
        {label}
      </span>
    </div>
  );
}

export { Figure };
