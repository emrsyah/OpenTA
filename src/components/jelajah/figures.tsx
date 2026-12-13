import { CheckIcon } from "@/components/icons";
import { BOUNDED, isBounded } from "@/lib/research/browse/metrics";
import type { KeyFigure } from "@/lib/research/browse/types";
import { cn } from "@/lib/utils";

/** Result metrics first, then sample sizes, then the rest (as the abstract lists them). */
function rank(f: KeyFigure): number {
  if (isBounded(f.metric)) return 0;
  if (f.metric === "responden" || f.metric === "ukuran_data") return 1;
  return 2;
}

export function sortFigures(figures: KeyFigure[]): KeyFigure[] {
  return figures
    .map((f, i) => ({ f, i }))
    .sort((a, b) => rank(a.f) - rank(b.f) || a.i - b.i)
    .map((x) => x.f);
}

/** Short name for a figure: the metric for result metrics, else the abstract's own label. */
export function figureName(f: KeyFigure): string {
  if (isBounded(f.metric)) return BOUNDED[f.metric].label;
  const label = f.label.trim();
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * DESIGN.md shared pattern "angka kunci": chips on `well`, 12px, number first in ink-12.
 * Each chip's title carries the abstract's own sentence.
 */
export function FigureChips({
  figures,
  max = 3,
  className,
}: {
  figures: KeyFigure[];
  max?: number;
  className?: string;
}) {
  // One chip per name: a second "Akurasi" (another model in the same thesis) is noise here.
  const seen = new Set<string>();
  const shown = sortFigures(figures)
    .filter((f) => {
      const name = figureName(f).toLowerCase();
      if (seen.has(name)) return false;
      seen.add(name);
      return true;
    })
    .slice(0, max);
  if (!shown.length) return null;
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)}>
      {shown.map((f) => (
        <li
          key={`${f.metric}-${f.display}-${f.label}`}
          title={f.quote}
          className="inline-flex h-6 max-w-full items-center gap-1 rounded-md bg-well px-2 text-tag"
        >
          <span className="truncate text-ink-10">{figureName(f)}</span>
          <span className="shrink-0 font-medium text-ink-12 tabular-nums">
            {f.display}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** DESIGN.md "alasan": 12px tick + 12px ink-11 text, one line per signal. */
export function Reasons({
  items,
  className,
}: {
  items: string[];
  className?: string;
}) {
  if (!items.length) return null;
  return (
    <ul className={cn("flex flex-col gap-1.5", className)}>
      {items.map((r) => (
        <li key={r} className="flex items-start gap-2 text-tag text-ink-11">
          <CheckIcon className="mt-0.5 size-3 shrink-0 text-success-ink" />
          <span className="text-pretty">{r}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Key figures as cells (preview panel, detail page): number 18/500, name 12 ink-10,
 * hairlines between cells. The abstract's sentence is the cell's title.
 */
export function FigureCells({
  figures,
  max = 4,
  inset = false,
}: {
  figures: KeyFigure[];
  max?: number;
  /** Inside a card: a well instead of another raised surface. */
  inset?: boolean;
}) {
  const shown = sortFigures(figures).slice(0, max);
  return (
    <dl
      className={cn(
        "grid overflow-hidden rounded-lg",
        inset ? "bg-well" : "bg-raised shadow-card",
        shown.length === 1 ? "grid-cols-1" : "grid-cols-2",
      )}
    >
      {shown.map((f, i) => (
        <div
          key={`${f.metric}-${f.display}-${f.label}`}
          title={f.quote}
          className={cn(
            "flex min-w-0 flex-col-reverse justify-end gap-0.5 px-4 py-3",
            i % 2 === 1 && "border-l-[0.5px] border-line",
            i >= 2 && "border-t-[0.5px] border-line",
          )}
        >
          <dt className="line-clamp-2 text-tag text-ink-10">{figureName(f)}</dt>
          <dd className="truncate text-lg leading-6 font-medium text-ink-12 tabular-nums">
            {f.display}
          </dd>
        </div>
      ))}
    </dl>
  );
}
