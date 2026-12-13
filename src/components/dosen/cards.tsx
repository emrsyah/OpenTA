"use client";

/**
 * Cari dosen, left column (DESIGN.md "Cari dosen"): the insight strip, lecturer cards
 * and the folded row of the remaining lecturers. Every number is from the find query.
 */
import Link from "next/link";
import { useState } from "react";
import {
  ArrowRightIcon,
  CaretDownIcon,
  CheckIcon,
  PlusIcon,
} from "@/components/icons";
import { Avatar, AvatarFallback, initials } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { lecturerHref } from "@/lib/research/lecturers/names";
import type {
  FindResult,
  LecturerCardData,
} from "@/lib/research/lecturers/types";
import { cn } from "@/lib/utils";
import { fmt, Reasons, TAP, thesisHref } from "./bits";
import { MiniBars, MiniColumns, Sparkline } from "./viz";

export const MAX_COMPARE = 3;

export type HrefContext = { q?: string; topik?: string; prodi?: string };

// ── Strip ────────────────────────────────────────────────────────────

function StripCard({
  title,
  value,
  unit,
  children,
}: {
  title: string;
  value: string;
  unit: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg bg-raised p-4 shadow-card">
      <div className="flex flex-col gap-0.5">
        <h3 className="text-meta font-medium text-ink-11">{title}</h3>
        <p className="flex items-baseline gap-1.5">
          <span className="text-[18px] leading-6 font-medium text-ink-12 tabular-nums">
            {value}
          </span>
          <span className="truncate text-tag text-ink-10">{unit}</span>
        </p>
      </div>
      {children}
    </section>
  );
}

export function InsightStrip({ result }: { result: FindResult }) {
  const { strip, mode, years, latestYear } = result;
  const browsing = mode === "browse";
  const topMethod = strip.methods[0];
  const project = result.projects[0];
  const byRelevant = [...result.lecturers]
    .sort((a, b) => (browsing ? b.recent - a.recent : b.relevant - a.relevant))
    .slice(0, 4);

  return (
    // Phones: a row that scrolls sideways, so the strip does not push the list away.
    <div className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0 *:max-sm:w-[80%] *:max-sm:shrink-0 *:max-sm:snap-start [scrollbar-width:none]">
      <StripCard
        title={
          browsing
            ? "TA per tahun"
            : mode === "topic"
              ? "TA bertopik ini"
              : "TA dekat topik ini"
        }
        value={`${fmt(strip.total)}${strip.capped ? "+" : ""}`}
        unit={`TA, ${years[0]}–${latestYear}`}
      >
        <MiniColumns values={strip.perYear} years={years} />
      </StripCard>

      <StripCard
        title="Metode yang sering dipakai"
        value={topMethod ? fmt(topMethod.count) : "0"}
        unit={topMethod ? `TA pakai ${topMethod.label}` : "belum tercatat"}
      >
        {strip.methods.length > 0 ? (
          <MiniBars items={strip.methods.slice(0, 4)} />
        ) : (
          <p className="text-tag text-ink-10">
            Metode belum diekstrak dari TA ini.
          </p>
        )}
      </StripCard>

      {project ? (
        <StripCard
          title="Cocok dengan proyekmu"
          value={fmt(project.lecturers.length)}
          unit={`dosen membimbing TA di “${project.title}”`}
        >
          <MiniBars
            items={project.lecturers.slice(0, 4).map((l) => ({
              label: l.displayName,
              count: l.theses,
            }))}
          />
        </StripCard>
      ) : (
        <StripCard
          title={browsing ? `Dosen aktif ${latestYear}` : "Pembimbing"}
          value={fmt(strip.lecturers)}
          unit={browsing ? "dosen membimbing TA" : "dosen pernah membimbing"}
        >
          <MiniBars
            items={byRelevant.map((l) => ({
              label: l.displayName,
              count: browsing ? l.recent : l.relevant,
            }))}
          />
        </StripCard>
      )}
    </div>
  );
}

// ── Lecturer card ────────────────────────────────────────────────────

