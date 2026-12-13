"use client";

import { CaretLeftIcon, CaretRightIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * Board 05e (usulan) pagination: below the list, outside its card.
 * Left "21–40 dari 128" 13 ink-10. Right: 32px prev/next icon buttons + page numbers;
 * the current page uses the secondary recipe, others are ghost ink-10.
 */
function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  className,
}: {
  /** 1-based. */
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  className?: string;
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const fmt = (n: number) => n.toLocaleString("id-ID");

  return (
    <nav
      aria-label="Halaman"
      className={cn("flex items-center justify-between gap-4", className)}
    >
      <p className="text-meta text-ink-10 tabular-nums">
        {fmt(from)}–{fmt(to)} dari {fmt(total)}
      </p>
      <div className="flex items-center gap-1">
        <PageButton
          label="Halaman sebelumnya"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <CaretLeftIcon className="size-4 text-ink-11" />
        </PageButton>
        {pageList(page, pageCount).map((p, i) =>
          p === "…" ? (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: ellipsis has no identity
              key={`gap-${i}`}
              className="grid size-8 place-content-center text-meta font-medium text-ink-10"
            >
              …
            </span>
          ) : (
            <PageButton
              key={p}
              label={`Halaman ${p}`}
              current={p === page}
              onClick={() => onPageChange(p)}
            >
              {p}
            </PageButton>
          ),
        )}
        <PageButton
          label="Halaman berikutnya"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          <CaretRightIcon className="size-4 text-ink-11" />
        </PageButton>
      </div>
    </nav>
  );
}

function PageButton({
  label,
  current,
  disabled,
  onClick,
  children,
}: {
  label: string;
  current?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={current ? "page" : undefined}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "focus-ring grid size-8 place-content-center rounded-md text-meta font-medium tabular-nums",
        "transition-[color,background-color,scale] duration-150 ease-snappy motion-safe:active:scale-[0.94]",
        "disabled:pointer-events-none disabled:opacity-40",
        current
          ? "bg-control text-ink-12 shadow-raised"
          : "text-ink-10 hover:bg-control-hover hover:text-ink-12",
      )}
    >
      {children}
    </button>
  );
}

/** 1 … 4 5 6 … 12 style list, always showing first, last and neighbours. */
function pageList(page: number, count: number): (number | "…")[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const set = new Set([1, count, page - 1, page, page + 1]);
  const pages = [...set]
    .filter((p) => p >= 1 && p <= count)
    .sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  for (const p of pages) {
    const prev = out[out.length - 1];
    if (typeof prev === "number" && p - prev > 1) out.push("…");
    out.push(p);
  }
  return out;
}

export { Pagination };
