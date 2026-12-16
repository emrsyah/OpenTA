"use client";

import { type ParseResult, Renderer } from "@openuidev/react-lang";
import { memo, useCallback, useMemo, useRef, useState } from "react";
import { analyse } from "@/lib/research/report/build";
import { unpackAnalysis } from "@/lib/research/report/genui/dataset";
import type { Report } from "@/lib/research/report/schema";
import { CitationTargets, type CitedRef } from "../citations";
import { methodIndex, type PageContext, ReportPage } from "./context";
import { reportLibrary } from "./library";

/** The first block reads as the summary card when it is headless prose on a page with data. */
function summaryOf(result: ParseResult | null): string | null {
  const blocks = result?.root?.props.blocks;
  if (!Array.isArray(blocks)) return null;
  const [first, ...rest] = blocks as Array<{
    typeName?: string;
    statementId?: string;
    props?: Record<string, unknown>;
  } | null>;
  if (first?.typeName !== "Text" || first.props?.heading) return null;
  const hasData = rest.some(
    (b) => b && b.typeName !== "Text" && b.typeName !== "Note",
  );
  return hasData ? (first.statementId ?? null) : null;
}

/**
 * A generated answer page: the model's OpenUI Lang program rendered with the report
 * library, every block reading its numbers from the paper set in this browser.
 */
export const GeneratedPage = memo(function GeneratedPage({
  report,
  program,
  papers,
  streaming,
  onAsk,
  onFill,
}: {
  report: Report;
  program: string;
  papers: Map<number, CitedRef>;
  streaming: boolean;
  onAsk: (question: string) => void;
  onFill: (text: string) => void;
}) {
  // The dataset arrives once per answer; gaps and the program change around it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: keyed on what analyse() reads
  const analysis = useMemo(
    () => unpackAnalysis(report),
    [report.dataset, report.papers, report.run],
  );
  const papersWith = useMemo(
    () => (analysis ? methodIndex(analysis) : () => new Set<number>()),
    [analysis],
  );
  const [focus, setFocus] = useState<string | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [paper, setPaper] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  // Same analyse() over the year's papers: every recount stays computed, never estimated.
  const yearAnalysis = useMemo(() => {
    if (!analysis || year === null) return null;
    const { input } = analysis;
    return analyse({
      ...input,
      papers: input.papers.filter((p) => p.year === year),
    });
  }, [analysis, year]);
  const dimmed = useCallback(
    (n: number) => {
      if (!analysis) return false;
      if (focus && !papersWith(focus).has(n)) return true;
      if (year !== null)
        return analysis.papers.find((p) => p.n === n)?.year !== year;
      return false;
    },
    [analysis, focus, year, papersWith],
  );
  const targets = useMemo(
    () => ({
      active: paper,
      has: (n: number) => !!shown(root.current, n),
      show: (n: number | null) => {
        setPaper(n);
        if (n === null) return;
        const el = shown(root.current, n);
        const reduce = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        // After the chip's card has closed and handed focus back, or that would undo it.
        requestAnimationFrame(() =>
          setTimeout(
            () =>
              el?.scrollIntoView({
                block: "center",
                behavior: reduce ? "auto" : "smooth",
              }),
            0,
          ),
        );
      },
    }),
    [paper],
  );
  const [summaryId, setSummaryId] = useState<string | null>(null);
  const onParseResult = useCallback(
    (r: ParseResult | null) => setSummaryId(summaryOf(r)),
    [],
  );
  const onError = useCallback(
    (errors: Array<{ message: string; statementId?: string }>) => {
      if (process.env.NODE_ENV !== "production" && errors.length && !streaming)
        console.warn(
          "[genui]",
          errors.map((e) => e.message),
        );
    },
    [streaming],
  );

  const ctx = useMemo<PageContext | null>(
    () =>
      analysis && {
        report,
        analysis,
        papers,
        streaming,
        summaryId,
        focus,
        setFocus,
        year,
        setYear,
        yearAnalysis,
        paper,
        setPaper,
        dimmed,
        papersWith,
        onAsk,
        onFill,
      },
    [
      analysis,
      report,
      papers,
      streaming,
      summaryId,
      focus,
      year,
      yearAnalysis,
      paper,
      dimmed,
      papersWith,
      onAsk,
      onFill,
    ],
  );

  if (!ctx || !program) return null;
  return (
    <ReportPage value={ctx}>
      <CitationTargets value={targets}>
        <div ref={root} className="contents">
          <Renderer.Root
            response={program}
            library={reportLibrary}
            isStreaming={streaming}
            onParseResult={onParseResult}
            onError={onError}
            publishObservability={false}
          >
            <Renderer.Content className="flex flex-col gap-6" />
          </Renderer.Root>
        </div>
      </CitationTargets>
    </ReportPage>
  );
});

/** The paper's visible block (the table has a stacked twin for narrow widths). */
function shown(root: HTMLElement | null, n: number): Element | undefined {
  return [...(root?.querySelectorAll(`[data-paper="${n}"]`) ?? [])].find(
    (el) => el.getClientRects().length > 0,
  );
}
