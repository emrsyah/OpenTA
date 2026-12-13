/**
 * Pulls the OpenAlex topic taxonomy (CC0) into a pinned snapshot:
 *   data/openalex/topics-<date>.json
 * 4 domains → 26 fields → 252 subfields → 4,516 topics. Topic ids are fixed, but
 * names and subfield placement change (Nov 2026), so the snapshot date is the canon.
 *
 *   bun scripts/pull-openalex-topics.ts
 */
import { mkdir, writeFile } from "node:fs/promises";

const API = "https://api.openalex.org";
const PER_PAGE = 100;

interface Ref {
  id: string;
  display_name: string;
}
interface ApiTopic extends Ref {
  description: string | null;
  keywords: Array<{ display_name: string; score: number }> | null;
  subfield: Ref;
  field: Ref;
  domain: Ref;
  works_count: number;
}

const shortId = (url: string) => url.split("/").pop() as string;

async function fetchPage(path: string, page: number) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(
      `${API}/${path}?per-page=${PER_PAGE}&page=${page}`,
      {
        headers: { "User-Agent": "openta-taxonomy-snapshot" },
      },
    );
    if (res.ok)
      return res.json() as Promise<{
        meta: { count: number };
        results: unknown[];
      }>;
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 1500 * attempt));
      continue;
    }
    throw new Error(`${path} page ${page}: HTTP ${res.status}`);
  }
  throw new Error(`${path} page ${page}: rate limited`);
}

async function fetchAll<T>(path: string): Promise<T[]> {
  const first = await fetchPage(path, 1);
  const pages = Math.ceil(first.meta.count / PER_PAGE);
  const out = [...first.results] as T[];
  for (let p = 2; p <= pages; p++) {
    out.push(...((await fetchPage(path, p)).results as T[]));
    await new Promise((r) => setTimeout(r, 150));
  }
  if (out.length !== first.meta.count) {
    throw new Error(`${path}: got ${out.length}, expected ${first.meta.count}`);
  }
  return out;
}

const topics = await fetchAll<ApiTopic>("topics");
const date = new Date().toISOString().slice(0, 10);

const subfields = new Map<
  string,
  { id: string; name: string; fieldId: string }
>();
const fields = new Map<
  string,
  { id: string; name: string; domainId: string }
>();
const domains = new Map<string, { id: string; name: string }>();
for (const t of topics) {
  domains.set(shortId(t.domain.id), {
    id: shortId(t.domain.id),
    name: t.domain.display_name,
  });
  fields.set(shortId(t.field.id), {
    id: shortId(t.field.id),
    name: t.field.display_name,
    domainId: shortId(t.domain.id),
  });
  subfields.set(shortId(t.subfield.id), {
    id: shortId(t.subfield.id),
    name: t.subfield.display_name,
    fieldId: shortId(t.field.id),
  });
}

const snapshot = {
  source: "https://api.openalex.org/topics",
  licence: "CC0",
  snapshotDate: date,
  counts: {
    domains: domains.size,
    fields: fields.size,
    subfields: subfields.size,
    topics: topics.length,
  },
  domains: [...domains.values()],
  fields: [...fields.values()],
  subfields: [...subfields.values()],
  topics: topics.map((t) => ({
    id: shortId(t.id),
    name: t.display_name,
    subfieldId: shortId(t.subfield.id),
    description: t.description,
    keywords: (t.keywords ?? []).map((k) => k.display_name).slice(0, 10),
  })),
};

await mkdir("data/openalex", { recursive: true });
const file = `data/openalex/topics-${date}.json`;
await writeFile(file, JSON.stringify(snapshot));
console.log(file, snapshot.counts);
