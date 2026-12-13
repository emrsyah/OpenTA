"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRightIcon,
  BookmarkSimpleIcon,
  CheckIcon,
  FolderSimpleIcon,
  PlusIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { koleksi, useSuggestions } from "@/hooks/use-koleksi";
import { COLLECTION_TEMPLATES } from "@/lib/koleksi/types";
import { failed, SaveToCollection } from "./save-to-collection";

/**
 * Nothing saved yet (DESIGN.md "Koleksi" kosong): three collection templates that create
 * real, empty collections, then starter papers from the user's own recent Beranda answers.
 * No onboarding interests exist yet, so no other seed is invented.
 */
export function EmptyKoleksi({
  existingNames,
}: {
  existingNames: Set<string>;
}) {
  const starters = useSuggestions("starters", null, true);
  return (
    <div className="mx-auto flex w-full max-w-170 flex-col gap-8 px-5 py-8 md:px-6">
      <div className="flex flex-col gap-1.5">
        <span className="grid size-9 place-content-center rounded-lg bg-well text-ink-9">
          <BookmarkSimpleIcon className="size-[18px]" />
        </span>
        <h2 className="pt-2 text-section font-medium text-balance text-ink-12">
          Koleksimu masih kosong
        </h2>
        <p className="max-w-130 text-body text-pretty text-ink-11">
          Simpan paper dari jawaban di Beranda atau dari katalog. Di sini kamu
          bisa mengelompokkannya, memberi catatan, dan menyalin daftar
          pustakanya.
        </p>
      </div>

      <section aria-labelledby="kerangka" className="flex flex-col gap-3">
        <h3 id="kerangka" className="text-row font-medium text-ink-12">
          Mulai dari kerangka koleksi
        </h3>
        <ul className="grid gap-3 sm:grid-cols-3">
          {COLLECTION_TEMPLATES.map((t) => (
            <TemplateCard
              key={t.name}
              name={t.name}
              description={t.description}
              exists={existingNames.has(t.name.toLowerCase())}
            />
          ))}
        </ul>
      </section>

      <section aria-labelledby="paper-awal" className="flex flex-col gap-3">
        <div>
          <h3 id="paper-awal" className="text-row font-medium text-ink-12">
            Paper dari pertanyaanmu di Beranda
          </h3>
          <p className="text-meta text-ink-10">
            Paper yang dipakai jawaban terakhirmu dan belum kamu simpan
          </p>
        </div>
        {starters.isLoading && !starters.data ? (
          <ul className="flex flex-col gap-3" aria-hidden>
            {[0, 1, 2].map((i) => (
              <li key={i} className="flex flex-col gap-1.5 rounded-lg p-3">
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-3 w-1/2" />
              </li>
            ))}
          </ul>
        ) : starters.data?.papers.length ? (
          <ul className="flex flex-col divide-y-[0.5px] divide-line">
            {starters.data.papers.map((p) => (
              <li
                key={p.catalogId}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:gap-4"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-row font-medium text-pretty text-ink-12">
                    {p.title}
                  </span>
                  <span className="text-meta text-ink-10">
                    {[p.authors[0], p.year, p.kind].filter(Boolean).join(" · ")}
                  </span>
                  {p.question && (
                    <span className="truncate text-tag text-ink-10">
                      Dari “{p.question}”
                    </span>
                  )}
                </div>
                <SaveToCollection
                  catalogIds={[p.catalogId]}
                  variant="secondary"
                  size="xs"
                  className="self-start pointer-coarse:h-11"
                />
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-lg bg-well p-4">
            <p className="text-meta text-ink-11">
              {starters.error
                ? "Paper dari Beranda gagal dimuat."
                : "Belum ada jawaban di Beranda. Tanyakan topik TA-mu, lalu simpan paper dari referensinya."}
            </p>
            {starters.error ? (
              <Button
                variant="secondary"
                size="xs"
                onClick={() => starters.mutate()}
              >
                Coba lagi
              </Button>
            ) : (
              <Button variant="secondary" size="xs" asChild>
                <Link href="/">
                  Buka Beranda
                  <ArrowRightIcon />
                </Link>
              </Button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function TemplateCard({
  name,
  description,
  exists,
}: {
  name: string;
  description: string;
  exists: boolean;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <li className="flex flex-col gap-3 rounded-lg bg-raised p-4 shadow-card">
      <span className="grid size-8 place-content-center rounded-md bg-well text-ink-10">
        <FolderSimpleIcon className="size-4" />
      </span>
      <div className="flex flex-1 flex-col gap-0.5">
        <span className="text-row font-medium text-ink-12">{name}</span>
        <span className="text-meta text-pretty text-ink-10">{description}</span>
      </div>
      <Button
        variant="secondary"
        size="xs"
        className="self-start pointer-coarse:h-11"
        disabled={exists || busy}
        onClick={async () => {
          setBusy(true);
          try {
            await koleksi.create(name);
          } catch {
            failed("Membuat koleksi");
          } finally {
            setBusy(false);
          }
        }}
      >
        {exists ? <CheckIcon /> : busy ? <Spinner /> : <PlusIcon />}
        {exists ? "Sudah dibuat" : busy ? "Membuat…" : "Buat koleksi"}
      </Button>
    </li>
  );
}
