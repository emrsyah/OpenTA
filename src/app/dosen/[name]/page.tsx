import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProfileView } from "@/components/dosen/profile";
import { LoadFailed, ProfileSkeleton } from "@/components/dosen/states";
import { dosenUrl } from "@/components/dosen/url";
import { TopBar } from "@/components/shell/top-bar";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { auth } from "@/lib/auth";
import { getLecturerProfileCached } from "@/lib/research/lecturers/cached";
import { formatLecturerName } from "@/lib/research/lecturers/names";
import { withProfileProjects } from "@/lib/research/lecturers/profile";

type Params = Promise<{ name: string }>;
type Search = Promise<{ q?: string; topik?: string; prodi?: string }>;

const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

function decoded(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { name } = await params;
  return { title: `${formatLecturerName(decoded(name))} · Dosen pembimbing` };
}

export default async function LecturerPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Search;
}) {
  const [{ name }, sp] = await Promise.all([params, searchParams]);
  const q = one(sp.q)?.slice(0, 200);
  const topik = one(sp.topik);
  // /dosen validates prodi against the programme list, so it is passed through as is.
  const backHref = dosenUrl({ q, topik, prodi: one(sp.prodi)?.slice(0, 80) });

  return (
    <>
      <TopBar>
        <Breadcrumb
          items={[
            { label: "Dosen pembimbing", href: backHref },
            { label: formatLecturerName(decoded(name)) },
          ]}
        />
      </TopBar>
      <div className="flex-1 px-5 pt-4 pb-10 md:px-8 md:pt-6">
        <div className="mx-auto w-full max-w-310">
          <Suspense fallback={<ProfileSkeleton />}>
            <Profile segment={name} q={q} topik={topik} backHref={backHref} />
          </Suspense>
        </div>
      </div>
    </>
  );
}

async function Profile({
  segment,
  q,
  topik,
  backHref,
}: {
  segment: string;
  q?: string;
  topik?: string;
  backHref: string;
}) {
  let profile: Awaited<ReturnType<typeof getLecturerProfileCached>>;
  try {
    const [found, session] = await Promise.all([
      getLecturerProfileCached(segment, { q, topik }),
      auth.api.getSession({ headers: await headers() }).catch(() => null),
    ]);
    profile =
      found && (await withProfileProjects(found, session?.user.id ?? null));
  } catch (error) {
    console.error("[dosen] profile failed:", error);
    return (
      <LoadFailed
        title="Profil dosen gagal dimuat"
        description="Koneksi ke katalog terputus. Coba lagi sebentar."
      />
    );
  }
  if (!profile) notFound();
  return <ProfileView profile={profile} backHref={backHref} />;
}
