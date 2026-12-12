import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { ReviewWorkspace, type Tab } from "@/components/review/workspace";
import { auth } from "@/lib/auth";
import { getReview } from "@/lib/review/projects";

type Params = Promise<{ id: string }>;

const load = cache(async (raw: string) => {
  const session = await auth.api.getSession({ headers: await headers() });
  const id = Number(raw);
  if (!session || !Number.isInteger(id)) return { session, review: null };
  return { session, review: await getReview(id, session.user.id) };
});

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { review } = await load((await params).id);
  return {
    title: {
      absolute: `${review?.title ?? "Proyek"} · Literatur review · OpenTA`,
    },
  };
}

const TABS: Tab[] = ["ringkasan", "saring"];

export default async function ReviewPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ id }, { tab }] = await Promise.all([params, searchParams]);
  const { session, review } = await load(id);
  if (!session) redirect("/literatur-review");
  if (!review) notFound();
  return (
    <ReviewWorkspace
      key={review.id}
      initial={review}
      initialTab={TABS.includes(tab as Tab) ? (tab as Tab) : "ringkasan"}
    />
  );
}
