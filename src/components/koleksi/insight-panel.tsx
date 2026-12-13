"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  initials,
  MethodBars,
  TrendColumns,
} from "@/components/beranda/report/blocks";
import {
  CaretDownIcon,
  CheckIcon,
  CopyIcon,
  DownloadSimpleIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useSuggestions } from "@/hooks/use-koleksi";
import { apaCitation, apaList, bibtexList, csvTable } from "@/lib/cite";
import { downloadText } from "@/lib/download";
import { methodLabels, summarize } from "@/lib/koleksi/aggregate";
import type { KoleksiPaper } from "@/lib/koleksi/types";
import { cn } from "@/lib/utils";
import { SaveToCollection } from "./save-to-collection";
import { useCopy } from "./use-copy";

const fmt = (n: number) => n.toLocaleString("id-ID");

/**
 * Panel 316 (DESIGN.md "Koleksi"): Isi koleksi (three numbers, papers per year stacked by
 * kind, methods, supervisors), daftar pustaka preview, "Mirip, belum disimpan".
 * Every number is computed from the papers shown; nothing is estimated.
 */
export function InsightPanel({
  papers,
  collectionId,
  collectionName,
  collectionNames,
  loading,
  className,
}: {
  papers: KoleksiPaper[];
  collectionId: number | null;
  collectionName: string;
  collectionNames: Map<number, string>;
  loading?: boolean;
  className?: string;
}) {
  const s = useMemo(() => summarize(papers), [papers]);

  if (loading) return <PanelSkeleton className={className} />;

  return (
    <div className={cn("flex flex-col gap-6 p-4", className)}>
      <section aria-labelledby="isi-koleksi" className="flex flex-col gap-3">
        <h2
          id="isi-koleksi"
          className="text-row font-medium text-ink-12 text-balance"
        >
          Isi koleksi
        </h2>
        <Card className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-0 p-0">
          <Figure value={fmt(s.count)} label="Paper" />
          <Figure
            value={
              s.years
                ? s.years.from === s.years.to
                  ? String(s.years.to)
                  : `${s.years.from}–${String(s.years.to).slice(2)}`
                : "–"
            }
            label="Tahun"
            title={s.years ? `${s.years.from}–${s.years.to}` : undefined}
            divided
          />
          <Figure value={fmt(s.supervisorCount)} label="Pembimbing" divided />
        </Card>

        {s.count === 0 ? (
          <p className="text-meta text-ink-10">
            Angka muncul setelah ada paper di sini.
          </p>
        ) : (
          <>
            {s.trend && (
              <TrendColumns
                trend={s.trend}
                title="Per tahun"
                description={trendNote(s.trend)}
              />
            )}
            {s.methods.length > 0 && (
              <MethodBars
                methods={{ items: s.methods }}
                title="Metode"
                description="Dari abstrak; satu paper bisa lebih dari satu metode"
              />
            )}
            {s.supervisors.length > 0 && (
              <Card className="gap-3 p-4">
                <div>
                  <h3 className="text-row font-medium text-ink-12">
                    Pembimbing
                  </h3>
                  <p className="text-meta text-ink-10">
                    Paper di sini per dosen pembimbing
                  </p>
                </div>
                <ul className="flex flex-col gap-2.5">
                  {s.supervisors.map((d) => (
                    <li key={d.label} className="flex items-center gap-2.5">
                      <span className="grid size-7 shrink-0 place-content-center rounded-full bg-well text-tag font-medium text-ink-11">
                        {initials(d.label)}
                      </span>
                      <Link
                        href={`/dosen/${encodeURIComponent(d.label)}`}
                        className="focus-ring min-w-0 flex-1 truncate rounded-sm text-meta font-medium text-ink-12 hover:underline"
                        title={d.label}
                      >
                        {d.label}
                      </Link>
                      <span className="text-meta font-medium text-ink-12 tabular-nums">
                        {d.count}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </>
        )}
      </section>

      <Bibliography
        papers={papers}
        collectionName={collectionName}
        collectionNames={collectionNames}
      />

      <Similar collectionId={collectionId} enabled={s.count > 0} />
    </div>
  );
}

function trendNote(t: NonNullable<ReturnType<typeof summarize>["trend"]>) {
  const base =
    t.seriesB !== "" ? `${t.seriesA} dibanding jenis lain` : "Jumlah paper";
  const left = [
    t.older ? `${t.older} paper sebelum ${t.years[0].year}` : "",
    t.undated ? `${t.undated} tanpa tahun` : "",
  ].filter(Boolean);
  return left.length ? `${base}; tidak tampil: ${left.join(", ")}` : base;
}

function Figure({
  value,
  label,
  title,
  divided,
}: {
  value: string;
  label: string;
  title?: string;
  divided?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-0.5 px-2.5 py-3 whitespace-nowrap",
        divided && "border-l-[0.5px] border-line",
      )}
      title={title}
    >
      <span className="text-card-title font-medium text-ink-12 tabular-nums">
        {value}
      </span>
      <span className="text-tag text-ink-10">{label}</span>
    </div>
  );
}

// ── Daftar pustaka ───────────────────────────────────────────────────

function slug(s: string) {
  return (
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "koleksi"
  );
}

export function exportPapers(
  papers: KoleksiPaper[],
  format: "txt" | "bib" | "csv",
  name: string,
  collectionNames?: Map<number, string>,
) {
  const file = `daftar-pustaka-${slug(name)}`;
  if (format === "txt") return downloadText(`${file}.txt`, apaList(papers));
  if (format === "bib")
    return downloadText(
      `${file}.bib`,
      bibtexList(papers),
      "application/x-bibtex;charset=utf-8",
    );
  downloadText(
    `${file}.csv`,
    // BOM so spreadsheet apps read the file as UTF-8.
    `﻿${csvTable(
      [
        "Judul",
        "Penulis",
        "Tahun",
        "Jenis",
        "Program studi",
        "Pembimbing",
        "Metode",
        "Catatan",
        "Koleksi",
        "Tautan",
      ],
      papers.map((p) => [
        p.title,
        p.authors.join("; "),
        p.year,
        p.kind,
        p.program,
        p.supervisors.join("; "),
        methodLabels(p.methods).join("; "),
        p.note,
        p.collectionIds
          .map((id) => collectionNames?.get(id))
          .filter(Boolean)
          .join("; "),
        p.accessLink,
      ]),
    )}`,
    "text/csv;charset=utf-8",
  );
}

function Bibliography({
  papers,
  collectionName,
  collectionNames,
}: {
  papers: KoleksiPaper[];
  collectionName: string;
  collectionNames: Map<number, string>;
}) {
  const [copyState, copy] = useCopy();
  const preview = useMemo(
    () =>
      papers
        .map(apaCitation)
        .sort((a, b) => a.localeCompare(b, "id"))
        .slice(0, 3),
    [papers],
  );
  return (
    <section aria-labelledby="pustaka" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="pustaka" className="text-row font-medium text-ink-12">
          Daftar pustaka
        </h2>
        <span className="text-tag text-ink-10">APA 7</span>
      </div>
      {papers.length === 0 ? (
        <p className="text-meta text-ink-10">
          Sitasi tersusun otomatis dari paper yang kamu simpan.
        </p>
      ) : (
        <>
          <ol className="flex flex-col gap-2 rounded-lg bg-well p-3">
            {preview.map((c) => (
              <li
                key={c}
                className="pl-4 -indent-4 text-meta break-words text-ink-11"
              >
                {c}
              </li>
            ))}
            {papers.length > 3 && (
              <li className="text-tag text-ink-10">
                dan {fmt(papers.length - 3)} lainnya
              </li>
            )}
          </ol>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="xs"
              className="pointer-coarse:h-11"
              onClick={() => copy(apaList(papers))}
            >
              {copyState === "done" ? <CheckIcon /> : <CopyIcon />}
              {copyState === "done"
                ? "Tersalin"
                : copyState === "failed"
                  ? "Gagal menyalin"
                  : "Salin semua"}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="secondary"
                  size="xs"
                  className="pointer-coarse:h-11"
                >
                  <DownloadSimpleIcon />
                  Ekspor
                  <CaretDownIcon className="text-ink-9" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-56">
                <DropdownMenuItem
                  onSelect={() => exportPapers(papers, "txt", collectionName)}
                >
                  Teks APA
                  <span className="ml-auto text-tag text-ink-10">.txt</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => exportPapers(papers, "bib", collectionName)}
                >
                  BibTeX
                  <span className="ml-auto text-tag text-ink-10">.bib</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() =>
                    exportPapers(papers, "csv", collectionName, collectionNames)
                  }
                >
                  Tabel
                  <span className="ml-auto text-tag text-ink-10">.csv</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </>
      )}
    </section>
  );
}

// ── Mirip, belum disimpan ────────────────────────────────────────────

function Similar({
  collectionId,
  enabled,
}: {
  collectionId: number | null;
  enabled: boolean;
}) {
  const { data, error, isLoading, mutate } = useSuggestions(
    "similar",
    collectionId,
    enabled,
  );
  if (!enabled) return null;
  return (
    <section aria-labelledby="mirip" className="flex flex-col gap-3">
      <div>
        <h2 id="mirip" className="text-row font-medium text-ink-12">
          Mirip, belum disimpan
        </h2>
        <p className="text-meta text-ink-10">
          TA terdekat dengan isi koleksi ini
        </p>
      </div>
      {error ? (
        <EmptyState
          title="Saran gagal dimuat"
          description="Koleksimu tetap aman."
          action={
            <Button variant="secondary" size="xs" onClick={() => mutate()}>
              Coba lagi
            </Button>
          }
        />
      ) : isLoading && !data ? (
        <ul className="flex flex-col gap-3" aria-hidden>
          {[0, 1, 2].map((i) => (
            <li key={i} className="flex flex-col gap-1.5">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </li>
          ))}
        </ul>
      ) : data?.papers.length ? (
        <ul className="flex flex-col divide-y-[0.5px] divide-line">
          {data.papers.map((p) => (
            <li
              key={p.catalogId}
              className="flex flex-col gap-1 py-2.5 first:pt-0"
            >
              {p.accessLink ? (
                <a
                  href={p.accessLink}
                  target="_blank"
                  rel="noreferrer"
                  className="focus-ring line-clamp-3 rounded-sm text-meta font-medium text-ink-12 hover:underline"
                >
                  {p.title}
                </a>
              ) : (
                <span className="line-clamp-3 text-meta font-medium text-ink-12">
                  {p.title}
                </span>
              )}
              <span className="truncate text-tag text-ink-10">
                {[p.authors[0], p.year, p.kind].filter(Boolean).join(" · ")}
              </span>
              <SaveToCollection
                catalogIds={[p.catalogId]}
                size="2xs"
                align="start"
                className="-ml-2 self-start pointer-coarse:h-11"
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-meta text-ink-10">
          Belum ada saran: paper di sini belum punya data kemiripan.
        </p>
      )}
    </section>
  );
}

function PanelSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col gap-4 p-4", className)} aria-hidden>
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-16 w-full rounded-lg" />
      <Skeleton className="h-52 w-full rounded-lg" />
      <Skeleton className="h-36 w-full rounded-lg" />
    </div>
  );
}
