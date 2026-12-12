"use client";

import { type KeyboardEvent, useEffect, useState } from "react";
import useSWR from "swr";
import { useDebounce } from "use-debounce";
import { MagnifyingGlassIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { FilterChip, TagChip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  activeFilterCount,
  cleanFilters,
  FILTER_KINDS,
} from "@/lib/research/answer-options";
import type { SearchFilters, WorkKind } from "@/lib/research/types";
import { cn } from "@/lib/utils";

type Program = {
  value: string;
  label: string;
  publishers: string[];
  count: number;
};

const ALL_PROGRAMS = "semua";

const jsonFetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Gagal memuat");
  return res.json();
};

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

  const programs = useSWR<{ programs: Program[] }>(
    open ? "/api/research/filter" : null,
    jsonFetcher,
    { revalidateOnFocus: false },
  );
  const programList = programs.data?.programs ?? [];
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

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="w-95 gap-4" side="top" align="start">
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
          <Select
            value={chosenProgram?.value ?? ALL_PROGRAMS}
            onValueChange={(v) => {
              const p = programList.find((x) => x.value === v);
              setDraft({ ...draft, publishers: p ? p.publishers : undefined });
            }}
            disabled={!programs.data}
          >
            <SelectTrigger className="w-full" aria-label="Program studi">
              <SelectValue
                placeholder={programs.error ? "Gagal memuat" : "Memuat…"}
              />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value={ALL_PROGRAMS}>Semua program studi</SelectItem>
              {programList.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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

        <div className="-mx-4 -mb-4 flex items-center gap-2 border-line border-t-[0.5px] px-4 py-3">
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
          <Button
            variant="ghost"
            size="sm"
            onClick={reset}
            disabled={activeFilterCount(effective) === 0 && !term}
          >
            Reset
          </Button>
          <Button size="sm" onClick={apply} disabled={yearsInvalid}>
            Terapkan
          </Button>
        </div>
      </PopoverContent>
    </Popover>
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
