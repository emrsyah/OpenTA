"use client";

import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProgramYears } from "@/lib/research/programs";
import { cn } from "@/lib/utils";

async function getYears(url: string): Promise<ProgramYears> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

const nf = new Intl.NumberFormat("id-ID");

/**
 * Insight strip card (DESIGN.md §3 "Pola bersama"): the programme's thesis count 18/500 and a
 * one-series mini chart, the highest bar `viz-1`, the rest `viz-seq-2`, every bar labelled.
 * Real catalog counts only; while loading, a skeleton of the same size.
 */
export function ProgramInsight({
  program,
  className,
}: {
  program: string;
  className?: string;
}) {
  const { data, error, isLoading, mutate } = useSWR(
    `/api/research/program-years?program=${encodeURIComponent(program)}`,
    getYears,
    { revalidateOnFocus: false },
  );

  if (error) {
    return (
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2",
          className,
        )}
      >
        <p className="text-meta text-ink-10">
          Jumlah TA prodi ini belum bisa dimuat.
        </p>
        <Button
          variant="secondary"
          size="sm"
          className="pointer-coarse:h-11"
          onClick={() => mutate()}
        >
          Coba lagi
        </Button>
      </div>
    );
  }

  const years = data?.years ?? [];
  const max = Math.max(1, ...years.map((y) => y.count));
  const peak = years.find((y) => y.count === max)?.year;

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-lg bg-raised p-4 shadow-card",
        className,
      )}
    >
      <div className="flex flex-col gap-0.5">
        {isLoading || !data ? (
          <>
            <Skeleton className="h-4 w-40" />
            <Skeleton className="mt-1.5 h-5 w-24" />
          </>
        ) : (
          <>
            <p className="text-meta text-ink-10">{data.label}</p>
            <p className="text-[18px] leading-6 font-medium text-ink-12 tabular-nums">
              {nf.format(data.total)} TA di katalog
            </p>
          </>
        )}
      </div>
      <div className="flex h-24 items-end gap-1.5" aria-hidden>
        {isLoading || !data
          ? [40, 55, 70, 60, 80, 50].map((h) => (
              <Skeleton
                key={h}
                className="flex-1"
                style={{ height: `${h}%` }}
              />
            ))
          : years.map((y) => (
              <div
                key={y.year}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
              >
                <span className="text-tag text-ink-10 tabular-nums">
                  {nf.format(y.count)}
                </span>
                <span
                  className={cn(
                    "w-full rounded-t-sm",
                    y.year === peak ? "bg-viz-1" : "bg-viz-seq-2",
                  )}
                  style={{ height: `${Math.max(4, (y.count / max) * 64)}px` }}
                />
              </div>
            ))}
      </div>
      {data && years.length > 0 && (
        <>
          <div className="-mt-1.5 flex gap-1.5" aria-hidden>
            {years.map((y) => (
              <span
                key={y.year}
                className="min-w-0 flex-1 text-center text-tag text-ink-10 tabular-nums"
              >
                {y.year}
              </span>
            ))}
          </div>
          <ul className="sr-only">
            {years.map((y) => (
              <li key={y.year}>
                {y.year}: {y.count} TA
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
