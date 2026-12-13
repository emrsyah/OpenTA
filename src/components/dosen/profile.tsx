"use client";

/**
 * Profil dosen (DESIGN.md "Profil dosen"): four numbers, TA per year in two series,
 * topic × year heatmap, three pattern cards, the supervised theses and co-supervisors.
 * Every number comes from getLecturerProfile (SQL over the catalog).
 */
import Link from "next/link";
import { useState } from "react";
import {
  ChartCard,
  DataTable,
  KeyFigures,
} from "@/components/beranda/report/blocks";
import { Avatar, AvatarFallback, initials } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import type { CountRow } from "@/lib/research/lecturers/aggregate";
import { lecturerHref } from "@/lib/research/lecturers/names";
import type { LecturerProfile } from "@/lib/research/lecturers/types";
import { fmt, Reasons, TAP, thesisHref } from "./bits";
import { MiniBars, TopicHeatmap, YearColumns } from "./viz";

const PAGE = 20;

function contextLabel(p: LecturerProfile): string | null {
  if (!p.context) return null;
  return p.context.topic?.label ?? p.context.query ?? null;
}

function figures(p: LecturerProfile) {
  const recent = p.perYear.slice(-2).reduce((a, b) => a + b, 0);
  const topics = new Set(
    p.theses.flatMap((t) => (t.topicId ? [t.topicId] : [])),
  ).size;
  const out = [
    {
      value: fmt(p.thesisCount),
      label: "TA dibimbing",
      note: p.firstYear ? `di katalog sejak ${p.firstYear}` : "di katalog",
    },
    {
      value: fmt(recent),
      label: `TA ${p.latestYear - 1}–${p.latestYear}`,
      note:
        p.lastYear === p.latestYear
          ? "masih membimbing"
          : p.lastYear
            ? `terakhir ${p.lastYear}`
            : "belum ada",
    },
  ];
  const c = p.context;
  if (c) {
    out.push({
      value: fmt(c.relevant),
      label: c.topic ? "TA bertopik ini" : "TA dekat topik ini",
      note: p.thesisCount
        ? `${Math.round((c.relevant / p.thesisCount) * 100)}% dari semua TA-nya`
        : "",
    });
    out.push(
      c.similarityRank !== null
        ? {
            value: `ke-${c.similarityRank}`,
            label: "Arah bimbingan",
            note: `terdekat dari ${fmt(c.lecturerTotal)} dosen`,
          }
        : {
            value: `${p.firstPositionShare}%`,
            label: "Sebagai nama pertama",
            note: "biasanya pembimbing 1",
          },
    );
  } else {
    out.push({
      value: `${p.firstPositionShare}%`,
      label: "Sebagai nama pertama",
      note: "biasanya pembimbing 1",
    });
    out.push({
      value: fmt(topics),
      label: "Topik berbeda",
      note: "dari tag topik utama TA",
    });
  }
  return out;
}

