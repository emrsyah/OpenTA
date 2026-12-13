"use client";

import { ArrowBendDownRightIcon } from "@/components/icons";
import type { Example } from "@/lib/profile/suggestions";
import { DEPTHS } from "@/lib/research/answer-options";
import { cn } from "@/lib/utils";

const depthLabel = (d: Example["depth"]) =>
  DEPTHS.find((x) => x.value === d)?.label ?? d;

/**
 * DESIGN.md "Contoh pertanyaan": 44px rows, turn-arrow ink-9, text 15 ink-11, the suggested
 * mode 12 ink-10 on the right. Without `onPick` the rows are a static preview (onboarding).
 */
export function StarterExamples({
  examples,
  onPick,
  compact = false,
  className,
}: {
  examples: Example[];
  onPick?: (example: Example) => void;
  /** Narrow previews: 14px text, the mode under the question. */
  compact?: boolean;
  className?: string;
}) {
  const row = cn(
    "flex w-full gap-3 rounded-md px-1 text-left",
    compact ? "items-start py-2" : "min-h-11 items-center py-2.5",
  );
  return (
    <ul className={cn("flex flex-col", className)}>
      {examples.map((ex) => {
        const body = (
          <>
            <ArrowBendDownRightIcon
              className={cn("size-4 shrink-0 text-ink-9", compact && "mt-0.5")}
            />
            {compact ? (
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-body text-pretty text-ink-11">
                  {ex.text}
                </span>
                <span className="text-tag text-ink-10">
                  {depthLabel(ex.depth)}
                </span>
              </span>
            ) : (
              <>
                <span className="min-w-0 flex-1 text-row text-pretty text-ink-11">
                  {ex.text}
                </span>
                <span className="shrink-0 text-tag text-ink-10">
                  {depthLabel(ex.depth)}
                </span>
              </>
            )}
          </>
        );
        return (
          <li key={ex.text}>
            {onPick ? (
              <button
                type="button"
                onClick={() => onPick(ex)}
                className={cn(
                  row,
                  "focus-ring transition-colors duration-150 ease-snappy pointer-fine:hover:bg-well",
                )}
              >
                {body}
              </button>
            ) : (
              <div className={row}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