export function LecturerCard({
  lecturer: l,
  result,
  hrefContext,
  selected,
  compared,
  compareFull,
  onSelect,
  onToggleCompare,
}: {
  lecturer: LecturerCardData;
  result: Pick<FindResult, "mode" | "years" | "latestYear" | "nearestOnly">;
  hrefContext: HrefContext;
  selected: boolean;
  compared: boolean;
  compareFull: boolean;
  onSelect: () => void;
  onToggleCompare: () => void;
}) {
  const browsing = result.mode === "browse";
  // Nearest-only: nobody has an on-topic thesis, so show their own totals instead of 0.
  const overall = browsing || result.nearestOnly;
  const count = browsing
    ? l.recent
    : result.nearestOnly
      ? l.thesisCount
      : l.relevant;
  const countLabel = browsing
    ? `TA di ${result.latestYear - 1}–${result.latestYear}`
    : result.nearestOnly
      ? "TA dibimbing"
      : "TA di topik ini";
  const latestLabel = overall ? "TA terbaru" : "TA terbaru di topik ini";

  return (
    <article
      aria-current={selected ? "true" : undefined}
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-lg bg-raised p-4 shadow-card transition-shadow duration-150 ease-snappy",
        selected && "ring-[1.5px] ring-ink-10",
      )}
    >
      <div className="flex items-start gap-3">
        <Avatar>
          <AvatarFallback>{initials(l.displayName)}</AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className="min-w-0">
            <button
              type="button"
              onClick={onSelect}
              aria-expanded={selected}
              className={cn(
                "focus-ring max-w-full rounded-sm text-left text-row font-medium text-ink-12 transition-colors duration-150 ease-snappy hover:text-brand-ink",
                "line-clamp-2 break-words",
              )}
            >
              {l.displayName}
            </button>
          </h3>
          <p className="truncate text-tag text-ink-10">
            {[
              l.program,
              `${fmt(l.thesisCount)} TA`,
              l.firstYear && l.lastYear
                ? l.firstYear === l.lastYear
                  ? `${l.firstYear}`
                  : `${l.firstYear}–${l.lastYear}`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex shrink-0 items-end gap-2.5">
          <div className="flex flex-col items-end">
            <span className="text-[18px] leading-6 font-medium text-ink-12 tabular-nums">
              {fmt(count)}
            </span>
            <span className="text-right text-tag leading-4 whitespace-nowrap text-ink-10">
              {countLabel}
            </span>
          </div>
          {l.series.some((v) => v > 0) && (
            <Sparkline
              values={l.series}
              years={result.years}
              label={countLabel}
              className="max-sm:hidden"
            />
          )}
        </div>
      </div>

      {l.topics.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {l.topics.map((t) => (
            <Badge key={t.id} className="max-w-full">
              <span className="truncate">{t.label}</span>
            </Badge>
          ))}
        </div>
      )}

      {l.latest && (
        <p className="flex min-w-0 items-baseline gap-1.5 text-meta">
          <span className="shrink-0 text-ink-10">{latestLabel}</span>
          <Link
            href={thesisHref(l.latest.id)}
            className="focus-ring min-w-0 truncate rounded-sm text-ink-12 underline-offset-2 hover:underline"
            title={l.latest.title}
          >
            {l.latest.title}
          </Link>
          {l.latest.year && (
            <span className="shrink-0 text-tag text-ink-10 tabular-nums">
              {l.latest.year}
            </span>
          )}
        </p>
      )}

      <Reasons
        title={browsing ? "Kenapa muncul" : "Kenapa cocok"}
        items={l.reasons}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          size="xs"
          className={TAP}
          aria-pressed={compared}
          disabled={!compared && compareFull}
          onClick={onToggleCompare}
          title={
            !compared && compareFull
              ? `Maksimal ${MAX_COMPARE} dosen dibandingkan`
              : undefined
          }
        >
          {compared ? <CheckIcon /> : <PlusIcon />}
          {compared ? "Dibandingkan" : "Bandingkan"}
        </Button>
        <Button variant="ghost" size="xs" className={TAP} asChild>
          <Link href={lecturerHref(l.name, hrefContext)}>
            Profil
            <ArrowRightIcon />
          </Link>
        </Button>
      </div>
    </article>
  );
}

// ── Folded rest ──────────────────────────────────────────────────────

/** The remaining lecturers as one row that opens into a compact list. */
export function FoldedLecturers({
  lecturers,
  result,
  hrefContext,
  compare,
  onToggleCompare,
  onSelect,
}: {
  lecturers: LecturerCardData[];
  result: Pick<FindResult, "mode" | "latestYear" | "nearestOnly">;
  hrefContext: HrefContext;
  compare: number[];
  onToggleCompare: (id: number) => void;
  onSelect: (id: number) => void;
}) {
  const [open, setOpen] = useState(false);
  if (!lecturers.length) return null;
  const browsing = result.mode === "browse";
  const names = lecturers
    .slice(0, 3)
    .map((l) => l.displayName)
    .join(", ");

  return (
    <section className="rounded-lg bg-raised shadow-card">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="focus-ring flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left max-md:min-h-11"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-body font-medium text-ink-12">
            {fmt(lecturers.length)} dosen lain
          </span>
          <span className="truncate text-tag text-ink-10">
            {names}
            {lecturers.length > 3 ? ", …" : ""}
          </span>
        </span>
        <CaretDownIcon
          className={cn(
            "size-3.5 shrink-0 text-ink-10 transition-transform duration-200 ease-snappy motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      {open && (
        <ul className="border-t-[0.5px] border-line">
          {lecturers.map((l) => {
            const compared = compare.includes(l.id);
            const full = compare.length >= MAX_COMPARE;
            return (
              <li
                key={l.id}
                className="flex items-center gap-3 border-b-[0.5px] border-line px-4 py-2 last:border-0"
              >
                <Avatar size="sm">
                  <AvatarFallback>{initials(l.displayName)}</AvatarFallback>
                </Avatar>
                <button
                  type="button"
                  onClick={() => onSelect(l.id)}
                  className="focus-ring flex min-w-0 flex-1 flex-col rounded-sm text-left max-md:min-h-11 max-md:justify-center"
                >
                  <span className="truncate text-body text-ink-12">
                    {l.displayName}
                  </span>
                  <span className="truncate text-tag text-ink-10">
                    {browsing
                      ? `${fmt(l.recent)} TA di ${result.latestYear - 1}–${result.latestYear}`
                      : result.nearestOnly
                        ? `${fmt(l.thesisCount)} TA dibimbing`
                        : `${fmt(l.relevant)} dari ${fmt(l.thesisCount)} TA di topik ini`}
                  </span>
                </button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="max-md:size-11"
                  aria-pressed={compared}
                  aria-label={
                    compared
                      ? `Batal bandingkan ${l.displayName}`
                      : `Bandingkan ${l.displayName}`
                  }
                  disabled={!compared && full}
                  onClick={() => onToggleCompare(l.id)}
                >
                  {compared ? <CheckIcon /> : <PlusIcon />}
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="max-md:size-11"
                  asChild
                >
                  <Link
                    href={lecturerHref(l.name, hrefContext)}
                    aria-label={`Profil ${l.displayName}`}
                  >
                    <ArrowRightIcon />
                  </Link>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
