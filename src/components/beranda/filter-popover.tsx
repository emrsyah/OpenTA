"use client";

import { type KeyboardEvent, useEffect, useState } from "react";
import useSWR from "swr";
import { useDebounce } from "use-debounce";
import { MagnifyingGlassIcon } from "@/components/icons";
import {
  ProgramCombobox,
  usePrograms,
} from "@/components/profile/profile-controls";
import { Button } from "@/components/ui/button";
import { FilterChip, TagChip } from "@/components/ui/chip";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { useMediaQuery } from "@/hooks/use-media-query";
import {
  activeFilterCount,
  cleanFilters,
  FILTER_KINDS,
} from "@/lib/research/answer-options";
import type { SearchFilters, WorkKind } from "@/lib/research/types";
import { cn } from "@/lib/utils";

async function countMatches(filters: SearchFilters): Promise<number> {
  const res = await fetch("/api/research/filter", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filters }),
  });
  if (!res.ok) throw new Error("Gagal menghitung");
  const { total } = (await res.json()) as { total: number };
  return total;
}

function yearOf(value: string): number | undefined {
  const n = Number(value);
  return Number.isInteger(n) && n > 1900 && n < 2100 ? n : undefined;
}

/**
 * Beranda filter (DESIGN.md "Popover filter"): edits a draft, shows how many catalog rows
 * match it, and only changes the composer on "Terapkan".
 */
