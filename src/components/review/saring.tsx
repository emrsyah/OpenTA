"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeftIcon, ArrowSquareOutIcon } from "@/components/icons";
import { QuotaNote } from "@/components/quota/quota";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Spinner } from "@/components/ui/spinner";
import type { Decision } from "@/db/schema/review";
import { useMediaQuery } from "@/hooks/use-media-query";
import { KIND_LABEL } from "@/lib/research/catalog-meta";
import { findMarks, segments } from "@/lib/review/highlight";
import type { ReviewItem, ReviewView } from "@/lib/review/projects";
import { displayTitle } from "@/lib/review/shared";
import { cn } from "@/lib/utils";
import {
  DECISION_DOT,
  DECISION_LABEL,
  MET_BADGE,
  MET_LABEL,
  MET_TINT,
} from "./labels";
import { countsOf, type ScreenState } from "./use-review";

const FILTERS: Decision[] = ["pending", "maybe", "include", "exclude"];
const CHOICES: Array<{ decision: Exclude<Decision, "pending">; key: string }> =
  [
    { decision: "include", key: "m" },
    { decision: "maybe", key: "r" },
    { decision: "exclude", key: "k" },
  ];

export function Saring({
  review,
  screen,
  screenNote,
  onRetry,
  onDecide,
  filter,
  onFilter,
}: {
  review: ReviewView;
  screen: ScreenState;
  /** Why screening paused (the daily quota), when `screen` is "limited". */
  screenNote: string | null;
  onRetry: () => void;
  onDecide: (
    id: number,
    decision: Decision,
    note: string | null,
  ) => Promise<boolean>;
  filter: Decision;
  onFilter: (f: Decision) => void;
}) {
  const counts = countsOf(review);
  const list = useMemo(
    () => review.items.filter((i) => i.decision === filter),
    [review.items, filter],
  );
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const phone = !useMediaQuery("(min-width: 768px)");
  // On phones the list and the paper are two screens.
  const [phoneDetail, setPhoneDetail] = useState(false);

  // Keep a selection inside the list; follow the list when the selected paper leaves it.
  const selected =
    list.find((i) => i.paper.id === selectedId) ??
    (phone ? null : list[0]) ??
    null;

  const pick = (id: number) => {
    setSelectedId(id);
    if (phone) setPhoneDetail(true);
  };

  async function decide(
    item: ReviewItem,
    decision: Decision,
    note: string | null,
  ) {
    // The next paper in this list, picked before the decision moves this one out of it.
    const at = list.findIndex((i) => i.paper.id === item.paper.id);
    const next = list[at + 1] ?? list[at - 1] ?? null;
    if (decision !== filter) setSelectedId(next?.paper.id ?? null);
    if (phone && decision !== filter && !next) setPhoneDetail(false);
    return onDecide(item.paper.id, decision, note);
  }

  // ↑ ↓ move through the list.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || !selected) return;
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const at = list.findIndex((i) => i.paper.id === selected.paper.id);
      const next = list[at + (e.key === "ArrowDown" ? 1 : -1)];
      if (next) {
        e.preventDefault();
        setSelectedId(next.paper.id);
        document
          .getElementById(`saring-${next.paper.id}`)
          ?.scrollIntoView({ block: "nearest" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [list, selected]);

  const decided = counts.include + counts.maybe + counts.exclude;
  const pct = (n: number) => `${counts.total ? (n / counts.total) * 100 : 0}%`;

  const queue = (
    <aside className="flex w-full min-h-0 flex-col md:w-85 md:shrink-0 md:border-r-[0.5px] md:border-line">
      <div className="flex flex-col gap-3 px-5 pt-4 pb-3 md:px-4">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-meta text-ink-11 tabular-nums">
            {decided} dari {counts.total} diputuskan
          </p>
          {screen === "running" ? (
            <p className="flex items-center gap-1.5 text-meta text-ink-10 tabular-nums">
              <Spinner className="size-3" />
              Mengecek {counts.total - counts.unchecked}/{counts.total}
            </p>
          ) : (
            counts.unchecked > 0 &&
            screen !== "limited" && <QuotaNote action="saring" compact />
          )}
        </div>
        <div
          className="flex h-1.5 overflow-hidden rounded-full bg-viz-track"
          role="img"
          aria-label={`${counts.include} masuk, ${counts.maybe} ragu, ${counts.exclude} keluar`}
        >
          <span
            className="bg-success-solid"
            style={{ width: pct(counts.include) }}
          />
          <span className="bg-brand" style={{ width: pct(counts.maybe) }} />
          <span className="bg-ink-9" style={{ width: pct(counts.exclude) }} />
        </div>
        <Segmented
          value={filter}
          onValueChange={(v) => onFilter(v as Decision)}
          className="w-full"
          aria-label="Tampilkan"
        >
          {FILTERS.map((f) => (
            <SegmentedItem
              key={f}
              value={f}
              count={counts[f]}
              className="flex-1"
            >
              {DECISION_LABEL[f]}
            </SegmentedItem>
          ))}
        </Segmented>
        {screen === "limited" && (
          <EmptyState
            className="bg-warning-tint [&_p:first-of-type]:text-warning-ink"
            title="Pengecekan otomatis dijeda"
            description={`${screenNote ?? "Kuota penyaringan hari ini sudah habis."} ${counts.unchecked} abstrak belum dicek; kamu tetap bisa memutuskan sendiri.`}
          />
        )}
        {screen === "failed" && (
          <EmptyState
            className="bg-danger-tint"
            title="Pengecekan otomatis berhenti"
            description={`${counts.unchecked} abstrak belum dicek. Kamu tetap bisa memutuskan sendiri.`}
            action={
              <Button
                variant="secondary"
                size="sm"
                className="max-md:h-11"
                onClick={onRetry}
              >
                Coba lagi
              </Button>
            }
          />
        )}
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {list.length === 0 && (
          <li className="px-2">
            <EmptyState
              title={
                filter === "pending"
                  ? "Semua paper sudah diputuskan"
                  : `Belum ada paper ${DECISION_LABEL[filter].toLowerCase()}`
              }
              description={
                filter === "pending"
                  ? "Lihat Masuk untuk paper yang akan kamu tinjau."
                  : undefined
              }
            />
          </li>
        )}
        {list.map((item) => (
          <li key={item.paper.id}>
            <button
              id={`saring-${item.paper.id}`}
              type="button"
              onClick={() => pick(item.paper.id)}
              aria-current={selected?.paper.id === item.paper.id}
              className={cn(
                "focus-ring flex w-full flex-col gap-1 rounded-md px-3 py-2.5 text-left transition-colors duration-150 ease-snappy max-md:min-h-11",
                selected?.paper.id === item.paper.id && !phone
                  ? "bg-well"
                  : "pointer-fine:hover:bg-control-hover",
              )}
            >
              <span className="line-clamp-2 text-body font-medium text-ink-12">
                {displayTitle(item.paper.title)}
              </span>
              <span className="truncate text-meta text-ink-10">
                {[item.paper.authors[0], item.paper.year]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <SuggestionLine item={item} />
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );

  if (phone) {
    return phoneDetail && selected ? (
      <Detail
        key={selected.paper.id}
        review={review}
        item={selected}
        onDecide={decide}
        onBack={() => setPhoneDetail(false)}
      />
    ) : (
      queue
    );
  }

  return (
    <div className="flex min-h-0 flex-1 border-t-[0.5px] border-line">
      {queue}
      {selected ? (
        <Detail
          key={selected.paper.id}
          review={review}
          item={selected}
          onDecide={decide}
        />
      ) : (
        <div className="flex-1 p-6">
          <EmptyState title="Pilih paper dari daftar" />
        </div>
      )}
    </div>
  );
}

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  return (
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    !!t?.closest(
      "input, textarea, select, [contenteditable=true], [role=menu], [role=dialog]",
    )
  );
}

function SuggestionLine({ item }: { item: ReviewItem }) {
  if (!item.suggestion) {
    return (
      <span className="flex items-center gap-1.5 text-meta text-ink-10">
        <Spinner className="size-3" />
        Mengecek kriteria…
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-meta text-ink-11">
      <span
        aria-hidden
        className={cn("size-1.5 rounded-full", DECISION_DOT[item.suggestion])}
      />
      Saran: {DECISION_LABEL[item.suggestion].toLowerCase()}
    </span>
  );
}

/** "2 dari 3 kriteria wajib terbukti, 1 sebagian": the same checks the badge comes from. */
export function suggestionText(review: ReviewView, item: ReviewItem): string {
  const checkedCriteria = review.criteria.filter((c) => c.checked);
  const required = checkedCriteria.some((c) => c.required)
    ? checkedCriteria.filter((c) => c.required)
    : checkedCriteria;
  const metOf = (id: number) =>
    item.checks.find((c) => c.criterionId === id)?.met;
  const yes = required.filter((c) => metOf(c.id) === "yes").length;
  const partial = required.filter((c) => metOf(c.id) === "partial").length;
  const no = required.filter((c) => metOf(c.id) === "no").length;
  const word = checkedCriteria.some((c) => c.required)
    ? "kriteria wajib"
    : "kriteria";
  const parts = [`${yes} dari ${required.length} ${word} terbukti`];
  if (partial) parts.push(`${partial} sebagian`);
  if (no) parts.push(`${no} tidak`);
  return parts.join(", ");
}

function Detail({
  review,
  item,
  onDecide,
  onBack,
}: {
  review: ReviewView;
  item: ReviewItem;
  onDecide: (
    item: ReviewItem,
    d: Decision,
    note: string | null,
  ) => Promise<boolean>;
  onBack?: () => void;
}) {
  const [note, setNote] = useState(item.note ?? "");
  const [failed, setFailed] = useState(false);
  const noteRef = useRef(note);
  noteRef.current = note;

  const checked = review.criteria.filter((c) => c.checked);
  const numberOf = new Map(review.criteria.map((c, i) => [c.id, i + 1]));
  const abstract = item.paper.abstract?.trim() ?? "";
  const marks = useMemo(
    () =>
      findMarks(
        abstract,
        item.checks.flatMap((c) =>
          c.quote ? [{ quote: c.quote, tag: c }] : [],
        ),
      ),
    [abstract, item.checks],
  );

  const choose = async (d: Exclude<Decision, "pending">) => {
    setFailed(false);
    // Pressing the current decision again takes it back.
    const next: Decision = item.decision === d ? "pending" : d;
    const ok = await onDecide(item, next, noteRef.current.trim() || null);
    if (!ok) setFailed(true);
  };
  const chooseRef = useRef(choose);
  chooseRef.current = choose;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A held key would decide paper after paper as the selection moves on.
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || isTyping(e)) return;
      const c = CHOICES.find((x) => x.key === e.key.toLowerCase());
      if (c) {
        e.preventDefault();
        void chooseRef.current(c.decision);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <section
      className="flex min-h-0 min-w-0 flex-1 flex-col"
      aria-label="Paper"
    >
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-190 flex-col gap-5 px-5 pt-5 pb-8 md:px-8">
          {onBack && (
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 self-start max-md:h-11"
              onClick={onBack}
            >
              <ArrowLeftIcon />
              Daftar paper
            </Button>
          )}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2 text-meta text-ink-10">
              <Badge>{KIND_LABEL[item.paper.kind]}</Badge>
              <span>
                {[item.paper.authors.join(", "), item.paper.year]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>
            <h2 className="text-section font-medium text-ink-12 text-pretty">
              {displayTitle(item.paper.title)}
            </h2>
            {item.paper.supervisors.length > 0 && (
              <p className="text-meta text-ink-10">
                Pembimbing: {item.paper.supervisors.join(", ")}
              </p>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              {item.paper.accessLink && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="max-md:h-11"
                  asChild
                >
                  <a
                    href={item.paper.accessLink}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ArrowSquareOutIcon />
                    Baca online
                  </a>
                </Button>
              )}
              <Button variant="ghost" size="sm" className="max-md:h-11" asChild>
                <Link href={`/jelajah/${item.paper.id}`}>Detail TA</Link>
              </Button>
            </div>
          </div>

          <Card className="gap-3 p-4">
            {item.suggestion ? (
              <p className="flex flex-wrap items-center gap-x-2 text-body text-ink-11">
                <span className="inline-flex items-center gap-1.5 font-medium text-ink-12">
                  <span
                    aria-hidden
                    className={cn(
                      "size-1.5 rounded-full",
                      DECISION_DOT[item.suggestion],
                    )}
                  />
                  Saran: {DECISION_LABEL[item.suggestion].toLowerCase()}
                </span>
                <span>· {suggestionText(review, item)}</span>
              </p>
            ) : (
              <p className="flex items-center gap-2 text-body text-ink-10">
                <Spinner className="size-3.5" />
                Abstrak sedang dicek dengan kriteria…
              </p>
            )}
            <ol className="flex flex-col gap-2.5">
              {checked.map((c) => {
                const check = item.checks.find((k) => k.criterionId === c.id);
                return (
                  <li key={c.id} className="flex gap-2.5">
                    <Num n={numberOf.get(c.id) ?? 0} />
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <p className="text-body text-ink-12">
                          {c.label}
                          {c.required && (
                            <span className="text-ink-10"> · wajib</span>
                          )}
                        </p>
                        {check && (
                          <Badge variant={MET_BADGE[check.met]}>
                            {MET_LABEL[check.met]}
                          </Badge>
                        )}
                      </div>
                      {check?.note && check.met !== "yes" && (
                        <p className="text-meta text-ink-10">{check.note}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>

          <div className="flex flex-col gap-2">
            <p className="text-body font-medium text-ink-12">Abstrak</p>
            {abstract ? (
              <p className="text-read leading-[26px] text-ink-11 whitespace-pre-line">
                {segments(abstract, marks).map((s, i) =>
                  s.tag ? (
                    <mark
                      // biome-ignore lint/suspicious/noArrayIndexKey: segments never reorder
                      key={i}
                      className={cn(
                        "rounded-[3px] px-0.5 text-ink-12 [box-decoration-break:clone]",
                        MET_TINT[s.tag.met],
                      )}
                    >
                      {s.text}
                      <Num n={numberOf.get(s.tag.criterionId) ?? 0} small />
                    </mark>
                  ) : (
                    // biome-ignore lint/suspicious/noArrayIndexKey: segments never reorder
                    <span key={i}>{s.text}</span>
                  ),
                )}
              </p>
            ) : (
              <p className="text-body text-ink-10">
                Abstrak tidak tersedia di katalog.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="border-t-[0.5px] border-line bg-panel px-5 py-3 md:px-8">
        <div className="mx-auto flex w-full max-w-190 flex-col gap-2">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan (opsional)"
              aria-label="Catatan untuk paper ini"
              maxLength={1000}
              className="max-md:h-11 max-md:text-[16px] sm:flex-1"
            />
            <div className="grid grid-cols-3 gap-2 sm:flex">
              {CHOICES.map(({ decision }) => (
                <Button
                  key={decision}
                  variant="secondary"
                  aria-pressed={item.decision === decision}
                  onClick={() => void choose(decision)}
                  className="aria-pressed:bg-control-selected aria-pressed:text-ink-12 max-sm:h-11"
                >
                  <span
                    aria-hidden
                    className={cn(
                      "size-1.5 rounded-full",
                      DECISION_DOT[decision],
                    )}
                  />
                  {DECISION_LABEL[decision]}
                </Button>
              ))}
            </div>
          </div>
          <p className="text-meta text-ink-10 max-md:hidden">
            {failed
              ? "Keputusan belum tersimpan. Coba lagi."
              : "Tekan M untuk masuk, R untuk ragu, K untuk keluar. Panah atas dan bawah memilih paper lain."}
          </p>
          {failed && (
            <p className="text-meta text-danger-ink md:hidden">
              Keputusan belum tersimpan. Coba lagi.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

function Num({ n, small }: { n: number; small?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-well text-ink-11 tabular-nums",
        small
          ? "ml-1 size-4 align-[1px] text-tag leading-none"
          : "mt-px size-5 text-tag",
      )}
    >
      {n}
    </span>
  );
}
