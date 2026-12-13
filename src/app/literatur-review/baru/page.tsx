import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NewReview } from "@/components/review/new-review";
import { auth } from "@/lib/auth";

export const metadata: Metadata = {
  title: { absolute: "Proyek baru · Literatur review · OpenTA" },
};

export default async function NewReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; from?: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/literatur-review");
  const { q, from } = await searchParams;
  return <NewReview initialQuestion={q?.slice(0, 600) ?? ""} from={from} />;
}
