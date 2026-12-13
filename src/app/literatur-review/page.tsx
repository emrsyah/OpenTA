import type { Metadata } from "next";
import { headers } from "next/headers";
import { ReviewList } from "@/components/review/review-list";
import { auth } from "@/lib/auth";
import { listProjects } from "@/lib/review/projects";

export const metadata: Metadata = {
  title: { absolute: "Literatur review · OpenTA" },
  description: "Proyek literatur review dari katalog TA Telkom University",
};

export default async function LiteraturReviewPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  const projects = session ? await listProjects(session.user.id) : null;
  return (
    <ReviewList
      signedIn={!!session}
      projects={
        projects?.map((p) => ({
          ...p,
          updatedAt: p.updatedAt.toISOString(),
        })) ?? []
      }
    />
  );
}
