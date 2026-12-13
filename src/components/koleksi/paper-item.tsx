"use client";

import { memo, useEffect, useRef, useState } from "react";
import {
  ArrowSquareOutIcon,
  CopyIcon,
  DotsThreeIcon,
  FolderSimpleIcon,
  NotePencilIcon,
  TrashIcon,
  XIcon,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { koleksi } from "@/hooks/use-koleksi";
import { apaCitation } from "@/lib/cite";
import { figureChips, methodLabels } from "@/lib/koleksi/aggregate";
import { type KoleksiPaper, NOTE_MAX } from "@/lib/koleksi/types";
import { cn } from "@/lib/utils";
import { failed, SaveToCollection } from "./save-to-collection";
import { useCopy } from "./use-copy";

/** 16px checkbox, 44px touch target: an invisible extended hit area on touch screens. */
export const HIT_AREA =
  "relative pointer-coarse:after:absolute pointer-coarse:after:-inset-3.5 pointer-coarse:after:content-['']";

/**
 * One saved paper (DESIGN.md "Koleksi" item): kind badge + meta, title, key-figure chips
 * (well, 12px) and methods, the note in a well (edit in place), collection labels.
 */
export const PaperItem = memo(function PaperItem({
  paper: p,
  selected,
  onSelectedChange,
  collectionNames,
  currentCollection,
  onRemove,
}: {
  paper: KoleksiPaper;
  selected: boolean;
  onSelectedChange: (catalogId: number, selected: boolean) => void;
  /** id → name, for the labels. */
  collectionNames: Map<number, string>;
  /** The collection being viewed (null = Semua tersimpan). */
  currentCollection: number | null;
  /** Asks to unsave (the page confirms). */
  onRemove: (catalogId: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [copyState, copy] = useCopy();
  const chips = figureChips(p.figures);
  const methods = methodLabels(p.methods).slice(0, 3);
  const meta = [p.authors.join(", "), p.year, p.program]
    .filter(Boolean)
    .join(" · ");
  // The collection being viewed goes without saying.
  const labels = p.collectionIds
    .filter((id) => id !== currentCollection)
    .map((id) => collectionNames.get(id))
    .filter((n): n is string => !!n);
  const titleId = `paper-${p.catalogId}`;

  return (
    <li
      className={cn(
        "group/item flex gap-3 rounded-lg px-3 py-3.5 transition-colors duration-150 ease-snappy md:px-4",
        selected ? "bg-well" : "pointer-fine:hover:bg-well/60",
      )}
    >
      <div className="flex h-5.5 items-center pointer-coarse:h-6">
        <Checkbox
          checked={selected}
          onCheckedChange={(v) => onSelectedChange(p.catalogId, v === true)}
          aria-labelledby={titleId}
          className={HIT_AREA}
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <Badge variant="tag">{p.kind}</Badge>
          <span className="min-w-0 truncate text-meta text-ink-10" title={meta}>
            {meta}
          </span>
        </div>

        <h3
          id={titleId}
          className="text-row font-medium text-balance text-ink-12"
        >
          {p.accessLink ? (
            <a
              href={p.accessLink}
              target="_blank"
              rel="noreferrer"
              className="focus-ring rounded-sm decoration-1 underline-offset-2 hover:underline"
            >
              {p.title}
            </a>
          ) : (
            p.title
          )}
        </h3>

        {(chips.length > 0 || methods.length > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <span
                key={c}
                className="inline-flex h-5.5 items-center rounded-md bg-well px-2 text-tag font-medium text-ink-11 tabular-nums group-has-[[data-state=checked]]/item:bg-control-raised"
              >
                {c}
              </span>
            ))}
            {methods.map((m) => (
              <Badge key={m} variant="tag">
                {m}
              </Badge>
            ))}
          </div>
        )}

        {editing ? (
          <NoteEditor
            initial={p.note ?? ""}
            onDone={(next) => {
              setEditing(false);
              if (next !== (p.note ?? ""))
                koleksi
                  .note(p.catalogId, next || null)
                  .catch(() => failed("Menyimpan catatan"));
            }}
          />
        ) : p.note ? (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="focus-ring rounded-md bg-well px-3 py-2 text-left text-meta whitespace-pre-wrap text-pretty text-ink-11 transition-colors duration-150 ease-snappy hover:bg-well-deep group-has-[[data-state=checked]]/item:bg-control-raised"
            aria-label="Ubah catatan"
          >
            {p.note}
          </button>
        ) : null}

        <div className="-ml-1.5 flex flex-wrap items-center gap-x-1 gap-y-1 pt-0.5">
          {labels.length > 0 && (
            <span className="flex min-w-0 items-center gap-1 px-1.5 text-tag text-ink-10">
              <FolderSimpleIcon className="size-3 shrink-0 text-ink-9" />
              <span className="truncate">{labels.join(", ")}</span>
            </span>
          )}
          <SaveToCollection
            catalogIds={[p.catalogId]}
            size="2xs"
            savedLabel="Atur koleksi"
            align="start"
            className="pointer-coarse:h-11"
          />
          {!p.note && !editing && (
            <Button
              variant="ghost"
              size="2xs"
              onClick={() => setEditing(true)}
              className="pointer-coarse:h-11"
            >
              <NotePencilIcon />
              Tambah catatan
            </Button>
          )}
        </div>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Aksi untuk ${p.title}`}
            className="pointer-coarse:size-11 -mt-1 -mr-1 shrink-0"
          >
            <DotsThreeIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {p.accessLink && (
            <DropdownMenuItem asChild>
              <a href={p.accessLink} target="_blank" rel="noreferrer">
                <ArrowSquareOutIcon />
                Buka di repositori
              </a>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault();
              copy(apaCitation(p));
            }}
          >
            <CopyIcon />
            {copyState === "done"
              ? "Tersalin"
              : copyState === "failed"
                ? "Gagal menyalin"
                : "Salin sitasi APA"}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setEditing(true)}>
            <NotePencilIcon />
            {p.note ? "Ubah catatan" : "Tambah catatan"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {currentCollection !== null && (
            <DropdownMenuItem
              onSelect={() =>
                koleksi
                  .remove([p.catalogId], currentCollection)
                  .catch(() => failed("Mengeluarkan dari koleksi"))
              }
            >
              <XIcon />
              Keluarkan dari koleksi ini
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => onRemove(p.catalogId)}
          >
            <TrashIcon />
            Hapus dari tersimpan
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
});

/** Inline note: Enter adds a line, Ctrl/⌘ + Enter or leaving the field saves, Esc cancels. */
function NoteEditor({
  initial,
  onDone,
}: {
  initial: string;
  onDone: (note: string) => void;
}) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLTextAreaElement>(null);
  const cancelled = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  return (
    <div className="flex flex-col gap-1">
      <textarea
        ref={ref}
        value={value}
        maxLength={NOTE_MAX}
        rows={Math.min(8, Math.max(2, value.split("\n").length))}
        aria-label="Catatan"
        placeholder="Kenapa paper ini penting untuk TA-mu…"
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            cancelled.current = true;
            onDone(initial);
          } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.currentTarget.blur();
          }
        }}
        onBlur={() => {
          if (!cancelled.current) onDone(value.trim());
        }}
        className="field focus-ring w-full resize-none px-3 py-2 text-base text-ink-12 outline-none pointer-fine:text-meta"
      />
      <span className="text-tag text-ink-10">
        Tersimpan saat kamu keluar dari kolom. Esc untuk batal.
      </span>
    </div>
  );
}

/** Same shape as PaperItem, so nothing jumps when the list arrives. */
export function PaperItemSkeleton() {
  return (
    <li className="flex gap-3 px-3 py-3.5 md:px-4" aria-hidden>
      <Skeleton className="mt-1 size-4 rounded-sm" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="flex items-center gap-2">
          <Skeleton className="h-5.5 w-14" />
          <Skeleton className="h-3 w-44" />
        </div>
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-2/3" />
        <div className="flex gap-1.5">
          <Skeleton className="h-5.5 w-16 rounded-md" />
          <Skeleton className="h-5.5 w-12" />
        </div>
      </div>
    </li>
  );
}
