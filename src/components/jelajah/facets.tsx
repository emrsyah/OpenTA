"use client";

import { useId, useState } from "react";
import { MagnifyingGlassIcon, XIcon } from "@/components/icons";
import { Checkbox } from "@/components/ui/checkbox";
import { FilterChip } from "@/components/ui/chip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { BrowseState } from "@/lib/research/browse/params";

export type BrowsePatch =
  | Partial<BrowseState>
  | ((latest: BrowseState) => Partial<BrowseState>);

import type { BrowseFacets, FacetOption } from "@/lib/research/browse/types";
import type { WorkKind } from "@/lib/research/types";
import { cn } from "@/lib/utils";
import { YearColumns } from "./charts";

const fmt = (n: number) => n.toLocaleString("id-ID");
const PROGRAMS_SHOWN = 6;
const SUPERVISORS_SHOWN = 6;
/** Lists longer than this get a search box. */
const SEARCHABLE = 8;

function Group({
  title,
  action,
  children,
}: {
  title: string;
  /** Right of the title, e.g. "Hapus". */
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-1">
      <legend className="mb-1.5 flex w-full items-baseline justify-between gap-2 text-tag font-medium text-ink-10">
        {title}
        {action}
      </legend>
      {children}
    </fieldset>
  );
}

function ClearButton({
  onClick,
  label,
}: {
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="focus-ring rounded-sm font-normal text-brand-ink max-md:min-h-11"
    >
      Hapus
    </button>
  );
}

function CheckRow({
  option,
  checked,
  disabled,
  onChange,
}: {
  option: FacetOption;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center gap-2.5 md:min-h-7">
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => onChange(v === true)}
      />
      <label
        htmlFor={id}
        className={cn(
          "flex min-w-0 flex-1 cursor-pointer items-baseline justify-between gap-2 text-meta",
          checked ? "text-ink-12" : "text-ink-11",
          disabled && "cursor-default",
        )}
      >
        <span className="truncate" title={option.label}>
          {option.label}
        </span>
        {option.count != null && (
          <span className="shrink-0 text-tag text-ink-10 tabular-nums">
            {fmt(option.count)}
          </span>
        )}
      </label>
    </div>
  );
}

function MoreToggle({
  open,
  hidden,
  onToggle,
}: {
  open: boolean;
  hidden: number;
  onToggle: () => void;
}) {
  if (hidden <= 0 && !open) return null;
  return (
    <button
      type="button"
      onClick={onToggle}
      className="focus-ring mt-0.5 self-start rounded-sm text-meta text-brand-ink max-md:min-h-11"
    >
      {open ? "Lebih sedikit" : `${hidden} lainnya`}
    </button>
  );
}

/** A small well to narrow a long list. */
function ListSearch({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <div className="relative mb-1">
      <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3 -translate-y-1/2 text-ink-10" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="field h-8 w-full pr-7 pl-7 text-base text-ink-12 placeholder:text-ink-10 max-md:h-11 pointer-fine:text-meta [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Kosongkan"
          className="focus-ring absolute top-1/2 right-1 grid size-6 -translate-y-1/2 place-content-center rounded-sm text-ink-10 hover:text-ink-12 max-md:size-9"
        >
          <XIcon className="size-3" />
        </button>
      )}
    </div>
  );
}

const matches = (label: string, term: string) =>
  label.toLowerCase().includes(term.trim().toLowerCase());

/**
 * DESIGN.md "Hasil katalog" facet column (232px): checkboxes with counts and a year
 * histogram. With a query the counts cover the result set; without one, the catalog.
 * `expanded` (the "Semua filter" dialog) shows every option of the long lists.
 */
