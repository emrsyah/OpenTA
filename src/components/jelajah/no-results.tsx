"use client";

import Link from "next/link";
import {
  ArrowRightIcon,
  FolderSimpleIcon,
  GraduationCapIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { BrowseState } from "@/lib/research/browse/params";
import type { BrowseItem, GapData } from "@/lib/research/browse/types";
import { cn } from "@/lib/utils";
import { projectHref } from "./abstract";
import { YearColumns } from "./charts";
import { FigureChips } from "./figures";
import { itemMeta } from "./result-row";

const fmt = (n: number) => n.toLocaleString("id-ID");

function Card({
  title,
  children,
  className,
}: {
  title: string;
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
      <h2 className="text-body font-medium text-ink-12">{title}</h2>
      {children}
    </section>
  );
}

function TermBars({ gap }: { gap: GapData }) {
  const max = Math.max(1, ...gap.terms.map((t) => t.count));
  return (
    <ul className="flex flex-col gap-2">
      {gap.terms.map((t) => (
        <li key={t.term} className="flex items-center gap-3 text-meta">
          <span className="w-28 shrink-0 truncate text-ink-12" title={t.term}>
            “{t.term}”
          </span>
          <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-viz-track">
            <span
              className="block h-full rounded-full bg-viz-1"
              style={{ width: `${(t.count / max) * 100}%` }}
            />
          </span>
          <span className="w-12 shrink-0 text-right font-medium text-ink-12 tabular-nums">
            {fmt(t.count)}
          </span>
        </li>
      ))}
      {gap.terms.length > 1 && (
        <li className="flex items-center gap-3 border-t-[0.5px] border-line pt-2 text-meta">
          <span className="w-28 shrink-0 text-ink-11">
            {gap.terms.length === 2 ? "Keduanya" : "Semuanya"}
          </span>
          <span className="min-w-0 flex-1" />
          <span className="w-12 shrink-0 text-right font-medium text-ink-12 tabular-nums">
            {fmt(gap.allCount)}
          </span>
        </li>
      )}
    </ul>
  );
}

function NearestRow({
  item,
  onOpen,
}: {
  item: BrowseItem;
  onOpen: (item: BrowseItem) => void;
}) {
  return (
    <li>
      <Link
        href={`/jelajah/${item.id}`}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          onOpen(item);
        }}
        className="focus-ring -mx-2 flex flex-col gap-1 rounded-md px-2 py-2 transition-colors duration-150 ease-snappy hover:bg-control-hover"
      >
        <span className="text-tag text-ink-10 tabular-nums">
          {item.kindLabel} · {itemMeta(item)}
        </span>
        <span className="line-clamp-2 text-row text-pretty text-ink-12">
          {item.title}
        </span>
        <FigureChips figures={item.figures} max={2} />
      </Link>
    </li>
  );
}

/**
 * DESIGN.md "Tanpa hasil". Two cases: the filters leave nothing, or no thesis combines
 * the keywords (a possible research gap). Every number is a SQL count; no notify button.
 */
