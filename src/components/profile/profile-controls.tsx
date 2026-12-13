"use client";

/**
 * The profile's controls, shared by the onboarding dialog and the Akun page so both edit the
 * same fields the same way. Each one is controlled: value in, onChange out.
 */
import { type KeyboardEvent, useState } from "react";
import useSWR from "swr";
import { CaretDownIcon, PlusIcon } from "@/components/icons";
import { FilterChip, TagChip } from "@/components/ui/chip";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  cleanInterest,
  cleanInterests,
  cohortYears,
  FACULTIES,
  type Faculty,
  INTEREST_MAX_LENGTH,
  INTERESTS_MAX,
  PROFILE_STAGES,
  type ProfileStage,
} from "@/lib/profile/options";
import type { Program } from "@/lib/research/programs";
import { cn } from "@/lib/utils";

/** Touch: 44px targets and 16px text (DESIGN.md, phones). */
const TOUCH = "pointer-coarse:h-11";

// ── Fakultas / angkatan ──────────────────────────────────────────────

export function FacultySelect({
  id,
  value,
  onChange,
  className,
}: {
  id?: string;
  value: Faculty | null;
  onChange: (value: Faculty) => void;
  className?: string;
}) {
  return (
    <Select
      // "" (not undefined) keeps the select controlled, so clearing shows the placeholder.
      value={value ?? ""}
      onValueChange={(v) => onChange(v as Faculty)}
    >
      <SelectTrigger id={id} className={cn("w-full", TOUCH, className)}>
        <SelectValue placeholder="Pilih fakultas" />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        {FACULTIES.map((f) => (
          <SelectItem key={f} value={f}>
            {f}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function CohortSelect({
  id,
  value,
  onChange,
  className,
}: {
  id?: string;
  value: number | null;
  onChange: (value: number) => void;
  className?: string;
}) {
  return (
    <Select
      value={value ? String(value) : ""}
      onValueChange={(v) => onChange(Number(v))}
    >
      <SelectTrigger
        id={id}
        className={cn("w-full tabular-nums", TOUCH, className)}
      >
        <SelectValue placeholder="Pilih angkatan" />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        {cohortYears().map((y) => (
          <SelectItem key={y} value={String(y)} className="tabular-nums">
            {y}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// ── Program studi ────────────────────────────────────────────────────

const PROGRAMS_KEY = "/api/research/filter";

async function getPrograms(url: string): Promise<{ programs: Program[] }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

/** The catalog's programme list (shared with the Beranda filter's request). */
export function usePrograms() {
  return useSWR(PROGRAMS_KEY, getPrograms, { revalidateOnFocus: false });
}

const nf = new Intl.NumberFormat("id-ID");

/**
 * Searchable list of the ~95 programmes that have theses in the catalog. The meta on each
 * row is its real thesis count, so a student can tell "S1 Informatika" from a small variant.
 */
export function ProgramCombobox({
  id,
  value,
  label,
  onChange,
  allLabel,
  onClear,
  className,
}: {
  id?: string;
  value: string | null;
  /** Label from the saved profile, shown before the list has loaded. */
  label?: string | null;
  onChange: (program: Program) => void;
  /** Adds a first row that clears the choice (a filter's "Semua program studi"). */
  allLabel?: string;
  onClear?: () => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const programs = usePrograms();
  const list = programs.data?.programs ?? [];
  const chosen = list.find((p) => p.value === value);
  const shown = chosen?.label ?? label ?? allLabel ?? null;

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o && programs.error) programs.mutate();
      }}
    >
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          className={cn(
            "group/select focus-ring flex h-9 w-full items-center justify-between gap-2 rounded-md bg-well px-3 text-left text-base pointer-fine:text-body",
            "transition-[background-color] duration-150 ease-snappy data-[state=open]:bg-well-deep",
            shown ? "text-ink-12" : "text-ink-10",
            TOUCH,
            className,
          )}
        >
          <span className="truncate">
            {shown ??
              (programs.error ? "Daftar gagal dimuat" : "Pilih program studi")}
          </span>
          <CaretDownIcon className="size-3 shrink-0 text-ink-10 transition-[rotate] duration-150 ease-snappy group-data-[state=open]/select:rotate-180" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-72 gap-0 overflow-hidden p-0"
      >
        <Command loop>
          <CommandInput
            placeholder="Cari program studi"
            className="text-base pointer-fine:text-row"
          />
          <CommandList className="max-h-[min(320px,50vh)]">
            {programs.isLoading ? (
              <p className="px-2.5 py-6 text-center text-body text-ink-10">
                Memuat…
              </p>
            ) : programs.error ? (
              <p className="px-2.5 py-6 text-center text-body text-ink-10">
                Daftar program studi gagal dimuat. Tutup lalu buka lagi untuk
                mencoba ulang.
              </p>
            ) : (
              <CommandEmpty>
                Tidak ada program studi dengan nama itu
              </CommandEmpty>
            )}
            {allLabel && onClear && !programs.isLoading && !programs.error && (
              <CommandItem
                value={allLabel}
                onSelect={() => {
                  onClear();
                  setOpen(false);
                }}
                className={cn(
                  "pointer-coarse:min-h-11",
                  !value && "bg-well font-medium",
                )}
              >
                {allLabel}
              </CommandItem>
            )}
            {list.map((p) => (
              <CommandItem
                key={p.value}
                value={p.label}
                onSelect={() => {
                  onChange(p);
                  setOpen(false);
                }}
                className={cn(
                  "pointer-coarse:min-h-11",
                  p.value === value && "bg-well font-medium",
                )}
              >
                <span className="min-w-0 flex-1 truncate">{p.label}</span>
                <span className="shrink-0 text-tag font-normal text-ink-10 tabular-nums">
                  {nf.format(p.count)} TA
                </span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

// ── Minat ────────────────────────────────────────────────────────────

/**
 * Starting points for a blank field, across faculties. They only fill the input; nothing is
 * claimed about them.
 */
// Lower case, as typed mid-sentence: they are read inside questions ("…tentang analisis sentimen?").
const INTEREST_IDEAS = [
  "analisis sentimen",
  "Internet of Things",
  "desain UX",
  "pemasaran digital",
  "keamanan jaringan",
  "rantai pasok",
];

export function InterestInput({
  id,
  value,
  onChange,
  showIdeas = true,
  className,
}: {
  id?: string;
  value: string[];
  onChange: (value: string[]) => void;
  showIdeas?: boolean;
  className?: string;
}) {
  const [term, setTerm] = useState("");
  const full = value.length >= INTERESTS_MAX;

  const add = (raw: string) => {
    const next = cleanInterests([...value, raw]);
    if (next.length !== value.length) onChange(next);
    setTerm("");
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      if (cleanInterest(term)) add(term);
    } else if (e.key === "Backspace" && !term && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  const lower = new Set(value.map((v) => v.toLocaleLowerCase("id")));
  const ideas = INTEREST_IDEAS.filter(
    (i) => !lower.has(i.toLocaleLowerCase("id")),
  );

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="field flex min-h-9 flex-wrap items-center gap-1.5 px-1.5 py-1.5 focus-within:bg-well-deep pointer-coarse:min-h-11">
        {value.map((t) => (
          <TagChip
            key={t}
            removeLabel={`Hapus ${t}`}
            onRemove={() => onChange(value.filter((x) => x !== t))}
          >
            {t}
          </TagChip>
        ))}
        {!full && (
          <input
            id={id}
            className="h-6 min-w-32 flex-1 bg-transparent px-1.5 text-base text-ink-12 outline-none placeholder:text-ink-10 pointer-fine:text-body"
            placeholder={
              value.length ? "Tambah topik" : "Contoh: deteksi hoaks"
            }
            value={term}
            maxLength={INTEREST_MAX_LENGTH}
            enterKeyHint="done"
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={onKey}
            onBlur={() => cleanInterest(term) && add(term)}
          />
        )}
      </div>
      <p className="text-tag text-ink-10">
        {full
          ? `Sudah ${INTERESTS_MAX} topik. Hapus satu untuk menggantinya.`
          : "Tekan Enter setelah tiap topik. Paling banyak 5."}
      </p>
      {showIdeas && !full && ideas.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {ideas.map((idea) => (
            <FilterChip
              key={idea}
              onClick={() => add(idea)}
              className="pointer-coarse:h-11"
            >
              <PlusIcon className="size-3 text-ink-10" />
              {idea}
            </FilterChip>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Tahap TA ─────────────────────────────────────────────────────────

export function StagePicker({
  value,
  onChange,
  className,
}: {
  value: ProfileStage | null;
  onChange: (value: ProfileStage) => void;
  className?: string;
}) {
  return (
    <RadioGroup
      aria-label="Tahap TA"
      value={value ?? ""}
      onValueChange={(v) => onChange(v as ProfileStage)}
      className={cn("gap-1", className)}
    >
      {PROFILE_STAGES.map((s) => (
        <label
          key={s.value}
          className={cn(
            "flex min-h-13 cursor-pointer items-center gap-3 rounded-md px-3 py-2 transition-colors duration-150 ease-snappy",
            value === s.value ? "bg-well" : "pointer-fine:hover:bg-well/60",
          )}
        >
          <RadioGroupItem value={s.value} />
          <span className="flex min-w-0 flex-col">
            <span
              className={cn(
                "text-row text-ink-12",
                value === s.value && "font-medium",
              )}
            >
              {s.label}
            </span>
            <span className="text-meta text-ink-10">{s.description}</span>
          </span>
        </label>
      ))}
    </RadioGroup>
  );
}

/** Compact stage choice for a 48px settings row. */
export function StageSelect({
  id,
  value,
  onChange,
  className,
}: {
  id?: string;
  value: ProfileStage | null;
  onChange: (value: ProfileStage) => void;
  className?: string;
}) {
  return (
    <Select
      value={value ?? ""}
      onValueChange={(v) => onChange(v as ProfileStage)}
    >
      <SelectTrigger id={id} className={cn("w-full", TOUCH, className)}>
        <SelectValue placeholder="Pilih tahap" />
      </SelectTrigger>
      <SelectContent>
        {PROFILE_STAGES.map((s) => (
          <SelectItem key={s.value} value={s.value}>
            {s.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
