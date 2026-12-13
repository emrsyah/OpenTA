"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  FileTextIcon,
  ListChecksIcon,
  PlusIcon,
  TableIcon,
  TreeStructureIcon,
} from "@/components/icons";
import { TopBar } from "@/components/shell/top-bar";
import { Button } from "@/components/ui/button";
import type { Decision } from "@/db/schema/review";
import { cn } from "@/lib/utils";
import { savedAgo } from "./labels";

export interface ProjectRow {
  id: number;
  title: string;
  question: string;
  updatedAt: string;
  counts: Record<Decision, number>;
  unchecked: number;
  synthesised: boolean;
}

const STAGES = ["Saring", "Matriks", "Sintesis", "Tulis"];

/**
 * Saring until every paper is decided, then Matriks until a synthesis exists. Tulis is
 * not built yet, so a synthesised project rests at Sintesis.
 */
function stageOf(p: ProjectRow) {
  if (p.counts.pending > 0 || p.counts.include === 0) return 0;
  return p.synthesised ? 2 : 1;
}

const STAGE_TEXT = [
  "Sedang di Saring",
  "Sedang di Matriks",
  "Sintesis tersusun",
];

export function ReviewList({
  projects,
  signedIn,
}: {
  projects: ProjectRow[];
  signedIn: boolean;
}) {
  // Relative times are written on the client only, so server and client agree.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);

  return (
    <>
      <TopBar
        actions={
          projects.length > 0 && (
            <Button asChild>
              <Link href="/literatur-review/baru">
                <PlusIcon />
                Proyek baru
              </Link>
            </Button>
          )
        }
      >
        <h1 className="truncate text-body font-medium text-ink-12">
          Literatur review
        </h1>
      </TopBar>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-225 px-5 pt-6 pb-12 md:px-6">
          {projects.length === 0 ? (
            <Empty signedIn={signedIn} />
          ) : (
            <div className="overflow-hidden rounded-lg bg-raised shadow-card">
              <div className="hidden grid-cols-[1fr_180px_120px_96px] gap-4 border-b-[0.5px] border-line px-4 py-2.5 text-meta text-ink-10 md:grid">
                <span>Proyek</span>
                <span>Tahap</span>
                <span>Paper</span>
                <span>Diubah</span>
              </div>
              <ul>
                {projects.map((p) => {
                  const stage = stageOf(p);
                  return (
                    <li
                      key={p.id}
                      className="border-b-[0.5px] border-line last:border-b-0"
                    >
                      <Link
                        href={`/literatur-review/${p.id}`}
                        className="focus-ring grid gap-x-4 gap-y-2 px-4 py-3.5 transition-colors duration-150 ease-snappy hover:bg-control-hover md:grid-cols-[1fr_180px_120px_96px] md:items-center"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-row font-medium text-ink-12">
                            {p.title}
                          </p>
                          <p className="truncate text-meta text-ink-10">
                            {p.question}
                          </p>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <span className="text-meta text-ink-11">
                            {STAGE_TEXT[stage]}
                          </span>
                          <div className="flex gap-1" aria-hidden>
                            {STAGES.map((s, i) => (
                              <span
                                key={s}
                                className={cn(
                                  "h-1 w-8 rounded-full",
                                  i < stage
                                    ? "bg-ink-10"
                                    : i === stage
                                      ? "bg-viz-1"
                                      : "bg-viz-track",
                                )}
                              />
                            ))}
                          </div>
                        </div>
                        <div className="text-meta text-ink-11 tabular-nums">
                          <span className="text-ink-12">
                            {p.counts.include} masuk
                          </span>
                          {p.counts.pending > 0 && (
                            <span className="text-ink-10">
                              {" "}
                              · {p.counts.pending} menunggu
                            </span>
                          )}
                        </div>
                        <span className="text-meta text-ink-10">
                          {now ? savedAgo(p.updatedAt, now) : " "}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

const STEPS = [
  {
    icon: ListChecksIcon,
    title: "Saring",
    text: "Setiap abstrak dicek dengan kriteriamu, lengkap dengan kutipannya.",
  },
  {
    icon: TableIcon,
    title: "Matriks",
    text: "Metode, data, dan angka kunci paper yang masuk dalam satu tabel.",
  },
  {
    icon: TreeStructureIcon,
    title: "Sintesis",
    text: "Tema, temuan yang berbeda, dan celah yang belum diteliti.",
  },
];

function Empty({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="flex flex-col items-center gap-8 pt-10 text-center">
      <div className="flex flex-col items-center gap-2">
        <FileTextIcon className="size-[22px] text-ink-9" />
        <p className="text-section font-medium text-ink-12">
          Belum ada proyek literatur review
        </p>
        <p className="max-w-110 text-body text-ink-10">
          Mulai dari satu pertanyaan riset. OpenTA mencari paper dari katalog
          TA, lalu kamu memutuskan mana yang masuk.
        </p>
        {signedIn ? (
          <Button asChild className="mt-3">
            <Link href="/literatur-review/baru">
              <PlusIcon />
              Proyek baru
            </Link>
          </Button>
        ) : (
          <p className="mt-3 text-body text-ink-11">
            Masuk dulu untuk membuat proyek.
          </p>
        )}
      </div>
      <div className="grid w-full gap-3 text-left sm:grid-cols-3">
        {STEPS.map((s) => (
          <div
            key={s.title}
            className="flex flex-col gap-1.5 rounded-lg bg-well p-4"
          >
            <s.icon className="size-[18px] text-ink-10" />
            <p className="text-body font-medium text-ink-12">{s.title}</p>
            <p className="text-meta text-ink-10">{s.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
