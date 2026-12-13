"use client";

/**
 * Cari dosen, right column (DESIGN.md "Cari dosen"): the section for one lecturer, the
 * Bandingkan table and nearby topics. On phones the first two open in a bottom sheet.
 */
import Link from "next/link";
import { ArrowRightIcon, XIcon } from "@/components/icons";
import { Avatar, AvatarFallback, initials } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { lecturerHref } from "@/lib/research/lecturers/names";
import type {
  FindResult,
  LecturerCardData,
  TopicCount,
} from "@/lib/research/lecturers/types";
import { cn } from "@/lib/utils";
import { fmt, NumberChip, TAP, ThesisLink } from "./bits";
import type { HrefContext } from "./cards";
import { MiniBars } from "./viz";

export function SideHeading({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-7 items-center justify-between gap-2">
      <h2 className="text-body font-medium text-ink-12">{children}</h2>
      {action}
    </div>
  );
}

export function LecturerSection({
  lecturer: l,
  result,
  hrefContext,
}: {
  lecturer: LecturerCardData;
  result: Pick<FindResult, "mode" | "latestYear" | "lecturerTotal">;
  hrefContext: HrefContext;
}) {
  const browsing = result.mode === "browse";
  const theses = browsing ? (l.latest ? [l.latest] : []) : l.closest;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <Avatar>
          <AvatarFallback>{initials(l.displayName)}</AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-row font-medium break-words text-ink-12">
            {l.displayName}
          </p>
          {l.program && (
            <p className="text-tag text-ink-10">Paling banyak di {l.program}</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {!browsing && l.relevant > 0 && (
          <NumberChip>{fmt(l.relevant)} TA di topik ini</NumberChip>
        )}
        <NumberChip>{fmt(l.thesisCount)} TA dibimbing</NumberChip>
        <NumberChip>
          {fmt(l.recent)} TA di {result.latestYear - 1}–{result.latestYear}
        </NumberChip>
        {l.similarityRank !== null && (
          <NumberChip>
            Arah bimbingan ke-{l.similarityRank} dari{" "}
            {fmt(result.lecturerTotal)}
          </NumberChip>
        )}
      </div>

      {theses.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-tag font-medium text-ink-10">
            {browsing ? "TA terbaru" : "TA paling dekat dengan topikmu"}
          </h3>
          <ul className="flex flex-col gap-2">
            {theses.map((t) => (
              <li key={t.id}>
                <ThesisLink thesis={t} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {l.methods.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-tag font-medium text-ink-10">
            Metode di semua TA bimbingannya
          </h3>
          <MiniBars items={l.methods.slice(0, 5)} />
        </div>
      )}

      {l.topics.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h3 className="text-tag font-medium text-ink-10">Topik utama</h3>
          <ul className="flex flex-col gap-1">
            {l.topics.map((t) => (
              <li
                key={t.id}
                className="flex items-baseline justify-between gap-3 text-meta"
              >
                <span className="min-w-0 truncate text-ink-11" title={t.label}>
                  {t.label}
                </span>
                <span className="shrink-0 text-tag text-ink-10 tabular-nums">
                  {fmt(t.count)} TA
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Button
        variant="secondary"
        size="sm"
        className={cn("w-fit", TAP)}
        asChild
      >
        <Link href={lecturerHref(l.name, hrefContext)}>
          Lihat profil
          <ArrowRightIcon />
        </Link>
      </Button>
    </div>
  );
}

/** 9,6% under ten, 12% above: close shares should not read as equal. */
const pct = (share: number) => {
  const n = share * 100;
  return `${n.toLocaleString("id-ID", { maximumFractionDigits: n < 10 ? 1 : 0 })}%`;
};

type Row = {
  label: string;
  value: (l: LecturerCardData) => React.ReactNode;
  /** Highest numeric value in the row reads 500 ink-12. */
  num?: (l: LecturerCardData) => number | null;
};

export function CompareTable({
  lecturers,
  result,
  onRemove,
}: {
  lecturers: LecturerCardData[];
  result: Pick<FindResult, "mode" | "latestYear" | "lecturerTotal">;
  onRemove: (id: number) => void;
}) {
  const browsing = result.mode === "browse";
  const recentLabel = `TA ${result.latestYear - 1}–${result.latestYear}`;
  const rows: Row[] = [
    ...(browsing
      ? []
      : [
          {
            label: "TA di topik ini",
            value: (l: LecturerCardData) => fmt(l.relevant),
            num: (l: LecturerCardData) => l.relevant,
          },
          {
            label: "Porsi dari semua TA",
            value: (l: LecturerCardData) =>
              l.thesisCount ? pct(l.relevant / l.thesisCount) : "–",
            num: (l: LecturerCardData) =>
              l.thesisCount ? l.relevant / l.thesisCount : null,
          },
        ]),
    {
      label: "Total TA",
      value: (l) => fmt(l.thesisCount),
      num: (l) => l.thesisCount,
    },
    { label: recentLabel, value: (l) => fmt(l.recent), num: (l) => l.recent },
    ...(browsing
      ? []
      : [
          {
            label: "Arah bimbingan",
            value: (l: LecturerCardData) =>
              l.similarityRank !== null
                ? `ke-${l.similarityRank}`
                : l.similarity !== null
                  ? "tidak di urutan atas"
                  : "–",
            num: (l: LecturerCardData) =>
              l.similarityRank !== null ? -l.similarityRank : null,
          },
        ]),
    {
      label: "Membimbing sejak",
      value: (l) => l.firstYear ?? "–",
    },
    {
      label: "Prodi terbanyak",
      value: (l) => l.program ?? "–",
    },
    {
      label: "Metode teratas",
      value: (l) =>
        l.methods.length
          ? l.methods
              .slice(0, 2)
              .map((m) => m.label)
              .join(", ")
          : "–",
    },
    {
      label: "Topik utama",
      value: (l) => (
        <span className="line-clamp-3" title={l.topics[0]?.label}>
          {l.topics[0]?.label ?? "–"}
        </span>
      ),
    },
  ];
  const dense = lecturers.length > 2;

  return (
    <div>
      <table
        className={cn("w-full table-fixed", dense ? "text-tag" : "text-meta")}
      >
        <thead>
          <tr className="border-b-[0.5px] border-line align-top">
            <th
              className={cn(
                "py-2 pr-2 text-left font-normal text-ink-10",
                dense ? "w-[27%]" : "w-[34%]",
              )}
            >
              <span className="sr-only">Ukuran</span>
            </th>
            {lecturers.map((l) => (
              <th key={l.id} scope="col" className="py-2 pr-1 text-left">
                <span className="flex items-start gap-1">
                  <span className="line-clamp-2 min-w-0 flex-1 font-medium break-words text-ink-12">
                    {l.displayName}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemove(l.id)}
                    aria-label={`Hapus ${l.displayName} dari perbandingan`}
                    className="focus-ring relative grid size-4 shrink-0 place-content-center rounded-full text-ink-10 transition-colors duration-150 ease-snappy after:absolute after:-inset-2.5 hover:text-ink-12 max-md:after:-inset-3.5"
                  >
                    <XIcon className="size-2.5" />
                  </button>
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const nums = row.num
              ? lecturers.map((l) => row.num?.(l) ?? null)
              : [];
            const best = nums.length
              ? Math.max(...nums.filter((n): n is number => n !== null))
              : null;
            return (
              <tr
                key={row.label}
                className="border-b-[0.5px] border-line align-top last:border-0"
              >
                <th
                  scope="row"
                  className="py-2 pr-2 text-left font-normal text-ink-10"
                >
                  {row.label}
                </th>
                {lecturers.map((l, i) => {
                  const top =
                    lecturers.length > 1 &&
                    best !== null &&
                    Number.isFinite(best) &&
                    nums[i] === best;
                  return (
                    <td
                      key={l.id}
                      className={cn(
                        "py-2 pr-1 break-words tabular-nums",
                        top ? "font-medium text-ink-12" : "text-ink-11",
                      )}
                    >
                      {row.value(l)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Topics near the query (or popular ones when browsing); each one is a topic search. */
export function TopicList({
  topics,
  hrefFor,
}: {
  topics: TopicCount[];
  hrefFor: (t: TopicCount) => string;
}) {
  if (!topics.length) return null;
  const max = Math.max(1, ...topics.map((t) => t.count));
  return (
    <ul className="flex flex-col">
      {topics.map((t) => (
        <li key={t.id}>
          <Link
            href={hrefFor(t)}
            className="focus-ring group/topic flex items-center gap-3 rounded-md px-2 py-1.5 transition-colors duration-150 ease-snappy hover:bg-control-hover max-md:min-h-11"
          >
            <span className="min-w-0 flex-1 truncate text-meta text-ink-11 group-hover/topic:text-ink-12">
              {t.label}
            </span>
            <span className="h-1.5 w-12 shrink-0 overflow-hidden rounded-full bg-viz-track">
              <span
                className="block h-full rounded-full bg-viz-seq-2"
                style={{ width: `${(t.count / max) * 100}%` }}
              />
            </span>
            <span className="w-8 shrink-0 text-right text-tag text-ink-10 tabular-nums">
              {fmt(t.count)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