export function FilterPopover({
  value,
  onApply,
  children,
}: {
  value: SearchFilters;
  onApply: (filters: SearchFilters) => void;
  /** The trigger (the composer's Filter tool). */
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<SearchFilters>(value);
  const [yearFrom, setYearFrom] = useState("");
  const [yearTo, setYearTo] = useState("");
  const [term, setTerm] = useState("");

  useEffect(() => {
    if (!open) return;
    setDraft(value);
    setYearFrom(value.yearFrom ? String(value.yearFrom) : "");
    setYearTo(value.yearTo ? String(value.yearTo) : "");
    setTerm("");
  }, [open, value]);

  const programList = usePrograms().data?.programs ?? [];
  const chosenProgram = draft.publishers?.length
    ? programList.find((p) =>
        p.publishers.includes(draft.publishers?.[0] ?? ""),
      )
    : undefined;

  const effective = cleanFilters({
    ...draft,
    yearFrom: yearOf(yearFrom),
    yearTo: yearOf(yearTo),
  });
  const [debounced] = useDebounce(JSON.stringify(effective), 300);
  const count = useSWR(
    open ? ["filter-count", debounced] : null,
    ([, f]) => countMatches(JSON.parse(f) as SearchFilters),
    { revalidateOnFocus: false, keepPreviousData: true },
  );

  const toggleKind = (kind: WorkKind) => {
    const kinds = new Set(draft.kinds ?? []);
    if (kinds.has(kind)) kinds.delete(kind);
    else kinds.add(kind);
    setDraft({ ...draft, kinds: kinds.size ? [...kinds] : undefined });
  };

  const addTerm = () => {
    const t = term.trim();
    if (!t) return;
    const current = draft.mustMention ?? [];
    if (!current.some((x) => x.toLowerCase() === t.toLowerCase())) {
      setDraft({ ...draft, mustMention: [...current, t].slice(0, 8) });
    }
    setTerm("");
  };

  const onTermKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTerm();
    } else if (e.key === "Backspace" && !term && draft.mustMention?.length) {
      setDraft({ ...draft, mustMention: draft.mustMention.slice(0, -1) });
    }
  };

  const yearsInvalid =
    !!effective.yearFrom &&
    !!effective.yearTo &&
    effective.yearFrom > effective.yearTo;

  const apply = () => {
    if (yearsInvalid) return;
    const pending = term.trim();
    const withTerm = pending
      ? cleanFilters({
          ...effective,
          mustMention: [...(effective.mustMention ?? []), pending],
        })
      : effective;
    onApply(withTerm);
    setOpen(false);
  };

  const reset = () => {
    setDraft({});
    setYearFrom("");
    setYearTo("");
    setTerm("");
  };

  const phone = useMediaQuery("(max-width: 767px)");
  const fields = (
    <FilterFields
      draft={draft}
      setDraft={setDraft}
      yearFrom={yearFrom}
      setYearFrom={setYearFrom}
      yearTo={yearTo}
      setYearTo={setYearTo}
      yearsInvalid={yearsInvalid}
      chosenProgram={chosenProgram}
      term={term}
      setTerm={setTerm}
      onTermKey={onTermKey}
      addTerm={addTerm}
      toggleKind={toggleKind}
    />
  );

  const countLine = (
    <p
      className={cn(
        "min-w-0 flex-1 text-meta text-ink-10 tabular-nums transition-opacity duration-150 ease-snappy",
        count.isValidating && "opacity-60",
      )}
      aria-live="polite"
    >
      {count.error
        ? "Jumlah belum bisa dihitung"
        : count.data === undefined
          ? "Menghitung…"
          : `${count.data.toLocaleString("id-ID")} paper cocok`}
    </p>
  );
  const resetButton = (
    <Button
      variant="ghost"
      size="sm"
      onClick={reset}
      disabled={activeFilterCount(effective) === 0 && !term}
    >
      Reset
    </Button>
  );
  const applyButton = (
    <Button size="sm" onClick={apply} disabled={yearsInvalid}>
      Terapkan
    </Button>
  );

  // Phones: a bottom sheet with the count under the title and full-width actions,
  // instead of a popover squeezed between the composer and the keyboard.
  if (phone) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>{children}</DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Filter</DialogTitle>
            <DialogDescription asChild>{countLine}</DialogDescription>
          </DialogHeader>
          <DialogBody className="gap-5">{fields}</DialogBody>
          <DialogFooter>
            {resetButton}
            {applyButton}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="w-95 gap-4" side="top" align="start">
        {fields}
        <div className="-mx-4 -mb-4 flex items-center gap-2 border-line border-t-[0.5px] px-4 py-3">
          {countLine}
          {resetButton}
          {applyButton}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function FilterFields({
  draft,
  setDraft,
  yearFrom,
  setYearFrom,
  yearTo,
  setYearTo,
  yearsInvalid,
  chosenProgram,
  term,
  setTerm,
  onTermKey,
  addTerm,
  toggleKind,
}: {
  draft: SearchFilters;
  setDraft: (f: SearchFilters) => void;
  yearFrom: string;
  setYearFrom: (v: string) => void;
  yearTo: string;
  setYearTo: (v: string) => void;
  yearsInvalid: boolean;
  chosenProgram: { value: string } | undefined;
  term: string;
  setTerm: (v: string) => void;
  onTermKey: (e: KeyboardEvent<HTMLInputElement>) => void;
  addTerm: () => void;
  toggleKind: (kind: WorkKind) => void;
}) {
  return (
    <>
      <Field label="Jenis karya">
        <div className="flex flex-wrap gap-1.5">
          {FILTER_KINDS.map((k) => (
            <FilterChip
              key={k.value}
              selected={draft.kinds?.includes(k.value) ?? false}
              onClick={() => toggleKind(k.value)}
            >
              {k.label}
            </FilterChip>
          ))}
        </div>
      </Field>

      <Field label="Tahun" htmlFor="filter-year-from">
        <div className="flex items-center gap-2">
          <Input
            id="filter-year-from"
            inputMode="numeric"
            placeholder="Dari"
            aria-label="Tahun dari"
            value={yearFrom}
            onChange={(e) => setYearFrom(e.target.value.replace(/\D/g, ""))}
            maxLength={4}
            aria-invalid={yearsInvalid || undefined}
          />
          <span className="text-body text-ink-10" aria-hidden>
            –
          </span>
          <Input
            inputMode="numeric"
            placeholder="Sampai"
            aria-label="Tahun sampai"
            value={yearTo}
            onChange={(e) => setYearTo(e.target.value.replace(/\D/g, ""))}
            maxLength={4}
            aria-invalid={yearsInvalid || undefined}
          />
        </div>
        {yearsInvalid && (
          <p className="text-tag text-danger-ink">
            Tahun awal lebih besar dari tahun akhir.
          </p>
        )}
      </Field>

      <Field label="Program studi">
        <ProgramCombobox
          value={chosenProgram?.value ?? null}
          allLabel="Semua program studi"
          onChange={(p) => setDraft({ ...draft, publishers: p.publishers })}
          onClear={() => setDraft({ ...draft, publishers: undefined })}
        />
      </Field>

      <Field label="Pembimbing" htmlFor="filter-supervisor">
        <div className="relative">
          <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-ink-10" />
          <Input
            id="filter-supervisor"
            className="pl-8"
            placeholder="Cari nama dosen"
            value={draft.supervisor ?? ""}
            onChange={(e) =>
              setDraft({ ...draft, supervisor: e.target.value || undefined })
            }
          />
        </div>
      </Field>

      <Field label="Harus menyebut" htmlFor="filter-terms">
        <div className="field flex min-h-9 flex-wrap items-center gap-1.5 px-1.5 py-1.5 focus-within:bg-well-deep">
          {draft.mustMention?.map((t) => (
            <TagChip
              key={t}
              removeLabel={`Hapus ${t}`}
              onRemove={() =>
                setDraft({
                  ...draft,
                  mustMention: draft.mustMention?.filter((x) => x !== t),
                })
              }
            >
              {t}
            </TagChip>
          ))}
          <input
            id="filter-terms"
            className="h-6 min-w-24 flex-1 bg-transparent px-1.5 text-base text-ink-12 outline-none placeholder:text-ink-10 pointer-fine:text-body"
            placeholder={draft.mustMention?.length ? "" : "Tambah kata kunci"}
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={onTermKey}
            onBlur={addTerm}
          />
        </div>
      </Field>

      <label className="flex items-center justify-between gap-3 text-body text-ink-12">
        Hanya yang bisa dibuka online
        <Switch
          checked={draft.hasLink ?? false}
          onCheckedChange={(on) =>
            setDraft({ ...draft, hasLink: on || undefined })
          }
        />
      </label>
    </>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {htmlFor ? (
        <label htmlFor={htmlFor} className="text-meta font-medium text-ink-11">
          {label}
        </label>
      ) : (
        <span className="text-meta font-medium text-ink-11">{label}</span>
      )}
      {children}
    </div>
  );
}
