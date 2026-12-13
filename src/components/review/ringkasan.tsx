"use client";

import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Spinner } from "@/components/ui/spinner";
import type { Decision } from "@/db/schema/review";
import type { ReviewView } from "@/lib/review/projects";
import { KIND_TEXT, type Tab } from "@/lib/review/shared";
import { cn } from "@/lib/utils";
import { countsOf, type ScreenState } from "./use-review";

export function Ringkasan({
  review,
  screen,
  screenNote,
  onRetry,
  onOpen,
  onTab,
}: {
  review: ReviewView;
  screen: ScreenState;
  screenNote: string | null;
  onRetry: () => void;
  onOpen: (filter?: Decision) => void;
  onTab: (tab: Tab) => void;
}) {
  const c = countsOf(review);
  const checked = c.total - c.unchecked;

  return (
    <div className="px-5 pt-6 pb-12 md:px-6">
      <div className="grid w-full max-w-300 gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          <NextStep
            review={review}
            screen={screen}
            screenNote={screenNote}
            onRetry={onRetry}
            onOpen={onOpen}
            onTab={onTab}
          />

          <Card>
            <div>
              <p className="text-card-title font-medium text-ink-12">
                Alur seleksi
              </p>
              <p className="text-meta text-ink-10">
                Masuk, ragu, belum, dan keluar selalu berjumlah sama dengan yang
                ditemukan.
              </p>
            </div>
            <FlowRow counts={c} onOpen={onOpen} />
            <p className="text-meta text-ink-10 tabular-nums">
              {c.unchecked > 0
                ? `${checked - c.unread} dari ${c.total} abstrak sudah dicek dengan kriteria`
                : c.unread > 0
                  ? `${c.total - c.unread} dari ${c.total} abstrak sudah dicek dengan kriteria`
                  : `Semua ${c.total} abstrak sudah dicek dengan kriteria`}
              {c.unread > 0 &&
                ` · ${c.unread} belum bisa dibaca otomatis, putuskan sendiri`}
            </p>
          </Card>

          <YearsCard review={review} />
        </div>

        <aside className="flex flex-col gap-6">
          <Card className="gap-3">
            <p className="text-card-title font-medium text-ink-12">Kriteria</p>
            <ol className="flex flex-col gap-2.5">
              {review.criteria.map((k, i) => (
                <li key={k.id} className="flex gap-2.5">
                  <span className="mt-px inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-well text-tag text-ink-11 tabular-nums">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-body text-ink-12">{k.label}</p>
                    <p className="text-meta text-ink-10">
                      {KIND_TEXT[k.kind]} ·{" "}
                      {k.checked
                        ? k.required
                          ? "wajib, dicek di abstrak"
                          : "dicek di abstrak"
                        : "filter katalog"}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
          <Card className="grid grid-cols-3 gap-2">
            {(
              [
                ["Masuk", c.include],
                ["Ragu", c.maybe],
                ["Keluar", c.exclude],
              ] as const
            ).map(([label, n]) => (
              <div key={label}>
                <p className="text-section font-medium text-ink-12 tabular-nums">
                  {n}
                </p>
                <p className="text-meta text-ink-10">{label}</p>
              </div>
            ))}
          </Card>
        </aside>
      </div>
    </div>
  );
}

function NextStep({
  review,
  screen,
  screenNote,
  onRetry,
  onOpen,
  onTab,
}: {
  review: ReviewView;
  screen: ScreenState;
  screenNote: string | null;
  onRetry: () => void;
  onOpen: (filter?: Decision) => void;
  onTab: (tab: Tab) => void;
}) {
  const c = countsOf(review);
  if (c.total === 0) {
    return (
      <EmptyState
        title="Belum ada paper yang cocok"
        description="Pencarian dari pertanyaan dan kriteriamu tidak menemukan paper di katalog. Buat proyek baru dengan pertanyaan yang lebih umum."
      />
    );
  }
  if (screen === "limited") {
    return (
      <EmptyState
        className="bg-warning-tint [&_p:first-of-type]:text-warning-ink"
        title="Penyaringan otomatis dijeda"
        description={`${screenNote ?? "Kuota penyaringan hari ini sudah habis."} ${c.unchecked} abstrak belum dicek; kamu tetap bisa memutuskan sendiri.`}
      />
    );
  }
  if (screen === "failed") {
    return (
      <EmptyState
        className="bg-danger-tint"
        title="Penyaringan otomatis berhenti"
        description={`${c.unchecked} abstrak belum dicek. Keputusanmu yang sudah ada tetap tersimpan.`}
        action={
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Coba lagi
          </Button>
        }
      />
    );
  }
  const suggested = review.items.filter(
    (i) => i.decision === "pending" && i.checks.some((k) => k.quote),
  ).length;
  const title =
    c.pending === 0
      ? "Semua paper sudah kamu putuskan"
      : `${c.pending} paper menunggu keputusanmu`;
  const done = c.pending === 0;
  const toMatrix = done && c.include > 0;
  const text = done
    ? toMatrix
      ? `${c.include} paper masuk ke tinjauan. Periksa isinya di Matriks, lalu susun Sintesis.`
      : "Belum ada paper yang masuk. Buka Saring untuk meninjau ulang yang ragu atau keluar."
    : suggested > 0
      ? `${suggested} sudah punya saran dari pengecekan kriteria, lengkap dengan kutipan abstraknya.`
      : "Saran muncul setelah abstraknya dicek dengan kriteria.";

  return (
    <Card className="flex-row items-center justify-between gap-4 max-sm:flex-col max-sm:items-start">
      <div className="min-w-0">
        <p className="text-card-title font-medium text-ink-12">{title}</p>
        <p className="text-body text-ink-11">{text}</p>
        {screen === "running" && (
          <p className="mt-1.5 flex items-center gap-1.5 text-meta text-ink-10 tabular-nums">
            <Spinner className="size-3" />
            Mengecek abstrak · {c.total - c.unchecked} dari {c.total}
          </p>
        )}
      </div>
      <Button
        className="shrink-0 max-sm:w-full"
        onClick={() =>
          toMatrix ? onTab("matriks") : onOpen(done ? "maybe" : "pending")
        }
      >
        {toMatrix ? "Buka matriks" : done ? "Tinjau ulang" : "Lanjut menyaring"}
      </Button>
    </Card>
  );
}

const FLOW: Array<{ key: Decision; label: string }> = [
  { key: "include", label: "Masuk" },
  { key: "maybe", label: "Ragu" },
  { key: "pending", label: "Belum diputuskan" },
  { key: "exclude", label: "Keluar" },
];

function FlowRow({
  counts,
  onOpen,
}: {
  counts: ReturnType<typeof countsOf>;
  onOpen: (filter?: Decision) => void;
}) {
  return (
    <div className="flex items-stretch gap-3 max-sm:flex-col">
      <div className="flex flex-col justify-center rounded-md bg-well px-4 py-3 sm:w-32">
        <p className="text-section font-medium text-ink-12 tabular-nums">
          {counts.total}
        </p>
        <p className="text-meta text-ink-10">Ditemukan</p>
      </div>
      <div aria-hidden className="w-px self-stretch bg-edge max-sm:hidden" />
      <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4">
        {FLOW.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => onOpen(f.key)}
            className="focus-ring flex flex-col items-start rounded-md bg-raised px-3 py-2.5 text-left shadow-raised transition-[background-color,scale] duration-150 ease-snappy hover:bg-control-hover motion-safe:active:scale-[0.98]"
          >
            <span className="text-section font-medium text-ink-12 tabular-nums">
              {counts[f.key]}
            </span>
            <span className="text-meta text-ink-10">{f.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function YearsCard({ review }: { review: ReviewView }) {
  // The included papers once there are some, otherwise everything found.
  const included = review.items.filter((i) => i.decision === "include");
  const basis = included.length >= 3 ? included : review.items;
  const years = useMemo(() => {
    const by = new Map<number, number>();
    for (const i of basis) {
      if (i.paper.year) by.set(i.paper.year, (by.get(i.paper.year) ?? 0) + 1);
    }
    const keys = [...by.keys()].sort((a, b) => a - b);
    if (!keys.length) return [];
    const out: Array<{ year: number; n: number }> = [];
    for (let y = keys[0]; y <= keys[keys.length - 1]; y++) {
      out.push({ year: y, n: by.get(y) ?? 0 });
    }
    return out.slice(-12);
  }, [basis]);
  const max = Math.max(1, ...years.map((y) => y.n));
  if (!years.length) return null;

  return (
    <Card>
      <div>
        <p className="text-card-title font-medium text-ink-12">
          Paper per tahun
        </p>
        <p className="text-meta text-ink-10">
          {basis === included
            ? `${included.length} paper yang masuk`
            : `${basis.length} paper yang ditemukan`}
        </p>
      </div>
      <div
        className="flex h-36 items-end gap-2"
        role="img"
        aria-label="Jumlah paper per tahun"
      >
        {years.map((y) => (
          <div
            key={y.year}
            className="flex min-w-0 flex-1 flex-col items-center gap-1"
          >
            <span className="text-tag text-ink-11 tabular-nums">
              {y.n || ""}
            </span>
            <div
              className={cn(
                "w-full max-w-8 rounded-t-[3px]",
                y.n ? "bg-viz-1" : "bg-viz-track",
              )}
              style={{ height: `${Math.max(2, (y.n / max) * 96)}px` }}
            />
            <span className="text-tag text-ink-10 tabular-nums">{y.year}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}
