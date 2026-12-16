"use client";

import { type ParseResult, Renderer } from "@openuidev/react-lang";
import { memo, useCallback, useMemo, useState } from "react";
import { unpackAnalysis } from "@/lib/research/report/genui/dataset";
import type { Report } from "@/lib/research/report/schema";
import type { CitedRef } from "../citations";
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
      papersWith,
      onAsk,
      onFill,
    ],
  );

  if (!ctx || !program) return null;
  return (
    <ReportPage value={ctx}>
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
    </ReportPage>
  );
});
