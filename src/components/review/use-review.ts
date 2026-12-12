"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Decision } from "@/db/schema/review";
import type { ReviewView } from "@/lib/review/projects";
import { SLOTS } from "@/lib/review/shared";

export type ScreenState = "idle" | "running" | "failed" | "done";

/**
 * The project as the workspace sees it, plus the screening loop: while the workspace is
 * open and candidates are unchecked, it asks the server to check the next batch, one
 * request at a time, and reloads the project after each.
 */
export function useReview(initial: ReviewView) {
  const [review, setReview] = useState(initial);
  const [screen, setScreen] = useState<ScreenState>(() =>
    initial.items.some((i) => !i.suggestion) ? "running" : "done",
  );
  const alive = useRef(true);
  const inFlight = useRef(
    new Map<number, { decision: Decision; note: string | null }>(),
  );

  // Lanes finish batches close together: one reload at a time, and one more after it
  // when another batch finished meanwhile.
  const reloading = useRef<Promise<void> | null>(null);
  const again = useRef(false);
  const reload = useCallback(async (): Promise<void> => {
    if (reloading.current) {
      again.current = true;
      return reloading.current;
    }
    reloading.current = (async () => {
      do {
        again.current = false;
        const res = await fetch(`/api/review/${initial.id}`, {
          cache: "no-store",
        });
        if (res.ok && alive.current) {
          let next = (await res.json()) as ReviewView;
          for (const [id, d] of inFlight.current) next = setItem(next, id, d);
          setReview(next);
        }
      } while (again.current && alive.current);
    })().finally(() => {
      reloading.current = null;
    });
    return reloading.current;
  }, [initial.id]);

  useEffect(() => {
    alive.current = true;
    if (screen !== "running") return;
    const ctrl = new AbortController();

    // One lane: batches of its own ranks until it has none left.
    const lane = async (
      slot: number,
    ): Promise<"done" | "failed" | "stopped"> => {
      let failures = 0;
      while (!ctrl.signal.aborted) {
        try {
          const res = await fetch(
            `/api/review/${initial.id}/screen?slot=${slot}`,
            {
              method: "POST",
              signal: ctrl.signal,
            },
          );
          if (!res.ok) throw new Error(String(res.status));
          const { checked } = (await res.json()) as { checked: number };
          failures = 0;
          if (checked === 0) return "done";
          void reload();
        } catch {
          if (ctrl.signal.aborted) return "stopped";
          // One retry after a pause; a second failure in a row stops this lane.
          if (++failures >= 2) return "failed";
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
      return "stopped";
    };

    void Promise.all(Array.from({ length: SLOTS }, (_, i) => lane(i))).then(
      async (ends) => {
        if (ctrl.signal.aborted) return;
        await reload();
        setScreen(ends.includes("failed") ? "failed" : "done");
      },
    );
    return () => {
      alive.current = false;
      ctrl.abort();
    };
  }, [screen, initial.id, reload]);

  /**
   * Optimistic. Until the server confirms, the decision also wins over any reload that
   * lands meanwhile; a refusal puts back only this paper's previous decision.
   */
  const decide = useCallback(
    async (catalogId: number, decision: Decision, note: string | null) => {
      const prev = review.items.find((i) => i.paper.id === catalogId);
      if (!prev) return false;
      const mine = { decision, note };
      inFlight.current.set(catalogId, mine);
      setReview((r) => setItem(r, catalogId, mine));
      const res = await fetch(`/api/review/${initial.id}/papers/${catalogId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, note }),
      }).catch(() => null);
      // A later decision on the same paper owns the slot now.
      if (inFlight.current.get(catalogId) === mine)
        inFlight.current.delete(catalogId);
      if (!res?.ok) {
        setReview((r) =>
          setItem(r, catalogId, { decision: prev.decision, note: prev.note }),
        );
        return false;
      }
      return true;
    },
    [review.items, initial.id],
  );

  return {
    review,
    screen,
    retryScreen: () => setScreen("running"),
    decide,
  };
}

function setItem(
  r: ReviewView,
  catalogId: number,
  d: { decision: Decision; note: string | null },
): ReviewView {
  return {
    ...r,
    updatedAt: new Date().toISOString(),
    items: r.items.map((i) =>
      i.paper.id === catalogId
        ? {
            ...i,
            decision: d.decision,
            note: d.note,
            decidedAt:
              d.decision === "pending"
                ? null
                : (i.decidedAt ?? new Date().toISOString()),
          }
        : i,
    ),
  };
}

export function countsOf(review: ReviewView) {
  const counts: Record<Decision, number> = {
    pending: 0,
    include: 0,
    maybe: 0,
    exclude: 0,
  };
  let unchecked = 0;
  for (const i of review.items) {
    counts[i.decision]++;
    if (!i.suggestion) unchecked++;
  }
  return { ...counts, unchecked, total: review.items.length };
}
