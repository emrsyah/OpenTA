"use client";

import Link from "next/link";
import useSWR from "swr";
import {
  ArrowRightIcon,
  ArrowSquareOutIcon,
  ArrowsClockwiseIcon,
  XIcon,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { BrowseItem, PositionData } from "@/lib/research/browse/types";
import { cn } from "@/lib/utils";
import { cleanAbstract } from "./abstract";
import { FigureCells, Reasons } from "./figures";
import { PositionBody } from "./position";
import { itemMeta } from "./result-row";
import { SaveMenu } from "./save-menu";

const fetchPosition = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as { position: PositionData | null };
};

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-meta font-medium text-ink-12">{title}</h3>
      {children}
    </section>
  );
}

/** Posisi di topik, loaded when a row is opened (one small statement, cached an hour). */
function PreviewPosition({ id }: { id: number }) {
  const { data, error, isLoading, mutate } = useSWR(
    `/api/jelajah/${id}/position`,
    fetchPosition,
    { revalidateOnFocus: false, dedupingInterval: 600_000 },
  );
  if (isLoading)
    return (
      <Section title="Posisi di topik">
        <div
          className="flex flex-col gap-2"
          role="status"
          aria-busy
          aria-label="Memuat posisi di topik"
        >
          <Skeleton className="h-3.5 w-4/5" />
          <Skeleton className="h-7 w-full rounded-md" />
          <Skeleton className="h-3.5 w-3/5" />
        </div>
      </Section>
    );
  if (error)
    return (
      <Section title="Posisi di topik">
        <div className="flex items-center justify-between gap-2 rounded-md bg-well px-3 py-2">
          <p className="text-tag text-ink-10">Posisi di topik gagal dimuat.</p>
          <Button variant="secondary" size="xs" onClick={() => mutate()}>
            <ArrowsClockwiseIcon />
            Coba lagi
          </Button>
        </div>
      </Section>
    );
  if (!data?.position) return null;
  return (
    <Section title="Posisi di topik">
      <PositionBody position={data.position} compact />
    </Section>
  );
}

/**
 * DESIGN.md "Hasil katalog" preview (400 wide on desktop, a sheet below that): angka
 * kunci, Kenapa muncul, abstract, Posisi di topik. One primary: "Baca online".
 */
export function Preview({
  item,
  onClose,
  inSheet = false,
}: {
  item: BrowseItem;
  onClose?: () => void;
  inSheet?: boolean;
}) {
  const abstract = item.abstract ? cleanAbstract(item.abstract) : "";
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header
        className={cn("flex flex-col gap-2 px-5 pt-4 pb-3", inSheet && "pr-14")}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 pt-1 text-tag text-ink-10">
            <Badge variant="tag" className="shrink-0">
              {item.kindLabel}
            </Badge>
            <span className="truncate tabular-nums">{itemMeta(item)}</span>
          </div>
          {onClose && !inSheet && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onClose}
              aria-label="Tutup pratinjau"
              className="-mt-1 -mr-2 shrink-0 text-ink-10"
            >
              <XIcon className="size-3.5" />
            </Button>
          )}
        </div>
        <h2 className="text-card-title text-pretty text-ink-12">
          {item.title}
        </h2>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-5">
        {item.figures.length > 0 ? (
          <Section title="Angka kunci">
            <FigureCells figures={item.figures} />
          </Section>
        ) : item.hasAttributes ? (
          <p className="text-tag text-ink-10">
            Abstrak tidak menyebut angka hasil.
          </p>
        ) : null}

        {item.why.length > 0 && (
          <Section title="Kenapa muncul">
            <Reasons items={item.why} />
          </Section>
        )}

        <Section title="Abstrak">
          {abstract ? (
            <p className="line-clamp-[12] text-body text-pretty text-ink-11">
              {abstract}
            </p>
          ) : (
            <p className="text-meta text-ink-10">
              Katalog tidak memuat abstrak untuk TA ini.
            </p>
          )}
        </Section>

        {item.supervisors.length > 0 && (
          <Section title="Pembimbing">
            <p className="text-meta text-ink-11">
              {item.supervisors.join(", ")}
            </p>
          </Section>
        )}

        <PreviewPosition id={item.id} />
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t-[0.5px] border-line px-5 py-3">
        {item.accessLink && (
          <Button asChild className="max-md:h-11">
            <a href={item.accessLink} target="_blank" rel="noopener noreferrer">
              Baca online
              <ArrowSquareOutIcon />
            </a>
          </Button>
        )}
        <SaveMenu catalogId={item.id} className="max-md:h-11" />
        <Button asChild variant="ghost" className="ml-auto max-md:h-11">
          <Link href={`/jelajah/${item.id}`}>
            Detail
            <ArrowRightIcon />
          </Link>
        </Button>
      </footer>
    </div>
  );
}