export function Facets({
  facets,
  state,
  onChange,
  countNote,
  expanded = false,
  onOpenAll,
}: {
  facets: BrowseFacets;
  state: BrowseState;
  /** A patch, or a function of the latest requested state (for toggles in lists). */
  onChange: (patch: BrowsePatch) => void;
  /** One line on what the counts are counted over. */
  countNote: string;
  expanded?: boolean;
  /** Opens the "Semua filter" dialog (the rail only). */
  onOpenAll?: () => void;
}) {
  const [allPrograms, setAllPrograms] = useState(false);
  const [allSupervisors, setAllSupervisors] = useState(false);
  const [programTerm, setProgramTerm] = useState("");
  const [supervisorTerm, setSupervisorTerm] = useState("");

  const toggleKind = (kind: WorkKind, on: boolean) =>
    onChange((s) => {
      const next = on
        ? [...new Set([...s.kinds, kind])]
        : s.kinds.filter((k) => k !== kind);
      return next.length ? { kinds: next } : {};
    });
  const toggleProgram = (key: string, on: boolean) =>
    onChange((s) => ({
      programs: on
        ? [...new Set([...s.programs, key])]
        : s.programs.filter((p) => p !== key),
    }));

  // Searching shows every match; otherwise the first few, chosen ones always included.
  const visible = (
    options: FacetOption[],
    term: string,
    all: boolean,
    shown: number,
    chosen: (o: FacetOption) => boolean,
  ) => {
    if (term.trim()) return options.filter((o) => matches(o.label, term));
    if (all || expanded) return options;
    const head = options.slice(0, shown);
    return [...head, ...options.slice(shown).filter(chosen)];
  };
  const programs = visible(
    facets.programs,
    programTerm,
    allPrograms,
    PROGRAMS_SHOWN,
    (o) => state.programs.includes(o.value),
  );
  const supervisors = visible(
    facets.supervisors,
    supervisorTerm,
    allSupervisors,
    SUPERVISORS_SHOWN,
    (o) => state.supervisor === o.value,
  );
  const typedSupervisor = supervisorTerm.trim();
  const offerTyped =
    typedSupervisor.length >= 3 &&
    !facets.supervisors.some(
      (s) => s.value.toLowerCase() === typedSupervisor.toLowerCase(),
    );

  const [minYear, maxYear] = facets.yearRange ?? [null, null];
  const yearOptions =
    minYear && maxYear
      ? Array.from({ length: maxYear - minYear + 1 }, (_, i) => maxYear - i)
      : [];
  const inRange = (y: number) =>
    (!state.yearFrom || y >= state.yearFrom) &&
    (!state.yearTo || y <= state.yearTo);
  const ranged = !!(state.yearFrom || state.yearTo);
  const presets = maxYear
    ? [
        { label: "2 tahun terakhir", from: maxYear - 1 },
        { label: "5 tahun terakhir", from: maxYear - 4 },
      ]
    : [];
  const onlineId = useId();

  return (
    <div className="flex flex-col gap-6">
      {(countNote || onOpenAll) && (
        <div className="flex items-start justify-between gap-3">
          <p className="text-tag text-ink-10">{countNote}</p>
          {onOpenAll && (
            <button
              type="button"
              onClick={onOpenAll}
              className="focus-ring shrink-0 rounded-sm text-tag text-brand-ink max-md:min-h-11"
            >
              Semua filter
            </button>
          )}
        </div>
      )}

      <Group title="Jenis">
        {facets.kinds.map((k) => {
          const checked = state.kinds.includes(k.value as WorkKind);
          return (
            <CheckRow
              key={k.value}
              option={k}
              checked={checked}
              disabled={checked && state.kinds.length === 1}
              onChange={(on) => toggleKind(k.value as WorkKind, on)}
            />
          );
        })}
      </Group>

      <Group
        title="Tahun"
        action={
          ranged ? (
            <ClearButton
              label="Hapus filter tahun"
              onClick={() => onChange({ yearFrom: null, yearTo: null })}
            />
          ) : undefined
        }
      >
        {facets.years.length > 1 && (
          <YearColumns
            years={facets.years}
            height={44}
            highlight={ranged ? inRange : undefined}
            className="mb-2"
          />
        )}
        <div className="grid grid-cols-2 gap-2">
          <YearSelect
            label="Dari"
            value={state.yearFrom}
            options={yearOptions}
            onChange={(v) => onChange({ yearFrom: v })}
          />
          <YearSelect
            label="Sampai"
            value={state.yearTo}
            options={yearOptions}
            onChange={(v) => onChange({ yearTo: v })}
          />
        </div>
        {presets.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {presets.map((p) => {
              const on = state.yearFrom === p.from && !state.yearTo;
              return (
                <FilterChip
                  key={p.label}
                  selected={on}
                  onClick={() =>
                    onChange(
                      on
                        ? { yearFrom: null, yearTo: null }
                        : { yearFrom: p.from, yearTo: null },
                    )
                  }
                  className="max-md:h-11"
                >
                  {p.label}
                </FilterChip>
              );
            })}
          </div>
        )}
      </Group>

      <Group title="Ketersediaan">
        <div className="flex min-h-11 items-center justify-between gap-3 md:min-h-7">
          <label
            htmlFor={onlineId}
            className="cursor-pointer text-meta text-ink-11"
          >
            Bisa dibuka online
          </label>
          <Switch
            id={onlineId}
            checked={state.online}
            onCheckedChange={(on) => onChange({ online: on })}
          />
        </div>
      </Group>

      {facets.programs.length > 0 && (
        <Group
          title="Program studi"
          action={
            state.programs.length ? (
              <ClearButton
                label="Hapus filter program studi"
                onClick={() => onChange({ programs: [] })}
              />
            ) : undefined
          }
        >
          {(expanded || facets.programs.length > SEARCHABLE) && (
            <ListSearch
              value={programTerm}
              onChange={setProgramTerm}
              placeholder="Cari program studi"
              label="Cari program studi"
            />
          )}
          {programs.map((p) => (
            <CheckRow
              key={p.value}
              option={p}
              checked={state.programs.includes(p.value)}
              onChange={(on) => toggleProgram(p.value, on)}
            />
          ))}
          {programTerm.trim() && programs.length === 0 && (
            <p className="py-1 text-meta text-ink-10">
              Tidak ada program studi dengan nama itu di hasil ini.
            </p>
          )}
          {!expanded && !programTerm.trim() && (
            <MoreToggle
              open={allPrograms}
              hidden={facets.programs.length - PROGRAMS_SHOWN}
              onToggle={() => setAllPrograms((v) => !v)}
            />
          )}
        </Group>
      )}

      {(facets.supervisors.length > 0 || state.supervisor) && (
        <Group
          title="Pembimbing"
          action={
            state.supervisor ? (
              <ClearButton
                label="Hapus filter pembimbing"
                onClick={() => onChange({ supervisor: null })}
              />
            ) : undefined
          }
        >
          <ListSearch
            value={supervisorTerm}
            onChange={setSupervisorTerm}
            placeholder="Cari nama dosen"
            label="Cari pembimbing"
          />
          {offerTyped && (
            <button
              type="button"
              onClick={() => {
                onChange({ supervisor: typedSupervisor });
                setSupervisorTerm("");
              }}
              className="focus-ring flex min-h-11 items-center gap-2 rounded-md text-left text-meta text-brand-ink md:min-h-7"
            >
              <MagnifyingGlassIcon className="size-3 shrink-0" />
              <span className="truncate">
                Pembimbing bernama “{typedSupervisor}”
              </span>
            </button>
          )}
          {supervisors.map((s) => (
            <CheckRow
              key={s.value}
              option={s}
              checked={state.supervisor === s.value}
              onChange={(on) => onChange({ supervisor: on ? s.value : null })}
            />
          ))}
          {!expanded && !supervisorTerm.trim() && (
            <MoreToggle
              open={allSupervisors}
              hidden={facets.supervisors.length - SUPERVISORS_SHOWN}
              onToggle={() => setAllSupervisors((v) => !v)}
            />
          )}
        </Group>
      )}
    </div>
  );
}

const ANY = "semua";

function YearSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: number | null;
  options: number[];
  onChange: (value: number | null) => void;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span id={id} className="text-tag text-ink-10">
        {label}
      </span>
      <Select
        value={value ? String(value) : ANY}
        onValueChange={(v) => onChange(v === ANY ? null : Number(v))}
      >
        <SelectTrigger
          size="sm"
          aria-labelledby={id}
          className="w-full tabular-nums max-md:h-11"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>Semua</SelectItem>
          {options.map((y) => (
            <SelectItem key={y} value={String(y)}>
              {y}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
