"use client";

/**
 * Cari dosen results. The query lives in the URL and is resolved on the server; the
 * selection (`?dosen=`, `?banding=`) is client state mirrored into the URL with
 * replaceState, so choosing a lecturer never re-runs the search.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { InfoIcon, UsersIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  activeLecturerFilters,
  type LecturerFilters,
  NO_FILTERS,
} from "@/lib/research/lecturers/filters";
import { lecturerHref } from "@/lib/research/lecturers/names";
import type { FindResult } from "@/lib/research/lecturers/types";
import { cn } from "@/lib/utils";
import { fmt, TAP } from "./bits";
import {
  FoldedLecturers,
  type HrefContext,
  InsightStrip,
  LecturerCard,
  MAX_COMPARE,
} from "./cards";
import { CompareTable, LecturerSection, SideHeading, TopicList } from "./side";
import { dosenUrl } from "./url";

/** Lecturers shown as full cards; the rest fold into one row. */
const SHOWN = 6;

const DESKTOP = "(min-width: 1024px)";
function useDesktop() {
  return useSyncExternalStore(
    (on) => {
      const mq = window.matchMedia(DESKTOP);
      mq.addEventListener("change", on);
      return () => mq.removeEventListener("change", on);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => true,
  );
}

function parseIds(value: string | null | undefined): number[] {
  return (value ?? "")
    .split(",")
    .map((s) => Number.parseInt(s, 10))
    .filter((n) => Number.isFinite(n) && n > 0);
}

export function DosenFinder({
  result,
  q,
  initialDosen,
  initialBanding,
}: {
  result: FindResult;
  /** The query as typed (the cached result holds a lowercased copy). */
  q: string;
  initialDosen?: string;
  initialBanding?: string;
}) {
  const desktop = useDesktop();
  const ids = useMemo(
    () => new Set(result.lecturers.map((l) => l.id)),
    [result.lecturers],
  );
  const [selected, setSelected] = useState<number | null>(() => {
    const id = parseIds(initialDosen)[0];
    return id && ids.has(id) ? id : null;
  });
  const [compare, setCompare] = useState<number[]>(() =>
    parseIds(initialBanding)
      .filter((id) => ids.has(id))
      .slice(0, MAX_COMPARE),
  );
  const [sheet, setSheet] = useState<"dosen" | "banding" | null>(null);

  // Mirror the selection into the URL without a navigation.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (selected) url.searchParams.set("dosen", String(selected));
    else url.searchParams.delete("dosen");
    if (compare.length) url.searchParams.set("banding", compare.join(","));
    else url.searchParams.delete("banding");
    if (url.href !== window.location.href) {
      window.history.replaceState(window.history.state, "", url);
    }
  }, [selected, compare]);

  const prodi = result.program?.value ?? null;
  const hrefContext: HrefContext = {
    ...(result.mode === "topic" && result.topic
      ? { topik: result.topic.id }
      : result.mode === "browse"
        ? {}
        : { q }),
    ...(prodi ? { prodi } : {}),
  };

  if (!result.lecturers.length) {
    return <NoLecturers result={result} q={q} />;
  }

  const byId = new Map(result.lecturers.map((l) => [l.id, l]));
  const focus = byId.get(selected ?? -1) ?? result.lecturers[0];
  const compared = compare.flatMap((id) => byId.get(id) ?? []);
  const browsing = result.mode === "browse";

  const select = (id: number) => {
    setSelected(id);
    if (!desktop) setSheet("dosen");
  };
  const toggleCompare = (id: number) =>
    setCompare((cur) =>
      cur.includes(id)
        ? cur.filter((x) => x !== id)
        : cur.length >= MAX_COMPARE
          ? cur
          : [...cur, id],
    );

  const topicsTitle = browsing ? "Topik populer" : "Topik dekat";
  const topics = (
    <TopicList
      topics={result.nearbyTopics}
      hrefFor={(t) => dosenUrl({ topik: t.id, prodi })}
    />
  );
  const compareBody =
    compared.length > 0 ? (
      <>
        <CompareTable
          lecturers={compared}
          result={result}
          onRemove={toggleCompare}
        />
        {compared.length < 2 && (
          <p className="text-tag text-ink-10">
            Pilih satu atau dua dosen lagi untuk dibandingkan.
          </p>
        )}
      </>
    ) : (
      <p className="text-meta text-ink-10">
        Tekan Bandingkan di kartu dosen untuk melihat 2–3 dosen berdampingan.
      </p>
    );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex min-w-0 flex-col gap-4">
        {result.nameMatches.length > 0 && <NameMatches result={result} />}

        {!result.nearestOnly && <InsightStrip result={result} />}

        <div className="mt-2 flex flex-col gap-0.5">
          <h2 className="text-section font-medium text-ink-12">
            {browsing
              ? "Paling aktif membimbing"
              : result.nearestOnly
                ? "Dosen dengan arah bimbingan terdekat"
                : "Dosen yang cocok"}
          </h2>
          <p className="text-meta text-ink-10">
            {browsing
              ? `${
                  result.filters.sort === "cocok"
                    ? `Urut dari jumlah TA yang dibimbing di ${result.latestYear - 1}–${result.latestYear}`
                    : sortSentence(result.filters.sort)
                }${result.program ? ` di ${result.program.label}` : ""}.`
              : result.nearestOnly
                ? "Belum ada TA di katalog yang dekat dengan topik ini, jadi urutan ini hanya dari kemiripan arah bimbingan."
                : `${fmt(result.strip.lecturers)} dosen pernah membimbing TA di topik ini. ${
                    result.filters.sort === "cocok"
                      ? "Urut dari jumlah TA itu dan kedekatan arah bimbingannya."
                      : `${sortSentence(result.filters.sort)}.`
                  }`}
            {filterSentence(result.filters)}
          </p>
        </div>

        {result.mode === "keyword" && (
          <p className="flex items-start gap-2 rounded-lg bg-well px-3 py-2 text-meta text-ink-11">
            <InfoIcon className="mt-0.5 size-3.5 shrink-0 text-ink-10" />
            Pencarian makna sedang tidak tersedia, jadi hasil ini dari kecocokan
            kata saja.
          </p>
        )}

        <div className="flex flex-col gap-3">
          {result.lecturers.slice(0, SHOWN).map((l) => (
            <LecturerCard
              key={l.id}
              lecturer={l}
              result={result}
              hrefContext={hrefContext}
              selected={desktop && focus.id === l.id}
              compared={compare.includes(l.id)}
              compareFull={compare.length >= MAX_COMPARE}
              onSelect={() => select(l.id)}
              onToggleCompare={() => toggleCompare(l.id)}
            />
          ))}
          <FoldedLecturers
            lecturers={result.lecturers.slice(SHOWN)}
            result={result}
            hrefContext={hrefContext}
            compare={compare}
            onToggleCompare={toggleCompare}
            onSelect={select}
          />
        </div>

        {result.nearbyTopics.length > 0 && (
          <section className="flex flex-col gap-2 rounded-lg bg-raised p-4 shadow-card lg:hidden">
            <SideHeading>{topicsTitle}</SideHeading>
            {topics}
          </section>
        )}
      </div>

      <aside className="hidden min-w-0 flex-col gap-4 lg:sticky lg:top-20 lg:flex lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto lg:pb-1">
        <section className="flex flex-col gap-3 rounded-lg bg-raised p-4 shadow-card">
          <SideHeading>Ringkasan dosen</SideHeading>
          <LecturerSection
            lecturer={focus}
            result={result}
            hrefContext={hrefContext}
          />
        </section>
        <section
          className={cn(
            "flex flex-col gap-3 rounded-lg bg-raised p-4 shadow-card",
            compared.length > 0 && "-order-1",
          )}
        >
          <SideHeading>
            Bandingkan
            {compared.length > 0 && (
              <span className="ml-1.5 text-meta font-normal text-ink-10">
                {compared.length} dari {MAX_COMPARE}
              </span>
            )}
          </SideHeading>
          {compareBody}
        </section>
        {result.nearbyTopics.length > 0 && (
          <section className="flex flex-col gap-2 rounded-lg bg-raised p-4 shadow-card">
            <SideHeading>{topicsTitle}</SideHeading>
            {topics}
          </section>
        )}
      </aside>

      {!desktop && compared.length > 0 && (
        <div className="pointer-events-none sticky bottom-4 z-10 flex justify-center">
          <Button
            variant="secondary"
            className="pointer-events-auto shadow-menu max-md:min-h-11"
            onClick={() => setSheet("banding")}
          >
            Bandingkan {compared.length} dosen
          </Button>
        </div>
      )}

      {!desktop && (
        <Sheet
          open={sheet !== null}
          onOpenChange={(open) => !open && setSheet(null)}
        >
          <SheetContent>
            <SheetHeader>
              <SheetTitle>
                {sheet === "banding" ? "Bandingkan dosen" : "Ringkasan dosen"}
              </SheetTitle>
              <SheetDescription className="sr-only">
                {sheet === "banding"
                  ? "Dosen pilihanmu berdampingan."
                  : "Ringkasan bimbingan dosen ini."}
              </SheetDescription>
            </SheetHeader>
            <SheetBody>
              {sheet === "banding" ? (
                compareBody
              ) : (
                <LecturerSection
                  lecturer={focus}
                  result={result}
                  hrefContext={hrefContext}
                />
              )}
            </SheetBody>
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}

function NameMatches({ result }: { result: FindResult }) {
  return (
    <section className="flex flex-col gap-2 rounded-lg bg-well p-3">
      <p className="text-meta text-ink-11">Mencari nama dosen?</p>
      <ul className="flex flex-wrap gap-2">
        {result.nameMatches.map((m) => (
          <li key={m.id}>
            <Button variant="secondary" size="xs" className={TAP} asChild>
              <Link href={lecturerHref(m.name)}>
                {m.displayName}
                <span className="font-normal text-ink-10 tabular-nums">
                  {fmt(m.thesisCount)} TA
                </span>
              </Link>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "Urut dari …" for a chosen order other than the default. */
function sortSentence(sort: LecturerFilters["sort"]): string {
  return sort === "banyak"
    ? "Urut dari jumlah TA yang pernah dibimbing"
    : "Urut dari tahun terakhir membimbing";
}

/** "membimbing dalam 2 tahun terakhir dan …" for the activity and experience filters. */
function filterClause(f: LecturerFilters): string {
  return [
    f.active ? `membimbing dalam ${f.active} tahun terakhir` : null,
    f.minTheses ? `membimbing ${f.minTheses} TA atau lebih` : null,
  ]
    .filter(Boolean)
    .join(" dan ");
}

function filterSentence(f: LecturerFilters): string {
  const clause = filterClause(f);
  return clause ? ` Hanya dosen yang ${clause}.` : "";
}

function NoLecturers({ result, q }: { result: FindResult; q: string }) {
  const router = useRouter();
  if (activeLecturerFilters(result.filters) > 0) {
    return (
      <div className="flex max-w-xl flex-col gap-4">
        {result.nameMatches.length > 0 && <NameMatches result={result} />}
        <EmptyState
          icon={<UsersIcon />}
          title="Tidak ada dosen dengan filter ini"
          description={`Belum ada dosen yang ${filterClause(result.filters)}${
            result.program ? ` di ${result.program.label}` : ""
          }${q || result.topic ? " untuk topik ini" : ""}.`}
          action={
            <Button
              variant="secondary"
              size="xs"
              className={TAP}
              onClick={() =>
                router.push(
                  dosenUrl({
                    q: result.mode === "topic" ? null : q || null,
                    topik: result.topic?.id ?? null,
                    prodi: result.program?.value ?? null,
                    filters: { ...NO_FILTERS, sort: result.filters.sort },
                  }),
                )
              }
            >
              Hapus filter
            </Button>
          }
        />
      </div>
    );
  }
  return (
    <div className="flex max-w-xl flex-col gap-4">
      {result.nameMatches.length > 0 && <NameMatches result={result} />}
      <EmptyState
        icon={<UsersIcon />}
        title="Belum ada dosen yang cocok"
        description={
          result.program
            ? `Tidak ada dosen di ${result.program.label} untuk ${q ? `“${q}”` : "pilihan ini"}. Coba semua prodi atau topik yang lebih umum.`
            : "Coba kata lain atau topik yang lebih umum."
        }
        action={
          result.program ? (
            <Button
              variant="secondary"
              size="xs"
              className={TAP}
              onClick={() =>
                router.push(
                  dosenUrl({
                    q: q || null,
                    topik: result.topic?.id ?? null,
                    filters: result.filters,
                  }),
                )
              }
            >
              Cari di semua prodi
            </Button>
          ) : undefined
        }
      />
    </div>
  );
}
