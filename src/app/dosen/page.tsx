import type { Metadata } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";
import { DosenFinder } from "@/components/dosen/finder";
import { DosenSearchBar } from "@/components/dosen/search-bar";
import { FinderSkeleton, LoadFailed } from "@/components/dosen/states";
import { TopBar } from "@/components/shell/top-bar";
import { auth } from "@/lib/auth";
import {
  cachedDirectory,
  findLecturersCached,
} from "@/lib/research/lecturers/cached";
import { loadTopic } from "@/lib/research/lecturers/data";
import { isTopicId, withProjects } from "@/lib/research/lecturers/find";
import { loadPrograms } from "@/lib/research/programs";

type Search = Promise<{
  q?: string;
  topik?: string;
  prodi?: string;
  dosen?: string;
  banding?: string;
}>;

const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Search;
}): Promise<Metadata> {
  const q = one((await searchParams).q);
  return {
    title: q ? `Dosen untuk “${q.slice(0, 60)}”` : "Dosen pembimbing",
    description:
      "Cari dosen pembimbing Telkom University dari TA yang pernah mereka bimbing, per topik dan program studi.",
  };
}

export default async function DosenPage({
  searchParams,
}: {
  searchParams: Search;
}) {
  const sp = await searchParams;
  const q = one(sp.q)?.slice(0, 200) ?? "";
  const topik = isTopicId(one(sp.topik)) ? one(sp.topik) : undefined;
  const [programs, topic] = await Promise.all([
    loadPrograms().catch(() => []),
    topik ? loadTopic(topik).catch(() => null) : null,
  ]);
  const prodi = programs.some((p) => p.value === one(sp.prodi))
    ? one(sp.prodi)
    : undefined;

  return (
    <>
      <TopBar>
        <h1 className="truncate text-body font-medium text-ink-12">
          Dosen pembimbing
        </h1>
      </TopBar>
      <div className="flex-1 px-5 pt-4 pb-10 md:px-8 md:pt-6">
        <div className="mx-auto flex w-full max-w-310 flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h2 className="text-page font-medium text-ink-12">
              Cari dosen pembimbing
            </h2>
            <p className="text-meta text-ink-10">
              Diurutkan dari TA yang pernah mereka bimbing di katalog, bukan
              dari profil atau penilaian.
            </p>
          </div>
          <DosenSearchBar
            key={`${q}|${topik ?? ""}`}
            q={topik ? "" : q}
            topic={topic}
            prodi={prodi ?? null}
            programs={programs.map((p) => ({ value: p.value, label: p.label }))}
          />
          <Suspense
            key={`${q}|${topik ?? ""}|${prodi ?? ""}`}
            fallback={<FinderSkeleton />}
          >
            <Results
              q={q}
              topik={topik}
              prodi={prodi}
              dosen={one(sp.dosen)}
              banding={one(sp.banding)}
            />
          </Suspense>
        </div>
      </div>
    </>
  );
}

async function Results({
  q,
  topik,
  prodi,
  dosen,
  banding,
}: {
  q: string;
  topik?: string;
  prodi?: string;
  dosen?: string;
  banding?: string;
}) {
  let result: Awaited<ReturnType<typeof findLecturersCached>>;
  try {
    const [found, session] = await Promise.all([
      findLecturersCached({ q: topik ? null : q, topik, prodi }),
      auth.api.getSession({ headers: await headers() }).catch(() => null),
    ]);
    result = await withProjects(
      found,
      session?.user.id ?? null,
      cachedDirectory,
    );
  } catch (error) {
    console.error("[dosen] find failed:", error);
    return (
      <LoadFailed
        title="Daftar dosen gagal dimuat"
        description="Koneksi ke katalog terputus. Pencarianmu tetap di kolom atas."
      />
    );
  }
  return (
    <DosenFinder
      result={result}
      q={topik ? "" : q}
      initialDosen={dosen}
      initialBanding={banding}
    />
  );
}
