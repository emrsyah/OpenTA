"use client";

import { useId, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

function Group({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-1">
      <legend className="mb-1.5 text-tag font-medium text-ink-10">
        {title}
      </legend>
      {children}
    </fieldset>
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

/**
 * DESIGN.md "Hasil katalog" facet column (232px): checkboxes with counts and a year
 * histogram. With a query the counts cover the result set; without one, the catalog.
 */
export function Facets({
  facets,
  state,
  onChange,
  countNote,
}: {
  facets: BrowseFacets;
  state: BrowseState;
  /** A patch, or a function of the latest requested state (for toggles in lists). */
  onChange: (patch: BrowsePatch) => void;
  /** One line on what the counts are counted over. */
  countNote: string;
}) {
  const [allPrograms, setAllPrograms] = useState(false);
  const [allSupervisors, setAllSupervisors] = useState(false);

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

  const programs = allPrograms
    ? facets.programs
    : facets.programs.slice(0, PROGRAMS_SHOWN);
  const supervisors = allSupervisors
    ? facets.supervisors
    : facets.supervisors.slice(0, SUPERVISORS_SHOWN);

  const [minYear, maxYear] = facets.yearRange ?? [null, null];
  const yearOptions =
    minYear && maxYear
      ? Array.from({ length: maxYear - minYear + 1 }, (_, i) => maxYear - i)
      : [];
  const inRange = (y: number) =>
    (!state.yearFrom || y >= state.yearFrom) &&
    (!state.yearTo || y <= state.yearTo);
  const ranged = !!(state.yearFrom || state.yearTo);

  return (
    <div className="flex flex-col gap-6">
      <p className="text-tag text-ink-10">{countNote}</p>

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

      <Group title="Tahun">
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
      </Group>

      {facets.programs.length > 0 && (
        <Group title="Program studi">
          {programs.map((p) => (
            <CheckRow
              key={p.value}
              option={p}
              checked={state.programs.includes(p.value)}
              onChange={(on) => toggleProgram(p.value, on)}
            />
          ))}
          <MoreToggle
            open={allPrograms}
            hidden={facets.programs.length - PROGRAMS_SHOWN}
            onToggle={() => setAllPrograms((v) => !v)}
          />
        </Group>
      )}

      {facets.supervisors.length > 0 && (
        <Group title="Pembimbing">
          {supervisors.map((s) => (
            <CheckRow
              key={s.value}
              option={s}
              checked={state.supervisor === s.value}
              onChange={(on) => onChange({ supervisor: on ? s.value : null })}
            />
          ))}
          <MoreToggle
            open={allSupervisors}
            hidden={facets.supervisors.length - SUPERVISORS_SHOWN}
            onToggle={() => setAllSupervisors((v) => !v)}
          />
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
