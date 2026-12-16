"use client";

/**
 * One Beranda conversation: the turns on screen and the stream that fills the last one.
 * Reads the NDJSON events of /api/chat/ai (src/lib/ai/agent.ts). Tokens are batched to one
 * state update per animation frame, so a long answer does not re-render per token.
 */
import { nanoid } from "nanoid";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatFilters } from "@/components/chat/chat-filter-types";
import { quotaRefusal, refreshQuota } from "@/components/quota/quota";
import { isFormat } from "@/lib/research/answer-options";
import {
  parseReport,
  type Report,
  type ReportExtra,
  type ResearchStep,
} from "@/lib/research/report/schema";

/** A question the daily AI quota refused; its message is the server's. */
class QuotaError extends Error {}

export interface ThreadSource {
  id: string;
  title: string;
  authors: string[];
  abstract: string;
  year: number;
  citation_number: number;
  supervisors?: string[];
}

export type AnswerStatus = "streaming" | "done" | "failed" | "stopped";

export interface Turn {
  id: string;
  question: string;
  /** Options the question was sent with (kept so "Coba lagi" repeats it exactly). */
  filters: ChatFilters;
  status: AnswerStatus;
  text: string;
  sources: ThreadSource[];
  report: Report | null;
  steps: ResearchStep[];
  error: string | null;
  /** Refused by the daily AI quota (the error says why), not a broken answer. */
  limited?: boolean;
  durationMs: number | null;
  startedAt: number;
  /** The generated page while it streams: the model's program and the server's patches. */
  ui?: { raw: string; patches: string[] };
}

/** A stored message as the server page passes it in. */
export interface StoredTurn {
  question: string;
  answer: string;
  sources: ThreadSource[] | null;
  report: unknown;
}

export function turnFromStored(m: StoredTurn): Turn {
  const report = parseReport(m.report);
  return {
    id: nanoid(),
    question: m.question,
    // Only report turns record how they were asked; quick answers fall back to defaults.
    filters: report
      ? {
          depth: report.run.depth,
          format: isFormat(report.run.format) ? report.run.format : undefined,
        }
      : {},
    status: "done",
    text: m.answer,
    sources: m.sources ?? [],
    report,
    steps: [],
    error: null,
    durationMs: report?.run.durationMs ?? null,
    startedAt: 0,
  };
}

function upsertStep(steps: ResearchStep[], step: ResearchStep): ResearchStep[] {
  const i = steps.findIndex((s) => s.id === step.id);
  if (i === -1) return [...steps, step];
  const next = [...steps];
  next[i] = step;
  return next;
}

const SEARCH_STEP = "Mencari di katalog";

