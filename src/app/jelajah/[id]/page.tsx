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
  return {
    title: paper ? `${paper.title} · OpenTA` : "TA tidak ditemukan · OpenTA",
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
