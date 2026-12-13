import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrowseView } from "@/components/jelajah/browse-view";
import { browseCatalog } from "@/lib/research/browse";
import {
  browseHref,
  PAGE_SIZE,
  parseBrowseParams,
  type RawParams,
} from "@/lib/research/browse/params";

type Props = { searchParams: Promise<RawParams> };

export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const { q } = parseBrowseParams(await searchParams);
  return {
    title: q ? `${q} · Jelajah katalog` : "Jelajah katalog",
    description:
      "Telusuri katalog TA alumni Telkom University per jenis karya, tahun, program studi, dan pembimbing.",
  };
}

/**
 * Jelajah katalog. The URL is the state (q, jenis, dari, sampai, prodi, dosen, hal);
 * the server answers each state with one search plus one SQL statement, so the page
 * arrives rendered with its facets, insight and reasons.
 */
export default async function JelajahPage({ searchParams }: Props) {
  const state = parseBrowseParams(await searchParams);
  const data = await browseCatalog(state);
  // A page past the end (an old link, a hand-edited URL): go to the last real page.
  if (!data.items.length && data.total > 0 && state.page > 1 && !data.gap) {
    const last = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
    if (last < state.page) redirect(browseHref(state, { page: last }));
  }
  return <BrowseView data={data} />;
}
