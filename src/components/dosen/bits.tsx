/**
 * Small shared pieces of the Dosen screens (DESIGN.md "Pola bersama"): reasons with a
 * 12px tick, number chips on `well`, a thesis link line.
 */
import Link from "next/link";
import type * as React from "react";
import { CheckIcon } from "@/components/icons";
import type { ThesisRef } from "@/lib/research/lecturers/types";
import { cn } from "@/lib/utils";

export const fmt = (n: number) => n.toLocaleString("id-ID");

/** Detail TA lives in Jelajah. */
export const thesisHref = (id: number) => `/jelajah/${id}`;

/** On phones every tap target is at least 44px (DESIGN.md "Ponsel"). */
export const TAP = "max-md:min-h-11";

/** "Kenapa cocok" / "Kenapa muncul": tick 12 + text 12 ink-11. */
export function Reasons({
  title,
  items,
  className,
}: {
  title: string;
  items: string[];
  className?: string;
}) {
  if (!items.length) return null;
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <p className="text-tag font-medium text-ink-10">{title}</p>
      <ul className="flex flex-col gap-1">
        {items.map((r) => (
          <li key={r} className="flex items-start gap-1.5 text-tag text-ink-11">
            <CheckIcon className="mt-[3px] size-3 shrink-0 text-ink-10" />
            <span>{r}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Key number as a 12px chip on `well` (e.g. "114 TA"). */
export function NumberChip({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center rounded-sm bg-well px-2 text-tag text-ink-11 tabular-nums",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** One thesis as a link line: title (clamped) and year. */
export function ThesisLink({
  thesis,
  className,
}: {
  thesis: ThesisRef;
  className?: string;
}) {
  return (
    <Link
      href={thesisHref(thesis.id)}
      className={cn(
        "focus-ring group/thesis flex min-w-0 items-baseline gap-2 rounded-sm text-meta",
        className,
      )}
    >
      <span className="line-clamp-2 min-w-0 flex-1 text-ink-12 underline-offset-2 group-hover/thesis:underline">
        {thesis.title}
      </span>
      {thesis.year && (
        <span className="shrink-0 text-tag text-ink-10 tabular-nums">
          {thesis.year}
        </span>
      )}
    </Link>
  );
}
