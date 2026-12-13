import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { PaperDetail } from "@/components/jelajah/paper-detail";
import { TopBar } from "@/components/shell/top-bar";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { getPaperDetail, parsePaperId } from "@/lib/research/browse/paper";

/** One statement per request, shared by the metadata and the page. */
const load = cache(async (raw: string) => {
  const id = parsePaperId(raw);
  return id ? getPaperDetail(id) : null;
});

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const paper = await load((await params).id);
  if (!paper) return { title: "TA tidak ditemukan" };
  const byline = [paper.kindLabel, paper.authors.join(", "), paper.year]
    .filter(Boolean)
    .join(" · ");
  const abstract = paper.abstract?.replace(/\s+/g, " ").trim();
  return {
    title: paper.title,
    description: abstract
      ? abstract.length > 155
        ? `${abstract.slice(0, 154).trimEnd()}…`
        : abstract
      : byline,
    openGraph: { type: "article", title: paper.title, description: byline },
  };
}

export default async function PaperPage({ params }: Props) {
  const paper = await load((await params).id);
  if (!paper) notFound();
  return (
    <>
      <TopBar>
        <Breadcrumb
          items={[
            { label: "Jelajah", href: "/jelajah" },
            { label: paper.title },
          ]}
        />
      </TopBar>
      <PaperDetail paper={paper} />
    </>
  );
}
