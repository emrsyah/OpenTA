"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { quotaRefusal, refreshQuota } from "@/components/quota/quota";
import type { Decision } from "@/db/schema/review";
import type { ReviewView } from "@/lib/review/projects";
import { NOTE_SKIPPED, NOTE_UNREADABLE, SLOTS } from "@/lib/review/shared";

/** "limited": the daily screening quota stopped it (see `screenNote`). */
export type ScreenState = "idle" | "running" | "failed" | "limited" | "done";

interface LocalDecision {
  decision: Decision;
  note: string | null;
  confirmedAt?: number;
}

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
  const [screenNote, setScreenNote] = useState<string | null>(null);
  const alive = useRef(true);
  // Decisions the server may not show yet: in flight (no `confirmedAt`), or confirmed
  // after a reload had already asked for the project.
  const local = useRef(new Map<number, LocalDecision>());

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
        const startedAt = performance.now();
        const res = await fetch(`/api/review/${initial.id}`, {
          cache: "no-store",
        });
        if (res.ok && alive.current) {
          let next = (await res.json()) as ReviewView;
          for (const [id, d] of local.current) {
            if (d.confirmedAt !== undefined && d.confirmedAt < startedAt) {
              local.current.delete(id); // this response already has it
            } else next = setItem(next, id, d);
          }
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

    // Set by the first lane the daily quota refuses; the others stop at their next batch.
    let limit: string | null = null;

    // One lane: batches of its own ranks until it has none left.
    const lane = async (
      slot: number,
    ): Promise<"done" | "failed" | "limited" | "stopped"> => {
      let failures = 0;
      while (!ctrl.signal.aborted) {
        if (limit) return "limited";
        try {
          const res = await fetch(
            `/api/review/${initial.id}/screen?slot=${slot}`,
            {
              method: "POST",
              signal: ctrl.signal,
            },
          );
          const refused = await quotaRefusal(res);
          if (refused) {
            limit = refused;
            return "limited";
          }
          if (!res.ok) throw new Error(String(res.status));
          const { checked } = (await res.json()) as { checked: number };
          failures = 0;
          if (checked === 0) return "done";
          void reload();
          refreshQuota();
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
        setScreenNote(limit);
        setScreen(
          ends.includes("limited")
            ? "limited"
            : ends.includes("failed")
              ? "failed"
              : "done",
        );
      },
    );
    return () => {
      alive.current = false;
      ctrl.abort();
    };
  }, [screen, initial.id, reload]);

  /**
   * Optimistic. The decision wins over any reload that asked for the project before the
   * server confirmed it. A refusal puts back the previous decision, unless a later
   * decision on the same paper has taken over meanwhile.
   */
  const decide = useCallback(
    async (catalogId: number, decision: Decision, note: string | null) => {
      const prev = review.items.find((i) => i.paper.id === catalogId);
      if (!prev) return false;
      const mine: LocalDecision = { decision, note };
      local.current.set(catalogId, mine);
      setReview((r) => setItem(r, catalogId, mine));
      const res = await fetch(`/api/review/${initial.id}/papers/${catalogId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, note }),
      }).catch(() => null);
      const latest = local.current.get(catalogId) === mine;
      if (!res?.ok) {
        if (latest) {
          local.current.delete(catalogId);
          setReview((r) =>
            setItem(r, catalogId, { decision: prev.decision, note: prev.note }),
          );
        }
        return false;
      }
      mine.confirmedAt = performance.now();
      return true;
    },
    [review.items, initial.id],
  );

  return {
    review,
    screen,
    screenNote,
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
  // Checked, but nothing was read: an empty abstract, or one the model never answered.
  let unread = 0;
  for (const i of review.items) {
    counts[i.decision]++;
    if (!i.suggestion) unchecked++;
    else if (
      i.checks.length &&
      i.checks.every(
        (c) => c.note === NOTE_SKIPPED || c.note === NOTE_UNREADABLE,
      )
    ) {
      unread++;
    }
  }
  return { ...counts, unchecked, unread, total: review.items.length };
}