export function NoResults({
  gap,
  state,
  onPatch,
  onOpen,
  showAllHref,
}: {
  gap: GapData;
  state: BrowseState;
  onPatch: (patch: Partial<BrowseState>) => void;
  onOpen: (item: BrowseItem) => void;
  showAllHref: string | null;
}) {
  const keywords = gap.reason === "keywords";
  const quote = (terms: GapData["terms"]) =>
    terms.map((t) => `“${t.term}”`).join(", ");
  const missing = gap.terms.filter((t) => t.count === 0);
  // A gap is only "never together" when there are two or more words and each exists.
  const together = keywords && gap.terms.length >= 2 && missing.length === 0;
  const title = !keywords
    ? "Tidak ada TA yang cocok dengan filter ini"
    : together
      ? `Belum ada TA yang membahas ${gap.terms.map((t) => `“${t.term}”`).join(" + ")} sekaligus`
      : `Belum ada TA yang menyebut ${quote(missing.length ? missing : gap.terms)}`;
  const description = !keywords
    ? "Pencariannya ada di katalog, tapi tidak dengan kombinasi filter ini."
    : together
      ? "Masing-masing kata ada di katalog, tapi tidak pernah muncul bersama. Bisa jadi ini celah riset, atau istilahnya berbeda."
      : "Periksa ejaannya atau coba istilah lain. Di bawah ini TA yang maknanya paling dekat.";

  return (
    <div className="grid gap-5 @4xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex min-w-0 flex-col gap-5">
        <header className="flex flex-col gap-1.5">
          <h2 className="text-section font-medium text-pretty text-ink-12">
            {title}
          </h2>
          <p className="text-meta text-pretty text-ink-10">{description}</p>
        </header>

        {keywords && gap.terms.length > 1 && (
          <Card title="Kata kunci dipecah">
            <TermBars gap={gap} />
          </Card>
        )}

        {gap.loosen.length > 0 && (
          <Card title="Coba longgarkan">
            <p className="-mt-1.5 text-tag text-ink-10">
              {keywords
                ? "Jumlahnya TA yang memuat semua kata pencarianmu setelah dilonggarkan."
                : "Jumlahnya hasil pencarianmu yang muncul setelah dilonggarkan."}
            </p>
            <ul className="-mx-2 flex flex-col">
              {gap.loosen.map((l) => (
                <li key={l.label}>
                  <button
                    type="button"
                    onClick={() => onPatch(l.patch)}
                    className="focus-ring flex min-h-11 w-full items-center gap-3 rounded-md px-2 text-left text-meta text-ink-12 transition-colors duration-150 ease-snappy hover:bg-control-hover md:min-h-9"
                  >
                    <span className="min-w-0 flex-1 truncate">{l.label}</span>
                    <span className="shrink-0 text-tag text-ink-10 tabular-nums">
                      {fmt(l.count)} TA
                    </span>
                    <ArrowRightIcon className="size-3.5 shrink-0 text-ink-9" />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {gap.nearest.length > 0 && (
          <Card title="TA terdekat">
            <p className="-mt-1.5 text-tag text-ink-10">
              Paling dekat maknanya dengan pencarianmu, walau kata kuncinya
              tidak lengkap.
            </p>
            <ul className="flex flex-col">
              {gap.nearest.map((item) => (
                <NearestRow key={item.id} item={item} onOpen={onOpen} />
              ))}
            </ul>
            {showAllHref && gap.similarCount > gap.nearest.length && (
              <Link
                href={showAllHref}
                className="focus-ring self-start rounded-sm text-meta text-brand-ink max-md:min-h-11"
              >
                Lihat {fmt(gap.similarCount)} hasil yang maknanya dekat
              </Link>
            )}
          </Card>
        )}
      </div>

      <aside className="flex min-w-0 flex-col gap-5">
        {together && (
          <Card title="Kelayakan celah">
            <dl className="grid grid-cols-3 gap-2">
              <Stat
                value={fmt(gap.anyCount)}
                label="TA dengan salah satu kata"
              />
              <Stat
                value={gap.anyRecent ? fmt(gap.anyRecent.count) : "–"}
                label={
                  gap.anyRecent
                    ? `sejak ${gap.anyRecent.since}`
                    : "tahun terakhir"
                }
              />
              <Stat
                value={fmt(gap.supervisorCount)}
                label="dosen di topik dekat"
              />
            </dl>
            {gap.anyYears.length > 1 && (
              <div className="flex flex-col gap-1.5">
                <p className="text-tag text-ink-10">
                  TA yang menyebut salah satu kata, per tahun
                </p>
                <YearColumns years={gap.anyYears} height={40} />
              </div>
            )}
          </Card>
        )}

        {gap.supervisors.length > 0 && (
          <Card title="Pembimbing cocok">
            <p className="-mt-1.5 text-tag text-ink-10">
              Membimbing TA yang paling dekat maknanya.
            </p>
            <ul className="-mx-2 flex flex-col">
              {gap.supervisors.map((s) => (
                <li key={s.name}>
                  <Link
                    href={`/dosen/${encodeURIComponent(s.name)}`}
                    className="focus-ring flex min-h-11 items-center gap-2.5 rounded-md px-2 transition-colors duration-150 ease-snappy hover:bg-control-hover md:min-h-9"
                  >
                    <GraduationCapIcon className="size-4 shrink-0 text-ink-10" />
                    <span className="min-w-0 flex-1 truncate text-body text-ink-12">
                      {s.name}
                    </span>
                    <span className="shrink-0 text-tag text-ink-10 tabular-nums">
                      {s.count} dari {fmt(s.total)} TA
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {together && state.q && (
          <Button asChild className="max-md:h-11">
            <Link href={projectHref(state.q)}>
              <FolderSimpleIcon />
              Mulai proyek dari celah ini
            </Link>
          </Button>
        )}
      </aside>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex min-w-0 flex-col-reverse justify-end gap-0.5 rounded-md bg-well px-2.5 py-2">
      <dt className="text-tag text-pretty text-ink-10">{label}</dt>
      <dd className="text-lg leading-6 font-medium text-ink-12 tabular-nums">
        {value}
      </dd>
    </div>
  );
}