export function ProfileView({
  profile: p,
  backHref,
}: {
  profile: LecturerProfile;
  backHref: string;
}) {
  const topicLabel = contextLabel(p);
  const hrefContext = p.context?.topic
    ? { topik: p.context.topic.id }
    : p.context?.query
      ? { q: p.context.query }
      : undefined;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Avatar size="lg">
          <AvatarFallback>{initials(p.displayName)}</AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="text-page font-medium break-words text-ink-12">
            {p.displayName}
          </h2>
          <p className="text-meta text-ink-10">
            {[
              p.program ? `Paling banyak membimbing di ${p.program}` : null,
              p.firstYear && p.lastYear
                ? p.firstYear === p.lastYear
                  ? `TA tahun ${p.firstYear}`
                  : `TA ${p.firstYear}–${p.lastYear}`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {topicLabel && (
            <p className="text-meta text-ink-11">
              Dilihat untuk topik “{topicLabel}”.{" "}
              <Link
                href={backHref}
                className="focus-ring rounded-sm text-brand-ink underline-offset-2 hover:underline"
              >
                Kembali ke hasil
              </Link>
            </p>
          )}
        </div>
      </header>

      <KeyFigures figures={figures(p)} />

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="TA per tahun"
          description={
            p.perYearTopic
              ? "Semua TA bimbingannya dan yang ada di topik ini"
              : "Semua TA yang dibimbingnya, per tahun terbit"
          }
          chart={
            <YearColumns
              years={p.years}
              all={p.perYear}
              topic={p.perYearTopic}
              allLabel="Semua TA"
              topicLabel="Topik ini"
            />
          }
          table={
            <DataTable
              head={
                p.perYearTopic
                  ? ["Tahun", "Semua TA", "Topik ini"]
                  : ["Tahun", "TA"]
              }
              rows={p.years.map((y, i) =>
                p.perYearTopic
                  ? [y, p.perYear[i], p.perYearTopic[i]]
                  : [y, p.perYear[i]],
              )}
            />
          }
        />
        <ChartCard
          title="Topik per tahun"
          description="Topik utama TA bimbingannya; angka di sel = jumlah TA"
          chart={
            p.heatmap.rows.length ? (
              <TopicHeatmap heatmap={p.heatmap} />
            ) : (
              <EmptyState
                title="Belum ada tag topik"
                description="TA bimbingannya belum diberi topik di katalog."
              />
            )
          }
          table={
            <DataTable
              head={["Topik", ...p.heatmap.years.map(String), "Total"]}
              rows={[
                ...p.heatmap.rows,
                ...(p.heatmap.other ? [p.heatmap.other] : []),
              ].map((r) => [r.label, ...r.cells.map((c) => c.count), r.total])}
            />
          }
        />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <PatternCard
          title="Metode yang sering dipakai"
          description={
            p.methodsTopic ? "Di TA topik ini" : "Di TA bimbingannya"
          }
          rows={p.methodsTopic ?? p.methods}
          empty="Metode belum diekstrak dari TA ini."
        />
        <PatternCard
          title="Jenis penelitian"
          description={
            p.researchTypesTopic ? "Di TA topik ini" : "Di TA bimbingannya"
          }
          rows={p.researchTypesTopic ?? p.researchTypes}
          empty="Jenis penelitian belum tercatat."
        />
        {p.projects.length > 0 ? (
          <Card className="min-w-0 gap-3 p-4">
            <CardHeader>
              <CardTitle className="text-row">Cocok denganmu</CardTitle>
              <CardDescription>Dari proyek literatur review-mu</CardDescription>
            </CardHeader>
            <Reasons
              title="Kenapa cocok"
              items={p.projects
                .slice(0, 3)
                .map(
                  (x) =>
                    `${fmt(x.theses)} TA di proyek “${x.title}” dibimbing beliau`,
                )}
            />
          </Card>
        ) : (
          <Colleagues profile={p} hrefContext={hrefContext} />
        )}
      </div>

      <ThesesTable profile={p} topicLabel={topicLabel} />

      {p.projects.length > 0 && (
        <Colleagues profile={p} hrefContext={hrefContext} />
      )}
    </div>
  );
}

function PatternCard({
  title,
  description,
  rows,
  empty,
}: {
  title: string;
  description: string;
  rows: CountRow[];
  empty: string;
}) {
  return (
    <Card className="min-w-0 gap-3 p-4">
      <CardHeader>
        <CardTitle className="text-row">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {rows.length ? (
        <MiniBars items={rows.slice(0, 5)} />
      ) : (
        <p className="text-meta text-ink-10">{empty}</p>
      )}
    </Card>
  );
}

function Colleagues({
  profile: p,
  hrefContext,
}: {
  profile: LecturerProfile;
  hrefContext?: { q?: string; topik?: string };
}) {
  return (
    <Card className="min-w-0 gap-3 p-4">
      <CardHeader>
        <CardTitle className="text-row">Rekan pembimbing</CardTitle>
        <CardDescription>Paling sering membimbing TA bersama</CardDescription>
      </CardHeader>
      {p.colleagues.length ? (
        <ul className="flex flex-col">
          {p.colleagues.slice(0, 5).map((c) => (
            <li key={c.id}>
              <Link
                href={lecturerHref(c.name, hrefContext)}
                className="focus-ring group/rekan -mx-2 flex items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors duration-150 ease-snappy hover:bg-control-hover max-md:min-h-11"
              >
                <Avatar size="sm">
                  <AvatarFallback>{initials(c.displayName)}</AvatarFallback>
                </Avatar>
                <span className="min-w-0 flex-1 truncate text-meta text-ink-12">
                  {c.displayName}
                </span>
                <span className="shrink-0 text-tag text-ink-10 tabular-nums">
                  {fmt(c.shared)} TA
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-meta text-ink-10">
          Semua TA-nya dibimbing tanpa rekan yang tercatat.
        </p>
      )}
    </Card>
  );
}

function ThesesTable({
  profile: p,
  topicLabel,
}: {
  profile: LecturerProfile;
  topicLabel: string | null;
}) {
  const relevantCount = p.theses.filter((t) => t.relevant).length;
  const [view, setView] = useState<"semua" | "topik">(
    relevantCount ? "topik" : "semua",
  );
  const [shown, setShown] = useState(PAGE);
  const list = view === "topik" ? p.theses.filter((t) => t.relevant) : p.theses;
  const visible = list.slice(0, shown);

  return (
    <Card className="min-w-0 gap-3 p-0">
      <div className="flex flex-col gap-3 px-4 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-row font-medium text-ink-12">TA bimbingan</h3>
          <p className="text-meta text-ink-10">
            Terbaru dulu. Buka judul untuk detail TA.
          </p>
        </div>
        {topicLabel && (
          <Segmented
            value={view}
            onValueChange={(v) => {
              setView(v as "semua" | "topik");
              setShown(PAGE);
            }}
            aria-label="Saring TA"
          >
            <SegmentedItem value="topik" count={fmt(relevantCount)}>
              Topik ini
            </SegmentedItem>
            <SegmentedItem value="semua" count={fmt(p.theses.length)}>
              Semua
            </SegmentedItem>
          </Segmented>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="px-4 pb-4">
          <EmptyState
            title="Belum ada TA di topik ini"
            description="Lihat semua TA bimbingannya untuk arah lain."
          />
        </div>
      ) : (
        <>
          {/* Phones: one line per thesis; wider: a table. */}
          <ul className="flex flex-col md:hidden">
            {visible.map((t) => (
              <li key={t.id} className="border-t-[0.5px] border-line">
                <Link
                  href={thesisHref(t.id)}
                  className="focus-ring flex flex-col gap-1 px-4 py-3"
                >
                  <span className="text-body text-ink-12">{t.title}</span>
                  <span className="text-tag text-ink-10">
                    {[t.author, t.year, `Pembimbing ${t.position}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-meta">
              <thead>
                <tr className="border-y-[0.5px] border-line text-left text-ink-10">
                  <th className="py-2 pr-3 pl-4 font-normal">Judul</th>
                  <th className="w-44 py-2 pr-3 font-normal">Penulis</th>
                  <th className="w-14 py-2 pr-3 font-normal">Tahun</th>
                  <th className="w-48 py-2 pr-3 font-normal">Topik</th>
                  <th className="w-28 py-2 pr-4 font-normal">Peran</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((t) => (
                  <tr
                    key={t.id}
                    className="border-b-[0.5px] border-line align-top last:border-0"
                  >
                    <td className="py-2.5 pr-3 pl-4">
                      <Link
                        href={thesisHref(t.id)}
                        className="focus-ring line-clamp-2 rounded-sm text-ink-12 underline-offset-2 hover:underline"
                      >
                        {t.title}
                      </Link>
                    </td>
                    <td
                      className="truncate py-2.5 pr-3 text-ink-11"
                      title={t.author ?? ""}
                    >
                      <span className="line-clamp-1">{t.author ?? "–"}</span>
                    </td>
                    <td className="py-2.5 pr-3 text-ink-11 tabular-nums">
                      {t.year ?? "–"}
                    </td>
                    <td className="py-2.5 pr-3 text-ink-11">
                      <span className="line-clamp-1" title={t.topicLabel ?? ""}>
                        {t.topicLabel ?? "–"}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-ink-11">
                      Pembimbing {t.position}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {list.length > shown && (
        <div className="flex items-center gap-3 border-t-[0.5px] border-line px-4 py-3">
          <Button
            variant="secondary"
            size="xs"
            className={TAP}
            onClick={() => setShown((n) => n + PAGE * 2)}
          >
            Tampilkan lebih banyak
          </Button>
          <span className="text-tag text-ink-10 tabular-nums">
            {fmt(visible.length)} dari {fmt(list.length)}
          </span>
        </div>
      )}
      {list.length <= shown && <div className="pb-1" />}
    </Card>
  );
}