export function useResearchThread({
  conversationId,
  initialTurns,
  onTitle,
  onFirstAnswer,
}: {
  conversationId: string;
  initialTurns: Turn[];
  onTitle?: (title: string) => void;
  onFirstAnswer?: () => void;
}) {
  const [turns, setTurns] = useState<Turn[]>(initialTurns);
  const turnsRef = useRef(turns);
  turnsRef.current = turns;
  const abortRef = useRef<AbortController | null>(null);
  const callbacks = useRef({ onTitle, onFirstAnswer });
  callbacks.current = { onTitle, onFirstAnswer };

  // Abort on a real unmount only. Strict Mode (dev) unmounts and remounts at once; aborting
  // then would cancel the first question, which the thread sends exactly once.
  const unmountTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  useEffect(() => {
    clearTimeout(unmountTimer.current);
    return () => {
      unmountTimer.current = setTimeout(() => abortRef.current?.abort(), 0);
    };
  }, []);

  const busy = turns.at(-1)?.status === "streaming";

  const run = useCallback(
    async (question: string, filters: ChatFilters, replaceId?: string) => {
      const id = replaceId ?? nanoid();
      // History sent to the server: finished turns only, oldest first.
      const history = turnsRef.current
        .filter((t) => t.id !== id && t.status === "done" && t.text)
        .slice(-4)
        .flatMap((t) => [
          { role: "user" as const, content: t.question },
          { role: "assistant" as const, content: t.text },
        ]);
      const fresh: Turn = {
        id,
        question,
        filters,
        status: "streaming",
        text: "",
        sources: [],
        report: null,
        steps: [],
        error: null,
        durationMs: null,
        startedAt: Date.now(),
      };
      setTurns((prev) =>
        replaceId
          ? prev.map((t) => (t.id === replaceId ? fresh : t))
          : [...prev, fresh],
      );

      const update = (fn: (t: Turn) => Turn) =>
        setTurns((prev) => prev.map((t) => (t.id === id ? fn(t) : t)));

      // Token batching: collect, flush once per frame.
      let pending = "";
      let frame = 0;
      const flush = () => {
        frame = 0;
        if (!pending) return;
        const chunk = pending;
        pending = "";
        update((t) => ({ ...t, text: t.text + chunk }));
      };

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch("/api/chat/ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            conversationId,
            filters,
            messages: [
              ...history.map((m, i) => ({ id: String(i), ...m })),
              { id, role: "user", content: question },
            ],
          }),
        });
        if (res.status === 401) throw new Error("Masuk dulu untuk bertanya.");
        const refused = await quotaRefusal(res);
        if (refused) throw new QuotaError(refused);
        if (!res.ok || !res.body)
          throw new Error(`Permintaan gagal (${res.status}).`);
        refreshQuota();

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let finished = false;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.trim()) continue;
            let event: Record<string, unknown>;
            try {
              event = JSON.parse(line);
            } catch {
              continue;
            }
            switch (event.type) {
              case "answer_token":
                pending += String(event.content ?? "");
                frame ||= requestAnimationFrame(flush);
                break;
              case "research_step":
                update((t) => ({
                  ...t,
                  steps: upsertStep(t.steps, event.step as ResearchStep),
                }));
                break;
              case "report":
                update((t) => ({ ...t, report: parseReport(event.report) }));
                break;
              case "report_layout": {
                const layout = event.layout as Report["layout"];
                const headline = (event.headline as string | null) ?? null;
                update((t) =>
                  t.report
                    ? { ...t, report: { ...t.report, layout, headline } }
                    : t,
                );
                break;
              }
              case "report_text": {
                const index = Number(event.index);
                const markdown = String(event.markdown ?? "");
                update((t) => {
                  const layout = t.report?.layout;
                  const block = layout?.[index];
                  if (!t.report || !layout || block?.type !== "text") return t;
                  const next = [...layout];
                  next[index] = { ...block, markdown };
                  return { ...t, report: { ...t.report, layout: next } };
                });
                break;
              }
              case "report_ui": {
                const delta = String(event.delta ?? "");
                update((t) => ({
                  ...t,
                  ui: {
                    raw: (t.ui?.raw ?? "") + delta,
                    patches: t.ui?.patches ?? [],
                  },
                }));
                break;
              }
              case "report_ui_patch": {
                const patch = String(event.patch ?? "");
                update((t) => ({
                  ...t,
                  ui: {
                    raw: t.ui?.raw ?? "",
                    patches: [...(t.ui?.patches ?? []), patch],
                  },
                }));
                break;
              }
              case "report_ui_reset":
                update((t) => ({ ...t, ui: { raw: "", patches: [] } }));
                break;
              case "report_program": {
                const program =
                  typeof event.program === "string" ? event.program : null;
                update((t) =>
                  t.report
                    ? {
                        ...t,
                        ui: undefined,
                        report: {
                          ...t.report,
                          program,
                          ...(program === null ? { dataset: null } : {}),
                        },
                      }
                    : t,
                );
                break;
              }
              case "report_extra": {
                const extra = event.extra as ReportExtra;
                update((t) =>
                  t.report ? { ...t, report: { ...t.report, ...extra } } : t,
                );
                break;
              }
              // Quick path: show its searches as steps too.
              case "tool_call_start":
                if (event.tool === "search_papers") {
                  update((t) => ({
                    ...t,
                    steps: upsertStep(t.steps, {
                      id: String(event.tool_call_id),
                      label: SEARCH_STEP,
                      status: "active",
                      detail: null,
                    }),
                  }));
                }
                break;
              case "search_result":
                update((t) => ({
                  ...t,
                  steps: upsertStep(t.steps, {
                    id: String(event.tool_call_id),
                    label: SEARCH_STEP,
                    status: "done",
                    detail: `${Number(event.paper_count) || 0} paper · “${String(event.query ?? "")}”`,
                  }),
                }));
                break;
              case "done": {
                if (frame) cancelAnimationFrame(frame);
                flush();
                const report = parseReport(event.report);
                update((t) => ({
                  ...t,
                  text: String(event.content ?? t.text),
                  sources: (event.sources as ThreadSource[]) ?? [],
                  report: report ?? t.report,
                  durationMs: Number(event.duration_ms) || null,
                  status: "done",
                }));
                finished = true;
                callbacks.current.onFirstAnswer?.();
                break;
              }
              case "title":
                callbacks.current.onTitle?.(String(event.content ?? ""));
                break;
              case "error":
                throw new Error(String(event.content ?? "Jawaban berhenti."));
            }
          }
        }
        if (!finished)
          throw new Error("Sambungan terputus sebelum jawaban selesai.");
      } catch (error) {
        if (frame) cancelAnimationFrame(frame);
        flush();
        if (controller.signal.aborted) {
          update((t) => ({ ...t, status: "stopped" }));
          return;
        }
        console.error("[thread]", error);
        update((t) => ({
          ...t,
          status: "failed",
          error: error instanceof Error ? error.message : String(error),
          limited: error instanceof QuotaError,
          steps: t.steps.map((s) =>
            s.status === "active" ? { ...s, status: "failed" } : s,
          ),
        }));
      }
    },
    [conversationId],
  );

  const ask = useCallback(
    (question: string, filters: ChatFilters) => {
      if (!question.trim() || turnsRef.current.at(-1)?.status === "streaming")
        return;
      void run(question.trim(), filters);
    },
    [run],
  );

  const retry = useCallback(
    (turnId: string) => {
      const turn = turnsRef.current.find((t) => t.id === turnId);
      if (turn) void run(turn.question, turn.filters, turn.id);
    },
    [run],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  return { turns, busy, ask, retry, stop };
}
