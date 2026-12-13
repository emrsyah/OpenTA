import Link from "next/link";
import type * as React from "react";
import {
  ArrowSquareOutIcon,
  FolderSimpleIcon,
  GraduationCapIcon,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { PaperDetail as Paper } from "@/lib/research/browse/types";
import { figureRanges, splitRanges } from "@/lib/research/highlight";
import { cn } from "@/lib/utils";
import { cleanAbstract, projectHref } from "./abstract";
import { CiteCard } from "./cite-card";
import { FigureCells, FigureChips } from "./figures";
import { PositionBody } from "./position";
import { SaveMenu } from "./save-menu";

const fmt = (n: number) => n.toLocaleString("id-ID");

function Card({
  title,
  aside,
  children,
  className,
}: {
  title: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex flex-col gap-3 rounded-lg bg-raised p-4 shadow-card md:p-5",
        className,
      )}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-body font-medium text-ink-12">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Rows({
  rows,
}: {
  rows: Array<{ label: string; value: React.ReactNode }>;
}) {
  return (
    <dl className="flex flex-col">
      {rows.map((r, i) => (
        <div
          key={r.label}
          className={cn(
            "grid grid-cols-[128px_minmax(0,1fr)] gap-3 py-2 text-meta",
            i > 0 && "border-t-[0.5px] border-line",
          )}
        >
          <dt className="text-ink-10">{r.label}</dt>
          <dd className="text-pretty break-words text-ink-12">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function HighlightedAbstract({ paper }: { paper: Paper }) {
  const text = cleanAbstract(paper.abstract ?? "");
  const parts = splitRanges(text, figureRanges(text, paper.figures));
  return (
    <p className="text-read text-pretty whitespace-pre-line text-ink-12">
      {parts.map((p, i) =>
        p.mark ? (
          <mark
            // biome-ignore lint/suspicious/noArrayIndexKey: static split of one string
            key={i}
            className="rounded-sm bg-warning-tint px-0.5 text-ink-12"
          >
            {p.text}
          </mark>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: static split of one string
          <span key={i}>{p.text}</span>
        ),
      )}
    </p>
  );
}

function KeyFiguresCard({ paper }: { paper: Paper }) {
  const a = paper.attributes;
  if (!paper.abstract) return null;
  return (
    <Card
      title="Angka kunci"
      aside={<span className="text-tag text-ink-10">dari abstrak</span>}
    >
      {!a ? (
        <p className="text-meta text-ink-10">
          Abstrak TA ini belum dibaca sistem, jadi angka kuncinya belum ada.
        </p>
      ) : (
        <>
          {paper.figures.length > 0 && (
            <FigureCells figures={paper.figures} inset />
          )}
          <p className="text-meta text-pretty text-ink-11">
            {a.findings ? (
              <>
                <span className="text-ink-10">Temuan: </span>
                {a.findings}
              </>
            ) : (
              <span className="text-ink-10">Abstrak tidak menyebut hasil.</span>
            )}
          </p>
        </>
      )}
    </Card>
  );
}

function MethodsCard({ paper }: { paper: Paper }) {
  const a = paper.attributes;
  if (!a) return null;
  const rows = [
    { label: "Jenis penelitian", value: a.researchType },
    { label: "Masalah", value: a.problem },
    { label: "Metode", value: a.methods.join(", ") },
    { label: "Sumber data", value: a.dataSource ?? "" },
    { label: "Kata kunci", value: a.keywords.join(", ") },
  ].filter((r) => r.value.trim());
  if (!rows.length) return null;
  return (
    <Card
      title={
        <>
          Metode dan data{" "}
          <span className="font-normal text-ink-10">dari abstrak</span>
        </>
      }
    >
      <Rows rows={rows} />
    </Card>
  );
}

export function PaperDetail({ paper }: { paper: Paper }) {
  const meta = [paper.year, paper.program].filter(Boolean).join(" · ");

  return (
    <div className="mx-auto grid w-full max-w-290 gap-6 px-5 pt-2 pb-12 md:px-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-5">
        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 text-meta text-ink-10">
            <Badge variant="tag">{paper.kindLabel}</Badge>
            {meta && <span className="tabular-nums">{meta}</span>}
          </div>
          <h1 className="text-page font-medium text-balance text-ink-12 md:text-[26px] md:leading-8">
            {paper.title}
          </h1>
          {paper.authors.length > 0 && (
            <p className="text-meta text-ink-11">{paper.authors.join(", ")}</p>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {paper.accessLink && (
              <Button asChild className="max-md:h-11">
                <a
                  href={paper.accessLink}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Baca online
                  <ArrowSquareOutIcon />
                </a>
              </Button>
            )}
            <SaveMenu catalogId={paper.id} className="max-md:h-11" />
            <Button asChild variant="ghost" className="max-md:h-11">
              <Link href={projectHref(paper.title)}>
                <FolderSimpleIcon />
                Mulai proyek
              </Link>
            </Button>
          </div>
        </header>

        <KeyFiguresCard paper={paper} />

        <Card title="Abstrak">
          {paper.abstract ? (
            <HighlightedAbstract paper={paper} />
          ) : (
            <p className="text-meta text-ink-10">
              Katalog tidak memuat abstrak untuk TA ini. Buka di Open Library
              untuk membaca isinya.
            </p>
          )}
        </Card>

        <div className="grid gap-5 xl:grid-cols-2">
          <MethodsCard paper={paper} />
          {paper.catalog.length > 0 && (
            <Card
              title="Data katalog"
              className={cn(!paper.attributes && "xl:col-span-2")}
            >
              <Rows rows={paper.catalog} />
            </Card>
          )}
        </div>
      </div>

      <aside className="flex min-w-0 flex-col gap-5">
        <CiteCard
          paper={{
            id: paper.id,
            title: paper.title,
            authors: paper.authors,
            year: paper.year,
            kind: paper.kindLabel,
            accessLink: paper.accessLink,
          }}
        />

        {paper.position && (
          <Card title="Posisi di topik">
            <PositionBody position={paper.position} />
          </Card>
        )}

        {paper.supervisors.length > 0 && (
          <Card title="Pembimbing">
            <ul className="flex flex-col gap-1">
              {paper.supervisors.map((s) => {
                const body = (
                  <>
                    <GraduationCapIcon className="size-4 shrink-0 text-ink-10" />
                    <span className="min-w-0 flex-1 truncate text-body text-ink-12">
                      {s.name}
                    </span>
                    {s.total != null && (
                      <span className="shrink-0 text-tag text-ink-10 tabular-nums">
                        {fmt(s.total)} TA
                      </span>
                    )}
                  </>
                );
                return (
                  <li key={s.name}>
                    {s.linked ? (
                      <Link
                        href={`/dosen/${encodeURIComponent(s.name)}`}
                        className="focus-ring -mx-2 flex min-h-11 items-center gap-2.5 rounded-md px-2 transition-colors duration-150 ease-snappy hover:bg-control-hover md:min-h-9"
                      >
                        {body}
                      </Link>
                    ) : (
                      <div className="flex min-h-9 items-center gap-2.5">
                        {body}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        {paper.similar.length > 0 && (
          <Card title="TA mirip">
            <ul className="-mx-2 flex flex-col">
              {paper.similar.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/jelajah/${s.id}`}
                    className="focus-ring flex flex-col gap-1 rounded-md px-2 py-2 transition-colors duration-150 ease-snappy hover:bg-control-hover"
                  >
                    <span className="line-clamp-2 text-body text-pretty text-ink-12">
                      {s.title}
                    </span>
                    <span className="text-tag text-ink-10 tabular-nums">
                      {[s.kindLabel, s.year, s.authors[0]]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    {s.figure && <FigureChips figures={[s.figure]} max={1} />}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </aside>
    </div>
  );
}
