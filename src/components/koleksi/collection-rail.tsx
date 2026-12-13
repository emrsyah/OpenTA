"use client";

import {
  BookmarkSimpleIcon,
  FolderSimpleIcon,
  PlusIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { KoleksiCollection } from "@/lib/koleksi/types";
import { cn } from "@/lib/utils";

/**
 * Rail 228 (DESIGN.md "Koleksi"): Semua tersimpan, then each collection with its count.
 * Chosen row = well + 500 (the menu recipe), no tick. 36px rows, 44px on touch screens.
 */
export function CollectionRail({
  collections,
  total,
  selected,
  onSelect,
  onCreate,
  loading,
  className,
}: {
  collections: KoleksiCollection[];
  total: number;
  selected: number | null;
  onSelect: (id: number | null) => void;
  onCreate: () => void;
  loading?: boolean;
  className?: string;
}) {
  return (
    <nav
      aria-label="Koleksi"
      className={cn("flex min-h-0 flex-col gap-1", className)}
    >
      <RailRow
        icon={<BookmarkSimpleIcon />}
        label="Semua tersimpan"
        count={loading ? null : total}
        active={selected === null}
        onClick={() => onSelect(null)}
      />
      <div className="flex items-center justify-between pt-4 pr-0.5 pb-1 pl-2.5">
        <span className="text-tag font-medium text-ink-10">Koleksi</span>
        <Button
          variant="ghost"
          size="icon-2xs"
          onClick={onCreate}
          aria-label="Koleksi baru"
          className="pointer-coarse:size-11"
        >
          <PlusIcon />
        </Button>
      </div>
      {loading ? (
        <div className="flex flex-col gap-1" aria-hidden>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex h-9 items-center gap-2.5 px-2.5">
              <Skeleton className="size-4 rounded-sm" />
              <Skeleton className="h-3 flex-1" />
            </div>
          ))}
        </div>
      ) : collections.length ? (
        <ul className="flex min-h-0 flex-col gap-0.5 overflow-y-auto">
          {collections.map((k) => (
            <li key={k.id}>
              <RailRow
                icon={<FolderSimpleIcon />}
                label={k.name}
                count={k.count}
                active={selected === k.id}
                onClick={() => onSelect(k.id)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-2.5 text-meta text-pretty text-ink-10">
          Belum ada koleksi. Kelompokkan paper per bab, metode, atau dataset.
        </p>
      )}
    </nav>
  );
}

function RailRow({
  icon,
  label,
  count,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  count: number | null;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "focus-ring flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-body transition-colors duration-150 ease-snappy pointer-coarse:h-11 [&_svg]:size-4 [&_svg]:shrink-0",
        active
          ? "bg-well font-medium text-ink-12 [&_svg]:text-ink-11"
          : "text-ink-11 hover:bg-control-hover hover:text-ink-12 [&_svg]:text-ink-9",
      )}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate" title={label}>
        {label}
      </span>
      {count !== null && (
        <span className="text-tag font-normal text-ink-10 tabular-nums">
          {count}
        </span>
      )}
    </button>
  );
}
