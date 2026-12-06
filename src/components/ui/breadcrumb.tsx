import Link from "next/link";
import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Board 05e breadcrumb, in the top bar of nested pages. Parents 13 ink-10 and clickable,
 * the current page 13/500 ink-12, separator "/" ink-9. Long current titles truncate.
 */
function Breadcrumb({
  items,
  className,
}: {
  items: { label: string; href?: string }[];
  className?: string;
}) {
  return (
    <nav aria-label="Breadcrumb" className={cn("min-w-0", className)}>
      <ol className="flex min-w-0 items-center gap-2 text-meta">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li
              key={item.href ?? item.label}
              className="flex min-w-0 items-center gap-2"
            >
              {i > 0 && (
                <span aria-hidden className="text-ink-9">
                  /
                </span>
              )}
              {last || !item.href ? (
                <span
                  aria-current={last ? "page" : undefined}
                  className={cn(
                    "truncate",
                    last ? "font-medium text-ink-12" : "text-ink-10",
                  )}
                >
                  {item.label}
                </span>
              ) : (
                <Link
                  href={item.href}
                  className="focus-ring truncate rounded-sm text-ink-10 transition-colors duration-150 ease-snappy hover:text-ink-12"
                >
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export { Breadcrumb };
