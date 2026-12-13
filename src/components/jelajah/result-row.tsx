"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { BrowseItem } from "@/lib/research/browse/types";
import { cn } from "@/lib/utils";
import { FigureChips } from "./figures";

/** Authors, year, program: the row's meta line. */
export function itemMeta(item: BrowseItem): string {
  const first = item.authors[0];
  const who = first
    ? item.authors.length > 1
      ? `${first} dkk.`
      : first
    : null;
  return [who, item.year, item.program].filter(Boolean).join(" · ");
}

/**
 * DESIGN.md "Hasil katalog" compact row: kind badge + meta, title 15, key-figure chips,
 * the first "Kenapa muncul" reason. Selected row = `nav-active`.
 * Clicking selects (preview); the title is also a real link to the detail page so
 * open-in-new-tab and screen readers work.
 */
export function ResultRow({
  item,
  selected,
  onSelect,
}: {
  item: BrowseItem;
  selected: boolean;
  onSelect: (item: BrowseItem, e: React.MouseEvent) => void;
}) {
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the title link inside is the keyboard target
    <li
      data-selected={selected || undefined}
      onClick={(e) => onSelect(item, e)}
      className={cn(
        "group relative flex cursor-pointer flex-col gap-1.5 rounded-lg px-3 py-3 transition-colors duration-150 ease-snappy md:px-4",
        selected ? "bg-nav-active" : "hover:bg-control-hover",
      )}
    >
      <div className="flex min-w-0 items-center gap-2 text-tag text-ink-10">
        <Badge variant="tag" className="shrink-0">
          {item.kindLabel}
        </Badge>
        <span className="truncate tabular-nums">{itemMeta(item)}</span>
      </div>
      <h3 className="text-row text-pretty text-ink-12">
        <Link
          href={`/jelajah/${item.id}`}
          onClick={(e) => {
            // Plain click previews in place; modified clicks open the page as usual.
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) {
              e.stopPropagation();
              return;
            }
            e.preventDefault();
          }}
          className="focus-ring rounded-sm line-clamp-2"
        >
          {item.title}
        </Link>
      </h3>
      <FigureChips figures={item.figures} max={3} className="pt-0.5" />
      {item.why[0] && (
        <p className="line-clamp-1 text-tag text-ink-10">{item.why[0]}</p>
      )}
    </li>
  );
}
