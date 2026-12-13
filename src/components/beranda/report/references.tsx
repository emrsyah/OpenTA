"use client";

import { memo, useEffect, useMemo, useState } from "react";
import {
  ArrowSquareOutIcon,
  BooksIcon,
  CaretDownIcon,
  CaretRightIcon,
  CheckIcon,
  CopyIcon,
  DownloadSimpleIcon,
  XIcon,
} from "@/components/icons";
import { SaveToCollection } from "@/components/koleksi/save-to-collection";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { cn } from "@/lib/utils";
import { apaCitation, type CitedRef } from "./citations";

/** Under an answer: how many papers it rests on; opens the reference panel. */
export function ReferencesRow({
  count,
  onOpen,
}: {
  count: number;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="focus-ring flex h-11 w-full items-center gap-2.5 rounded-lg bg-control px-4 text-left shadow-raised transition-[background-color] duration-150 ease-snappy hover:bg-control-hover"
    >
      <BooksIcon className="size-4 text-ink-10" />
      <span className="flex-1 text-body font-medium text-ink-12">
        Referensi
      </span>
      <span className="text-meta text-ink-10 tabular-nums">{count} paper</span>
      <CaretRightIcon className="size-3.5 text-ink-9" />
    </button>
  );
}

type Tab = "cited" | "all";
type Sort = "match" | "newest";

/** Papers that can be saved (catalog id known), in list order. */
function catalogIdsOf(list: CitedRef[]): number[] {
  return [...new Set(list.flatMap((p) => (p.id ? [p.id] : [])))];
}

function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Board "Beranda — Berisi: referensi terbuka": the papers behind one answer.
 * Dikutip = papers its text cites; Semua = every paper it was written from.
 */
export const ReferencePanel = memo(function ReferencePanel({
  papers,
  cited,
  onClose,
  className,
}: {
  papers: Map<number, CitedRef>;
  /** Cited numbers in order of first use. */
  cited: number[];
  onClose: () => void;
  className?: string;
}) {
  const [tab, setTab] = useState<Tab>(cited.length ? "cited" : "all");
  const [sort, setSort] = useState<Sort>("match");
  // A different answer's references: start on what it cites again.
  useEffect(() => setTab(cited.length ? "cited" : "all"), [cited]);

  const list = useMemo(() => {
    const citedSet = new Set(cited);
    const rows = [...papers.values()].filter(
      (p) => tab === "all" || citedSet.has(p.n),
    );
    return sort === "newest"
      ? rows.sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || a.n - b.n)
      : rows.sort((a, b) => a.n - b.n);
  }, [papers, cited, tab, sort]);

  return (
    <aside
      aria-label="Referensi"
      className={cn("flex min-h-0 flex-col bg-panel", className)}
    >
      <header className="flex h-16 shrink-0 items-center justify-between border-b-[0.5px] border-line pr-4 pl-6">
        <p className="flex items-baseline gap-2">
          <span className="text-card-title font-medium text-ink-12">
            Referensi
          </span>
          <span className="text-body text-ink-10 tabular-nums">
            {papers.size} paper
          </span>
        </p>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onClose}
          aria-label="Tutup referensi"
        >
          <XIcon />
        </Button>
      </header>

      <div className="flex shrink-0 items-center justify-between px-6 pt-4 pb-2">
        <Segmented value={tab} onValueChange={(v) => setTab(v as Tab)}>
          <SegmentedItem
            value="cited"
            count={cited.length}
            disabled={!cited.length}
          >
            Dikutip
          </SegmentedItem>
          <SegmentedItem value="all" count={papers.size}>
            Semua
          </SegmentedItem>
        </Segmented>
        <DropdownMenu>
          <DropdownMenuTrigger className="focus-ring flex h-8 items-center gap-1 rounded-md px-1.5 text-body text-ink-10 transition-[color] duration-150 ease-snappy hover:text-ink-12">
            Urut: {sort === "match" ? "kecocokan" : "terbaru"}
            <CaretDownIcon className="size-3 text-ink-9" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuRadioGroup
              value={sort}
              onValueChange={(v) => setSort(v as Sort)}
            >
              <DropdownMenuRadioItem value="match">
                Kecocokan
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="newest">
                Terbaru
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <ol className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 pt-1 pb-4">
        {list.map((p) => (
          <ReferenceItem key={p.n} paper={p} />
        ))}
      </ol>

      <footer className="flex shrink-0 items-center justify-between gap-2 border-t-[0.5px] border-line px-6 py-3">
        <span className="min-w-0 truncate text-body text-ink-10">
          {tab === "cited" ? `${list.length} dikutip` : `${list.length} paper`}
        </span>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              downloadText(
                "referensi-openta.txt",
                [...list]
                  .map(apaCitation)
                  .sort((a, b) => a.localeCompare(b, "id"))
                  .join("\n\n"),
              )
            }
          >
            <DownloadSimpleIcon />
            Ekspor sitasi
          </Button>
          <SaveToCollection
            catalogIds={catalogIdsOf(list)}
            variant="secondary"
            size="sm"
            align="end"
          />
        </div>
      </footer>
    </aside>
  );
});

