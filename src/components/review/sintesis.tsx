"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CitationChip,
  type CitedRef,
} from "@/components/beranda/report/citations";
import { CheckIcon, CopyIcon } from "@/components/icons";
import {
  QuotaNote,
  quotaRefusal,
  refreshQuota,
  useQuotaBlocked,
} from "@/components/quota/quota";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import type { SynthesisContent } from "@/db/schema/review";
import type { PaperCard } from "@/lib/research/types";
import { gapMap } from "@/lib/review/gap";
import { displayTitle, SYNTH_MAX_PAPERS } from "@/lib/review/shared";
import type { SynthesisView } from "@/lib/review/synthesis";
import { cn } from "@/lib/utils";
import { savedAgo } from "./labels";

interface Payload {
  synthesis: SynthesisView | null;
  papers: PaperCard[];
  included: number;
  minPapers: number;
  stale: boolean;
  staleReason: "papers" | "matrix" | null;
}

type Refs = Map<number, CitedRef>;

/**
 * Themes, gap map, differing findings and a BAB 2 outline over the included papers.
 * Made only when the student asks; a new version when they ask again.
 */
export function Sintesis({
  projectId,
  includedKey,
  onOpenSaring,
}: {
  projectId: number;
  includedKey: string;
  onOpenSaring: () => void;
}) {
  const [data, setData] = useState<Payload | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/review/${projectId}/synthesis`, {
      cache: "no-store",
    }).catch(() => null);
    if (!res?.ok) {
      setFailed(true);
      return;
    }
    setFailed(false);
    setData((await res.json()) as Payload);
  }, [projectId]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: refresh "out of date" when the included set changes
  useEffect(() => {
    void load();
  }, [load, includedKey]);

  const blocked = useQuotaBlocked("sintesis");

  async function make() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/review/${projectId}/synthesis`, {
      method: "POST",
    }).catch(() => null);
    setBusy(false);
    const refused = await quotaRefusal(res);
    if (refused) {
      setError(refused);
      return;
    }
    refreshQuota();
    if (!res?.ok) {
      const body = (await res?.json().catch(() => null)) as {
        error?: string;
      } | null;
      setError(body?.error ?? "Sintesis belum bisa dibuat. Coba lagi.");
      return;
    }
    setData((await res.json()) as Payload);
  }

  const refs: Refs = useMemo(
    () =>
      new Map(
        (data?.papers ?? []).map((p, i) => [
          p.id,
          {
            n: i + 1,
            title: displayTitle(p.title),
            authors: p.authors,
            year: p.year,
            kind: p.kind,
            abstract: p.abstract,
            accessLink: p.accessLink,
          },
        ]),
      ),
    [data?.papers],
  );

  if (failed && !data) {
    return (
      <Shell>
        <EmptyState
          title="Sintesis belum bisa dimuat"
          action={
            <Button variant="secondary" size="sm" onClick={() => void load()}>
              Coba lagi
            </Button>
          }
        />
      </Shell>
    );
  }
  if (!data) return <SynthesisSkeleton />;

  const enough = data.included >= data.minPapers;
  if (!data.synthesis) {
    if (busy) {
      return (
        <SynthesisSkeleton note={Math.min(data.included, SYNTH_MAX_PAPERS)} />
      );
    }
    return (
      <Shell>
        <EmptyState
          className="max-w-150"
          title={
            enough
              ? `Susun sintesis dari ${data.included} paper yang masuk`
              : `Masukkan minimal ${data.minPapers} paper dulu`
          }
          description={
            enough
              ? "Tema yang berulang, peta celah metode × data, temuan yang berbeda, dan kerangka BAB 2. Setiap bagian menyebut paper pendukungnya."
              : `Sekarang baru ${data.included} paper yang masuk. Sintesis dibuat dari paper yang kamu masukkan di Saring.`
          }
          action={
            enough ? (
              <Button size="sm" disabled={blocked} onClick={() => void make()}>
                Buat sintesis
              </Button>
            ) : (
              <Button variant="secondary" size="sm" onClick={onOpenSaring}>
                Buka Saring
              </Button>
            )
          }
        />
        {error ? (
          <p className="text-meta text-danger-ink">{error}</p>
        ) : (
          enough && <QuotaNote action="sintesis" className="text-center" />
        )}
      </Shell>
    );
  }

  const s = data.synthesis;
  return (
    <Shell>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="text-meta text-ink-10">
          {s.paperIds.length > SYNTH_MAX_PAPERS
            ? `Dari ${SYNTH_MAX_PAPERS} paper teratas dari ${s.paperIds.length} yang masuk`
            : `Dari ${s.paperIds.length} paper yang masuk`}{" "}
          · dibuat {savedAgo(s.createdAt, Date.now())}
        </p>
        {data.stale && (
          <span className="rounded-full bg-warning-tint px-2.5 py-0.5 text-meta text-warning-ink">
            {data.staleReason === "matrix"
              ? "Isi matriks sudah berubah"
              : "Daftar paper masuk sudah berubah"}
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {error ? (
            <span className="text-meta text-danger-ink">{error}</span>
          ) : (
            data.stale && enough && <QuotaNote action="sintesis" compact />
          )}
          {(data.stale || error) && enough && (
            <Button
              variant="secondary"
              size="sm"
              className="max-md:h-11"
              disabled={busy || blocked}
              onClick={() => void make()}
            >
              {busy ? "Menyusun ulang…" : "Perbarui sintesis"}
            </Button>
          )}
        </div>
      </div>

      <div
        className={cn(
          "flex flex-col gap-8 transition-opacity duration-200 ease-snappy",
          busy && "opacity-50",
        )}
        aria-busy={busy}
      >
        <Themes themes={s.content.themes} refs={refs} />
        <GapMap content={s.content} />
        {s.content.conflicts.length > 0 && (
          <Conflicts conflicts={s.content.conflicts} refs={refs} />
        )}
        <Outline outline={s.content.outline} refs={refs} />
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex w-full max-w-300 flex-col gap-6 px-5 pt-5 pb-12 md:px-6">
      {children}
    </div>
  );
}

function Section({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-card-title font-medium text-ink-12">{title}</h2>
          {description && (
            <p className="text-body text-ink-10">{description}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

const MARKER = /\[#(\d+)\]/g;

/** Prose with "[#catalogId]" markers, shown as citation chips. */
function Cited({ text, refs }: { text: string; refs: Refs }) {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(MARKER)) {
    const p = refs.get(Number(m[1]));
    out.push(text.slice(last, m.index).replace(/\s+$/, p ? " " : ""));
    if (p) out.push(<CitationChip key={`${m.index}`} paper={p} />);
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return <>{out}</>;
}

/** Up to `max` chips, then "+N". */
function PaperChips({
  ids,
  refs,
  max = 4,
}: {
  ids: number[];
  refs: Refs;
  max?: number;
}) {
  const known = ids.map((id) => refs.get(id)).filter((p) => !!p);
  return (
    <div className="-mx-0.5 flex flex-wrap items-center gap-y-1">
      {known.slice(0, max).map((p) => (
        <CitationChip key={p.n} paper={p} />
      ))}
      {known.length > max && (
        <span className="ml-1 text-meta text-ink-10">
          +{known.length - max}
        </span>
      )}
    </div>
  );
}

function Themes({
  themes,
  refs,
}: {
  themes: SynthesisContent["themes"];
  refs: Refs;
}) {
  return (
    <Section
      title="Tema"
      description="Yang muncul di beberapa paper sekaligus."
    >
      <div className="grid gap-3 md:grid-cols-2">
        {themes.map((t) => (
          <article
            key={t.title}
            className="flex flex-col gap-2 rounded-lg bg-raised p-5 shadow-card"
          >
            <p className="text-section font-medium text-ink-12 tabular-nums">
              {t.papers.length}
              <span className="ml-1.5 text-meta font-normal text-ink-10">
                paper
              </span>
            </p>
            <h3 className="text-row font-medium text-ink-12 text-pretty">
              {t.title}
            </h3>
            <p className="text-read text-ink-11 text-pretty">
              <Cited text={t.summary} refs={refs} />
            </p>
            <div className="mt-auto pt-1">
              <PaperChips ids={t.papers} refs={refs} />
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}

const RAMP = [
  "bg-viz-seq-1 text-viz-seq-ink-1",
  "bg-viz-seq-2 text-viz-seq-ink-2",
  "bg-viz-seq-3 text-viz-seq-ink-3",
  "bg-viz-seq-4 text-viz-seq-ink-4",
];

function GapMap({ content }: { content: SynthesisContent }) {
  const [view, setView] = useState("peta");
  const { cells, gap } = useMemo(() => gapMap(content), [content]);
  const max = Math.max(1, ...cells.map((c) => c.count));
  const count = (m: string, d: string) =>
    cells.find((c) => c.method === m && c.data === d)?.count ?? 0;
  const tone = (n: number) =>
    n === 0
      ? "bg-well text-ink-9"
      : RAMP[
          Math.min(RAMP.length - 1, Math.floor(((n - 1) / max) * RAMP.length))
        ];

  return (
    <Section
      title="Peta celah"
      description="Jumlah paper per pasangan metode dan sumber data."
      action={
        <Segmented value={view} onValueChange={setView} aria-label="Tampilan">
          <SegmentedItem value="peta">Peta</SegmentedItem>
          <SegmentedItem value="tabel">Tabel</SegmentedItem>
        </Segmented>
      }
    >
      <div className="overflow-x-auto rounded-lg bg-raised p-5 shadow-card">
        {view === "peta" ? (
          <div
            className="grid w-max gap-[3px]"
            style={{
              gridTemplateColumns: `minmax(140px, 220px) repeat(${content.data.length}, 96px)`,
            }}
          >
            <span />
            {content.data.map((d) => (
              <span
                key={d.label}
                className="line-clamp-2 self-end px-1 pb-1 text-tag text-ink-10"
                title={d.label}
              >
                {d.label}
              </span>
            ))}
            {content.methods.map((m) => (
              <div key={m.label} className="contents">
                <span
                  className="line-clamp-2 self-center pr-3 text-meta text-ink-11"
                  title={m.label}
                >
                  {m.label}
                </span>
                {content.data.map((d) => {
                  const n = count(m.label, d.label);
                  return (
                    <span
                      key={d.label}
                      className={cn(
                        "flex h-13 items-center justify-center rounded-[4px] text-body font-medium tabular-nums",
                        tone(n),
                        gap?.method === m.label &&
                          gap.data === d.label &&
                          "ring-[1.5px] ring-brand ring-inset",
                      )}
                      role="img"
                      aria-label={`${m.label} × ${d.label}: ${n} paper`}
                    >
                      {n}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        ) : (
          <table className="w-full min-w-120 text-left text-body">
            <thead>
              <tr className="text-meta text-ink-10">
                <th className="pb-2 font-normal">Metode</th>
                <th className="pb-2 font-normal">Sumber data</th>
                <th className="pb-2 text-right font-normal">Paper</th>
              </tr>
            </thead>
            <tbody>
              {[...cells]
                .sort((a, b) => b.count - a.count)
                .map((c) => (
                  <tr
                    key={`${c.method}|${c.data}`}
                    className="border-t-[0.5px] border-line"
                  >
                    <td className="py-2 pr-3 text-ink-12">{c.method}</td>
                    <td className="py-2 pr-3 text-ink-11">{c.data}</td>
                    <td
                      className={cn(
                        "py-2 text-right tabular-nums",
                        c.count ? "text-ink-12" : "text-ink-9",
                      )}
                    >
                      {c.count}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
        <p className="mt-4 text-body text-ink-11 text-pretty">
          {gap
            ? `Celah terbesar: belum ada paper yang memakai ${gap.method} pada ${gap.data}, padahal keduanya sering dipakai di paper lain.`
            : "Belum ada celah yang jelas di antara metode dan sumber data yang sering dipakai."}
        </p>
      </div>
    </Section>
  );
}

function Conflicts({
  conflicts,
  refs,
}: {
  conflicts: SynthesisContent["conflicts"];
  refs: Refs;
}) {
  return (
    <Section
      title="Temuan yang berbeda"
      description="Pertanyaan yang dijawab berbeda oleh paper yang masuk."
    >
      <div className="flex flex-col gap-3">
        {conflicts.map((c) => (
          <article
            key={c.question}
            className="flex flex-col gap-4 rounded-lg bg-raised p-5 shadow-card"
          >
            <h3 className="text-row font-medium text-ink-12 text-pretty">
              <Cited text={c.question} refs={refs} />
            </h3>
            <div className="grid gap-4 md:grid-cols-2">
              {c.sides.map((side) => (
                <div
                  key={side.claim}
                  className="flex flex-col gap-2 border-l-2 border-edge pl-3"
                >
                  <p className="text-read text-ink-11 text-pretty">
                    <Cited text={side.claim} refs={refs} />
                  </p>
                  <PaperChips ids={side.papers} refs={refs} max={3} />
                </div>
              ))}
            </div>
            {c.cause && (
              <p className="text-body text-ink-10 text-pretty">
                <span className="text-ink-11">Kemungkinan sebab: </span>
                <Cited text={c.cause} refs={refs} />
              </p>
            )}
          </article>
        ))}
      </div>
    </Section>
  );
}

function Outline({
  outline,
  refs,
}: {
  outline: SynthesisContent["outline"];
  refs: Refs;
}) {
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const text = outline
    .map(
      (o, i) =>
        `2.${i + 1} ${o.title}${o.note ? `\n${stripMarkers(o.note)}` : ""}`,
    )
    .join("\n\n");

  function copy() {
    setCopied("done");
    navigator.clipboard.writeText(`BAB 2 Tinjauan pustaka\n\n${text}`).then(
      () => setTimeout(() => setCopied("idle"), 1600),
      () => setCopied("failed"),
    );
  }

  return (
    <Section
      title="Kerangka BAB 2"
      description="Subbab tinjauan pustaka yang bisa disusun dari paper ini."
      action={
        <Button
          variant="secondary"
          size="sm"
          className="max-md:h-11"
          onClick={copy}
        >
          {copied === "done" ? <CheckIcon /> : <CopyIcon />}
          {copied === "failed" ? "Gagal menyalin" : "Salin kerangka"}
        </Button>
      }
    >
      <ol className="flex flex-col rounded-lg bg-raised shadow-card">
        {outline.map((o, i) => (
          <li
            key={o.title}
            className="flex flex-col gap-2 border-b-[0.5px] border-line px-5 py-4 last:border-b-0 md:flex-row md:items-start md:gap-4"
          >
            <span className="w-8 shrink-0 text-body text-ink-10 tabular-nums">
              2.{i + 1}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="text-row font-medium text-ink-12">{o.title}</p>
              {o.note && (
                <p className="text-body text-ink-10 text-pretty">
                  <Cited text={o.note} refs={refs} />
                </p>
              )}
            </div>
            <div className="md:max-w-90 md:shrink-0">
              <PaperChips ids={o.papers} refs={refs} max={3} />
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}

const stripMarkers = (s: string) =>
  s
    .replace(MARKER, "")
    .replace(/\s+([.,;:])/g, "$1")
    .trim();

function SynthesisSkeleton({ note }: { note?: number }) {
  return (
    <Shell>
      {note !== undefined && (
        <p className="text-meta text-ink-10" aria-live="polite">
          Menyusun sintesis dari {note} paper… biasanya 10 sampai 30 detik.
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {["a", "b", "c", "d"].map((k) => (
          <div
            key={k}
            className="flex flex-col gap-3 rounded-lg bg-raised p-5 shadow-card"
          >
            <Skeleton className="h-5 w-10" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
          </div>
        ))}
      </div>
    </Shell>
  );
}
