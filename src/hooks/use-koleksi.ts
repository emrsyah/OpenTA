"use client";

import useSWR, { mutate } from "swr";
import { authClient } from "@/lib/auth/client";
import {
  applyToIndex,
  applyToLibrary,
  type Change,
} from "@/lib/koleksi/optimistic";
import type {
  KoleksiCollection,
  KoleksiLibrary,
  SavedIndex,
  SuggestedPaper,
} from "@/lib/koleksi/types";

export const INDEX_KEY = "/api/koleksi/saved";
export const LIBRARY_KEY = "/api/koleksi";
const SUGGEST_PREFIX = "/api/koleksi/suggestions";

async function fetcher<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function useSignedIn() {
  const { data, isPending } = authClient.useSession();
  return { signedIn: !isPending && !!data?.user, pending: isPending };
}

/** Collections + which papers are saved where. One fetch shared by every Simpan control. */
export function useSavedIndex() {
  const { signedIn, pending } = useSignedIn();
  const swr = useSWR<SavedIndex>(signedIn ? INDEX_KEY : null, fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 10_000,
  });
  return { ...swr, signedIn, authPending: pending };
}

/** Everything /koleksi shows. */
export function useLibrary() {
  const { signedIn, pending } = useSignedIn();
  const swr = useSWR<KoleksiLibrary>(signedIn ? LIBRARY_KEY : null, fetcher, {
    revalidateOnFocus: false,
    keepPreviousData: true,
  });
  return { ...swr, signedIn, authPending: pending };
}

export function useSuggestions(
  kind: "similar" | "starters",
  collectionId: number | null,
  enabled: boolean,
) {
  const key = enabled
    ? `${SUGGEST_PREFIX}?kind=${kind}${collectionId !== null ? `&collection=${collectionId}` : ""}`
    : null;
  return useSWR<{ papers: SuggestedPaper[] }>(key, fetcher, {
    revalidateOnFocus: false,
    keepPreviousData: true,
  });
}

// Filter only: revalidates in place (keeps the current list on screen meanwhile).
const refreshSuggestions = () =>
  mutate((key) => typeof key === "string" && key.startsWith(SUGGEST_PREFIX));

/**
 * Apply a change to both caches now, send it, then revalidate. On failure both caches
 * roll back and the promise rejects (the caller says so in the UI).
 */
async function commit(change: Change, request: () => Promise<unknown>) {
  // populateCache is off: the response is never written to the cache, so its type is moot.
  const done = request().then(() => undefined as never);
  const opts = {
    rollbackOnError: true,
    populateCache: false,
    revalidate: true,
  };
  await Promise.all([
    mutate<SavedIndex>(INDEX_KEY, done, {
      ...opts,
      optimisticData: (cur) =>
        cur ? applyToIndex(cur, change) : (cur as unknown as SavedIndex),
    }),
    mutate<KoleksiLibrary>(LIBRARY_KEY, done, {
      ...opts,
      optimisticData: (cur) =>
        cur ? applyToLibrary(cur, change) : (cur as unknown as KoleksiLibrary),
    }),
  ]);
  if (change.action !== "note" && change.action !== "rename")
    void refreshSuggestions();
}

const PAPERS = "/api/koleksi/papers";

export const koleksi = {
  save(catalogIds: number[], collectionId: number | null) {
    const change: Change = { action: "save", catalogIds, collectionId };
    return commit(change, () => send(PAPERS, "POST", change));
  },
  remove(catalogIds: number[], collectionId: number | null) {
    const change: Change = { action: "remove", catalogIds, collectionId };
    return commit(change, () => send(PAPERS, "POST", change));
  },
  move(catalogIds: number[], from: number, to: number) {
    const change: Change = { action: "move", catalogIds, from, to };
    return commit(change, () => send(PAPERS, "POST", change));
  },
  note(catalogId: number, note: string | null) {
    const change: Change = { action: "note", catalogId, note };
    return commit(change, () => send(PAPERS, "POST", change));
  },
  rename(collectionId: number, name: string) {
    return commit({ action: "rename", collectionId, name }, () =>
      send(`/api/koleksi/collections/${collectionId}`, "PATCH", { name }),
    );
  },
  deleteCollection(collectionId: number) {
    return commit({ action: "delete", collectionId }, () =>
      send(`/api/koleksi/collections/${collectionId}`, "DELETE"),
    );
  },
  /** Not optimistic: callers need the real id (to save into it right away). */
  async create(name: string): Promise<KoleksiCollection> {
    const { collection } = (await send("/api/koleksi/collections", "POST", {
      name,
    })) as { collection: KoleksiCollection };
    const add = <T extends { collections: KoleksiCollection[] }>(cur?: T) =>
      cur ? { ...cur, collections: [...cur.collections, collection] } : cur;
    await Promise.all([
      mutate<SavedIndex>(INDEX_KEY, add, { revalidate: false }),
      mutate<KoleksiLibrary>(LIBRARY_KEY, add, { revalidate: false }),
    ]);
    return collection;
  },
  async addToProject(catalogIds: number[], projectId: number) {
    const res = (await send(PAPERS, "POST", {
      action: "project",
      catalogIds,
      projectId,
    })) as { added: number };
    void mutate(LIBRARY_KEY);
    return res.added;
  },
};