const ReferenceItem = memo(function ReferenceItem({
  paper: p,
}: {
  paper: CitedRef;
}) {
  const tags = [
    ...(p.methods ?? []),
    ...(p.metric ? [p.metric.display] : []),
  ].slice(0, 4);
  const quote = p.metric?.quote ?? p.abstract;
  return (
    <li className="flex gap-2.5 rounded-lg p-3.5 transition-[background-color] duration-150 ease-snappy hover:bg-well">
      <span className="flex size-5.5 shrink-0 items-center justify-center rounded-full bg-control-selected text-tag font-medium text-ink-12 shadow-raised tabular-nums">
        {p.n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="text-row font-medium text-ink-12 text-pretty">
          {p.title}
        </p>
        <div className="flex flex-col gap-px text-meta text-ink-10">
          <span>
            {[p.authors.join(", "), p.year, p.kind].filter(Boolean).join(" · ")}
          </span>
          {p.supervisors?.length ? (
            <span>Dibimbing {p.supervisors.join(", ")}</span>
          ) : null}
        </div>
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {tags.map((t) => (
              <span
                key={t}
                className="inline-flex h-5.5 items-center rounded-full bg-control-raised px-2 text-tag font-medium text-ink-11 shadow-raised"
              >
                {t}
              </span>
            ))}
          </div>
        )}
        {quote && (
          <p className="line-clamp-3 border-l-2 border-line pl-2.5 text-meta text-ink-11">
            {quote.trim()}
          </p>
        )}
        <div className="-ml-1 flex items-center gap-1 pt-0.5">
          {p.accessLink && (
            <Button variant="secondary" size="xs" asChild>
              <a href={p.accessLink} target="_blank" rel="noreferrer">
                <ArrowSquareOutIcon />
                Buka
              </a>
            </Button>
          )}
          <CopyCitation paper={p} />
          {p.id ? <SaveToCollection catalogIds={[p.id]} align="start" /> : null}
        </div>
      </div>
    </li>
  );
});

function CopyCitation({ paper }: { paper: CitedRef }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 1600);
    return () => clearTimeout(t);
  }, [state]);
  return (
    <Button
      variant="ghost"
      size="xs"
      onClick={() => {
        // The tick shows on the click; it reverts if the clipboard refuses.
        setState("done");
        navigator.clipboard
          .writeText(apaCitation(paper))
          .catch(() => setState("failed"));
      }}
    >
      {state === "done" ? <CheckIcon /> : <CopyIcon />}
      {state === "failed" ? "Gagal menyalin" : "Salin sitasi"}
    </Button>
  );
}
