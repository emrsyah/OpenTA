import { cn } from "@/lib/utils";

/**
 * Board 05c step indicator for staged flows (onboarding): 4px bars, done and current ink-12,
 * the rest well. Never "Langkah N dari 3" text; the label is for screen readers only.
 */
function StepBars({
  total,
  current,
  className,
}: {
  total: number;
  /** 1-based index of the current step. */
  current: number;
  className?: string;
}) {
  return (
    <div
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current}
      aria-label={`Langkah ${current} dari ${total}`}
      className={cn("flex w-50 gap-1.5", className)}
    >
      {Array.from({ length: total }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length static bars
          key={i}
          className={cn(
            "h-1 flex-1 rounded-[2px] transition-colors duration-200 ease-snappy",
            i < current ? "bg-ink-12" : "bg-well",
          )}
        />
      ))}
    </div>
  );
}

export { StepBars };
