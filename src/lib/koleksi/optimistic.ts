/**
 * The change each Koleksi action makes, applied to the cached index and library before the
 * server answers (and rolled back if it fails). Mirrors src/lib/koleksi/server.ts.
 */
import type { KoleksiLibrary, KoleksiPaper, SavedIndex } from "./types";

export type Change =
  | { action: "save"; catalogIds: number[]; collectionId: number | null }
  | { action: "remove"; catalogIds: number[]; collectionId: number | null }
  | { action: "move"; catalogIds: number[]; from: number; to: number }
  | { action: "note"; catalogId: number; note: string | null }
  | { action: "rename"; collectionId: number; name: string }
  | { action: "delete"; collectionId: number };

/** New collection ids of one paper after a change; null = no longer saved. */
function nextCols(cols: number[] | null, c: Change): number[] | null {
  switch (c.action) {
    case "save":
      if (c.collectionId === null) return cols ?? [];
      return cols?.includes(c.collectionId)
        ? cols
        : [...(cols ?? []), c.collectionId];
    case "remove":
      if (cols === null) return null;
      if (c.collectionId === null) return null;
      return cols.filter((x) => x !== c.collectionId);
    case "move": {
      if (cols === null || !cols.includes(c.from)) return cols;
      const rest = cols.filter((x) => x !== c.from);
      return rest.includes(c.to) ? rest : [...rest, c.to];
    }
    case "delete":
      return cols === null ? null : cols.filter((x) => x !== c.collectionId);
    default:
      return cols;
  }
}

const touches = (c: Change, id: number) =>
  "catalogIds" in c ? c.catalogIds.includes(id) : c.action === "delete";

/** Distinct papers per collection, recounted from the saved map. */
function recount(
  collections: SavedIndex["collections"],
  saved: Record<number, number[]>,
) {
  const counts = new Map<number, number>();
  for (const cols of Object.values(saved))
    for (const c of cols) counts.set(c, (counts.get(c) ?? 0) + 1);
  return collections.map((k) => ({ ...k, count: counts.get(k.id) ?? 0 }));
}

function collectionsAfter(
  collections: SavedIndex["collections"],
  c: Change,
): SavedIndex["collections"] {
  if (c.action === "rename")
    return collections.map((k) =>
      k.id === c.collectionId ? { ...k, name: c.name } : k,
    );
  if (c.action === "delete")
    return collections.filter((k) => k.id !== c.collectionId);
  return collections;
}

export function applyToIndex(index: SavedIndex, c: Change): SavedIndex {
  const saved: Record<number, number[]> = {};
  const ids = new Set([
    ...Object.keys(index.saved).map(Number),
    ...("catalogIds" in c ? c.catalogIds : []),
  ]);
  for (const id of ids) {
    const before = index.saved[id] ?? null;
    const after = touches(c, id) ? nextCols(before, c) : before;
    if (after !== null) saved[id] = after;
  }
  return {
    saved,
    collections: recount(collectionsAfter(index.collections, c), saved),
  };
}

/**
 * Papers not yet in the library (saved from elsewhere) can't be added without their
 * details; the revalidation that follows every change brings them in.
 */
export function applyToLibrary(lib: KoleksiLibrary, c: Change): KoleksiLibrary {
  const papers: KoleksiPaper[] = [];
  for (const p of lib.papers) {
    if (c.action === "note") {
      papers.push(p.catalogId === c.catalogId ? { ...p, note: c.note } : p);
      continue;
    }
    if (!touches(c, p.catalogId)) {
      papers.push(p);
      continue;
    }
    const cols = nextCols(p.collectionIds, c);
    if (cols !== null) papers.push({ ...p, collectionIds: cols });
  }
  const saved = Object.fromEntries(
    papers.map((p) => [p.catalogId, p.collectionIds]),
  );
  return {
    ...lib,
    papers,
    collections: recount(collectionsAfter(lib.collections, c), saved),
  };
}
