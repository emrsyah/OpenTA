import type { Metadata } from "next";
import { BrowseView } from "@/components/jelajah/browse-view";
import { browseCatalog } from "@/lib/research/browse";
import {
  parseBrowseParams,
  type RawParams,
} from "@/lib/research/browse/params";

type Props = { searchParams: Promise<RawParams> };

export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const { q } = parseBrowseParams(await searchParams);
  return { title: q ? `${q} · Jelajah · OpenTA` : "Jelajah katalog · OpenTA" };
}

/**
 * Jelajah katalog. The URL is the state (q, jenis, dari, sampai, prodi, dosen, hal);
 * the server answers each state with one search plus one SQL statement, so the page
 * arrives rendered with its facets, insight and reasons.
 */
export default async function JelajahPage({ searchParams }: Props) {
  const state = parseBrowseParams(await searchParams);
  const data = await browseCatalog(state);
  return <BrowseView data={data} />;
}
