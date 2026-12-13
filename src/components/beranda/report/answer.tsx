"use client";

import { memo, type ReactNode, useEffect, useMemo, useState } from "react";
import { Streamdown } from "streamdown";
import {
  ArrowBendDownRightIcon,
  CaretDownIcon,
  CheckCircleIcon,
  CheckIcon,
  CopyIcon,
  PencilSimpleLineIcon,
  XCircleIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import type { Turn } from "@/hooks/use-research-thread";
import { reportBlocksFor } from "@/lib/research/answer-options";
import type {
  LayoutBlock,
  Report,
  ResearchStep,
} from "@/lib/research/report/schema";
import { cn } from "@/lib/utils";
import {
  ComparisonTable,
  KeyFigures,
  MethodBars,
  MetricDotPlot,
  PaperCards,
  PaperQuote,
  ResearchGaps,
  ResearchTypesCard,
  SupervisorsCard,
  TrendColumns,
} from "./blocks";
import { type CitedRef, citeLabel, withCitations } from "./citations";
import { ReferencesRow } from "./references";

const ID = "id-ID";

export function formatDuration(ms: number): string {
  const s = Math.max(1, Math.round(ms / 1000));
  if (s < 60) return `${s} dtk`;
  const m = Math.floor(s / 60);
  return s % 60 ? `${m} mnt ${s % 60} dtk` : `${m} mnt`;
}

/** The five fixed steps of the report pipeline (src/lib/research/report/pipeline.ts). */
const REPORT_STEPS: Array<Pick<ResearchStep, "id" | "label">> = [
  { id: "plan", label: "Memahami pertanyaan" },
  { id: "search", label: "Mencari di katalog" },
  { id: "screen", label: "Menyaring yang relevan" },
  { id: "build", label: "Membaca atribut dan menghitung" },
  { id: "write", label: "Menyusun jawaban" },
];

/** Steps to show: the pipeline's fixed list (waiting ones included) or the searches as they come. */
function visibleSteps(steps: ResearchStep[]) {
  if (!steps.some((s) => s.id === "plan")) return steps;
  return REPORT_STEPS.map(
    (r) =>
      steps.find((s) => s.id === r.id) ?? {
        ...r,
        status: "waiting" as const,
        detail: null,
      },
  );
}

function StepIcon({ status }: { status: string }) {
  if (status === "done")
    return (
      <CheckCircleIcon weight="fill" className="size-4 text-success-ink" />
    );
  if (status === "failed")
    return <XCircleIcon weight="fill" className="size-4 text-danger-ink" />;
  if (status === "active") return <Spinner className="size-4 text-ink-12" />;
  return (
    <span className="mx-0.5 size-3 rounded-full border-[1.5px] border-ink-9" />
  );
}

function StepList({ steps }: { steps: ResearchStep[] }) {
  return (
    <ol className="flex flex-col gap-2.5">
      {visibleSteps(steps).map((s) => (
        <li key={s.id} className="flex items-start gap-2.5">
          <span className="grid h-5 place-content-center">
            <StepIcon status={s.status} />
          </span>
          <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
            <span
              className={cn(
                "text-body",
                s.status === "waiting" ? "text-ink-9" : "text-ink-12",
                s.status === "active" && "font-medium",
              )}
            >
              {s.label}
            </span>
            {s.detail && (
              <span className="truncate text-meta text-ink-10">{s.detail}</span>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Typical seconds per report step (measured 12 Dec 2026, DeepSeek v4.1 Flash). They only
 * shape the bar: each step gets its share, and the bar eases toward the end of that share
 * while the step runs, so it keeps moving instead of waiting for the step to finish.
 */
const STEP_SECONDS: Record<string, number> = {
  plan: 3,
  search: 4,
  screen: 6,
  build: 2,
  write: 8,
};
const REPORT_SECONDS = Object.values(STEP_SECONDS).reduce((a, b) => a + b, 0);
/** The quick path has no fixed steps: ease toward 90% over about this long. */
const QUICK_SECONDS = 15;

/**
 * Per answer (keyed by its start time): when each step was first seen running, and the
 * furthest the bar got. Outside React state so the card can remount (it moves in the tree
 * once blocks arrive) without the bar jumping back.
 */
const clocks = new Map<number, { seen: Map<string, number>; max: number }>();

function progressOf(
  steps: ResearchStep[],
  startedAt: number,
  now: number,
): number {
  let clock = clocks.get(startedAt);
  if (!clock) {
    if (clocks.size > 20) clocks.clear();
    clock = { seen: new Map(), max: 0 };
    clocks.set(startedAt, clock);
  }
  const ease = (ms: number, seconds: number) =>
    1 - Math.exp(-ms / (seconds * 1000 * 0.7));
  let p: number;
  // Every question starts in the report pipeline; a chat turn leaves it with search
  // steps of its own and no plan step.
  const report = steps.some((s) => s.id === "plan") || !steps.length;
  if (report) {
    p = 0;
    for (const r of REPORT_STEPS) {
      const share = STEP_SECONDS[r.id] / REPORT_SECONDS;
      if (steps.find((s) => s.id === r.id)?.status === "done") {
        p += share;
        continue;
      }
      // The first step not done is the running one (planning runs from the start).
      if (!clock.seen.has(r.id))
        clock.seen.set(r.id, r.id === "plan" ? startedAt : now);
      const since = clock.seen.get(r.id) ?? now;
      p += share * 0.92 * ease(now - since, STEP_SECONDS[r.id]);
      break;
    }
  } else {
    p = 0.9 * ease(now - startedAt, QUICK_SECONDS);
  }
  // Never backwards (e.g. a planned report handed back to the quick path).
  clock.max = Math.max(clock.max, Math.min(p, 0.98));
  return clock.max;
}

/** DESIGN.md "Langkah riset": shown while the answer is being prepared. */
function ProgressCard({
  steps,
  startedAt,
}: {
  steps: ResearchStep[];
  startedAt: number;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const shown = visibleSteps(steps);
  const progress = progressOf(steps, startedAt, now);
  return (
    <Card className="gap-3 p-4" aria-live="polite">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-body font-medium text-ink-12">Sedang menjawab</p>
        <p className="text-meta text-ink-10 tabular-nums">
          {formatDuration(Math.max(1000, now - startedAt))}
        </p>
      </div>
      <div
        className="h-1 overflow-hidden rounded-full bg-viz-track"
        role="progressbar"
        aria-label="Kemajuan jawaban"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
      >
        {/* Ticks every 250ms; a linear 250ms transition joins them into one motion. */}
        <div
          className="h-full origin-left rounded-full bg-ink-12 motion-safe:transition-transform motion-safe:duration-250 motion-safe:ease-linear"
          style={{ transform: `scaleX(${Math.max(0.03, progress)})` }}
        />
      </div>
      {shown.length > 0 && <StepList steps={steps} />}
    </Card>
  );
}

/** DESIGN.md "Ringkasan proses": one line above a finished answer, steps behind a toggle. */
function RunSummary({ turn }: { turn: Turn }) {
  const [open, setOpen] = useState(false);
  const r = turn.report?.run;
  const parts =
    turn.status === "stopped"
      ? ["Dihentikan"]
      : [
          r?.depth === "mendalam" ? "Riset mendalam selesai" : "Selesai",
          r
            ? `${r.relevant.toLocaleString(ID)} paper relevan dari ${r.found.toLocaleString(ID)} ditemukan`
            : turn.sources.length
              ? `${turn.sources.length} paper dibaca`
              : null,
          turn.durationMs ? formatDuration(turn.durationMs) : null,
        ].filter(Boolean);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        {turn.status === "stopped" ? (
          <XCircleIcon weight="fill" className="size-4 shrink-0 text-ink-9" />
        ) : (
          <CheckCircleIcon
            weight="fill"
            className="size-4 shrink-0 text-success-ink"
          />
        )}
        <p className="min-w-0 flex-1 text-meta text-ink-10">
          <span className="font-medium text-ink-12">{parts[0]}</span>
          {parts.slice(1).map((p) => ` · ${p}`)}
        </p>
        {turn.steps.length > 0 && (
          <Button
            variant="ghost"
            size="xs"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            Lihat langkah
            <CaretDownIcon
              className={cn(
                "transition-transform duration-150 ease-snappy",
                open && "rotate-180",
              )}
            />
          </Button>
        )}
      </div>
      {open && (
        <div className="rounded-lg bg-well p-4">
          <StepList steps={turn.steps} />
          {r?.queries.length ? (
            <p className="mt-3 text-meta text-ink-10">
              Kueri: {r.queries.map((q) => `“${q}”`).join(", ")}
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}

/** DESIGN.md "Jawaban gagal": a danger-tint block in place of the answer, never a toast. */
function FailedAnswer({
  message,
  limited = false,
  onRetry,
}: {
  message: string | null;
  /** Refused by the daily AI quota: not an error, so warning, and the reason as given. */
  limited?: boolean;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-start gap-1.5 rounded-lg p-4",
        limited ? "bg-warning-tint" : "bg-danger-tint",
      )}
    >
      <p
        className={cn(
          "text-body font-medium",
          limited ? "text-warning-ink" : "text-danger-ink",
        )}
      >
        {limited
          ? "Belum bisa dijawab sekarang"
          : "Jawaban berhenti di tengah jalan"}
      </p>
      <p className="text-meta text-ink-11">
        {limited
          ? message
          : `${message ?? "Koneksi ke katalog atau model terputus."} Pertanyaanmu tetap tersimpan.`}
      </p>
      <Button
        variant="secondary"
        size="xs"
        className="mt-1.5"
        onClick={onRetry}
      >
        Coba lagi
      </Button>
    </div>
  );
}

// ── Prose ────────────────────────────────────────────────────────────

type MdProps = { children?: ReactNode };

function proseComponents(papers: Map<number, CitedRef>) {
  const cite = (c: ReactNode) => withCitations(c, papers);
  return {
    h1: ({ children }: MdProps) => (
      <h2 className="mt-6 text-section font-medium text-ink-12">{children}</h2>
    ),
    h2: ({ children }: MdProps) => (
      <h3 className="mt-6 mb-2 text-card-title font-medium text-ink-12 first:mt-0">
        {children}
      </h3>
    ),
    h3: ({ children }: MdProps) => (
      <h4 className="mt-4 mb-1 text-row font-medium text-ink-12">{children}</h4>
    ),
    p: ({ children }: MdProps) => (
      <p className="my-3 text-read text-ink-11 first:mt-0 last:mb-0">
        {cite(children)}
      </p>
    ),
    li: ({ children }: MdProps) => (
      <li className="text-read text-ink-11">{cite(children)}</li>
    ),
    ul: ({ children }: MdProps) => (
      <ul className="my-3 flex list-disc flex-col gap-1 pl-5 marker:text-ink-9">
        {children}
      </ul>
    ),
    ol: ({ children }: MdProps) => (
      <ol className="my-3 flex list-decimal flex-col gap-1 pl-5 marker:text-ink-10">
        {children}
      </ol>
    ),
    strong: ({ children }: MdProps) => (
      <span className="font-medium text-ink-12">{children}</span>
    ),
    td: ({ children }: MdProps) => (
      <td className="border-b-[0.5px] border-line px-3 py-2 align-top text-meta text-ink-11">
        {cite(children)}
      </td>
    ),
    th: ({ children }: MdProps) => (
      <th className="border-b-[0.5px] border-line px-3 py-2 text-left text-meta font-medium text-ink-12">
        {children}
      </th>
    ),
  };
}

const Prose = memo(function Prose({
  text,
  papers,
  streaming,
}: {
  text: string;
  papers: Map<number, CitedRef>;
  streaming: boolean;
}) {
  const components = useMemo(() => proseComponents(papers), [papers]);
  return (
    <Streamdown
      className="min-w-0 [&>*:first-child]:mt-0"
      components={components}
      isAnimating={streaming}
      controls={false}
    >
      {text}
    </Streamdown>
  );
});

/** "# headline", the summary before the first "##", and the sections after it. */
export function splitAnswer(text: string) {
  const trimmed = text.replace(/^\s+/, "");
  const head = /^#\s+([^\n]*)\n?/.exec(trimmed);
  const rest = head ? trimmed.slice(head[0].length) : trimmed;
  const cut = rest.search(/^##\s/m);
  return {
    headline: head?.[1].trim() || null,
    // The card is titled "Ringkasan"; drop the label if the model wrote one anyway.
    summary: (cut === -1 ? rest : rest.slice(0, cut))
      .trim()
      .replace(/^(?:\*\*)?ringkasan:?(?:\*\*)?:?\s*/i, ""),
    body: cut === -1 ? "" : rest.slice(cut),
  };
}

function plainText(text: string, papers: Map<number, CitedRef>) {
  // Same rule as the chips: unknown numbers are dropped, never copied as "[19]".
  return text.replace(/\s*\[(\d+(?:\s*,\s*\d+)*)\]/g, (_, nums: string) => {
    const labels = nums
      .split(",")
      .map((n) => papers.get(Number(n.trim())))
      .filter((p): p is CitedRef => !!p)
      .map(citeLabel);
    return labels.length ? ` (${labels.join("; ")})` : "";
  });
}

function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 1600);
    return () => clearTimeout(t);
  }, [state]);
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => {
        setState("done");
        navigator.clipboard.writeText(text).catch(() => setState("failed"));
      }}
    >
      {state === "done" ? <CheckIcon /> : <CopyIcon />}
      {state === "failed"
        ? "Gagal menyalin"
        : state === "done"
          ? "Tersalin"
          : "Salin"}
    </Button>
  );
}

// ── Answer ───────────────────────────────────────────────────────────

function papersOf(turn: Turn): Map<number, CitedRef> {
  if (turn.report) return new Map(turn.report.papers.map((p) => [p.n, p]));
  return new Map(
    turn.sources.map((s) => [
      s.citation_number,
      {
        n: s.citation_number,
        // Source ids are "catalog_123"; the number is the catalog id (lets the panel save it).
        id: Number(/(\d+)$/.exec(s.id)?.[1]) || undefined,
        title: s.title,
        authors: s.authors,
        year: s.year || null,
        abstract: s.abstract || null,
        supervisors: s.supervisors,
      },
    ]),
  );
}

/**
 * The papers an answer's [N] markers refer to: its own, or, for an answer written from the
 * previous one without searching, that answer's. Shared by the chips and the reference panel.
 */
export function answerPapers(
  turn: Turn,
  earlier?: Turn,
): Map<number, CitedRef> {
  const own = papersOf(turn);
  if (own.size || !earlier || turn.status === "streaming") return own;
  return papersOf(earlier);
}

export const Answer = memo(function Answer({
  turn,
  earlier,
  isLast,
  onRetry,
  onAsk,
  onFill,
  onOpenReferences,
}: {
  turn: Turn;
  /** The previous answer with papers: an answer written from it without searching cites its numbers. */
  earlier?: Turn;
  isLast: boolean;
  onOpenReferences: (turnId: string) => void;
  onRetry: (turnId: string) => void;
  onAsk: (question: string, format?: "bab2") => void;
  onFill: (text: string) => void;
}) {
  const report = turn.report;
  const startedAt = turn.startedAt;
  // Papers only change when the report or sources do, not per token.
  // biome-ignore lint/correctness/useExhaustiveDependencies: keyed on the inputs answerPapers reads
  const papers = useMemo(
    () => answerPapers(turn, earlier),
    [turn.report, turn.sources, turn.status, earlier],
  );
  const streaming = turn.status === "streaming";
  const composed = report?.layout ?? null;
  const blocks: "all" | "table" | "none" =
    report && !composed ? reportBlocksFor(report.run.format) : "none";
  const reportLayout = !!report && blocks !== "none";

  if (turn.status === "failed" && !turn.text) {
    return (
      <div className="flex flex-col gap-4">
        {turn.steps.length > 0 && (
          <div className="rounded-lg bg-well p-4">
            <StepList steps={turn.steps} />
          </div>
        )}
        <FailedAnswer
          message={turn.error}
          limited={turn.limited}
          onRetry={() => onRetry(turn.id)}
        />
      </div>
    );
  }

  if (streaming && !turn.text && !report) {
    return <ProgressCard steps={turn.steps} startedAt={startedAt} />;
  }

  if (composed && report) {
    return (
      <div className="flex flex-col gap-6">
        {streaming ? (
          <ProgressCard steps={turn.steps} startedAt={startedAt} />
        ) : (
          <RunSummary turn={turn} />
        )}
        <ComposedLayout
          report={report}
          layout={composed}
          papers={papers}
          streaming={streaming}
          onFill={onFill}
        />
        {turn.status === "failed" && (
          <FailedAnswer
            message={turn.error}
            limited={turn.limited}
            onRetry={() => onRetry(turn.id)}
          />
        )}
        <AnswerFooter
          turn={turn}
          papers={papers}
          isLast={isLast}
          onAsk={onAsk}
          onOpenReferences={onOpenReferences}
        />
      </div>
    );
  }

  const { headline, summary, body } = reportLayout
    ? splitAnswer(turn.text)
    : { headline: null, summary: "", body: turn.text };

  return (
    <div className="flex flex-col gap-6">
      {streaming ? (
        <ProgressCard steps={turn.steps} startedAt={startedAt} />
      ) : (
        <RunSummary turn={turn} />
      )}

      {reportLayout && report && (
        <>
          {headline && (
            <h2 className="text-page font-medium text-ink-12 text-balance">
              {headline}
            </h2>
          )}
          {blocks === "all" && (
            <Card className="gap-3">
              <p className="text-row font-medium text-ink-12">Ringkasan</p>
              {summary ? (
                <Prose text={summary} papers={papers} streaming={streaming} />
              ) : (
                <div className="flex flex-col gap-2" aria-hidden>
                  {["w-full", "w-11/12", "w-2/3"].map((w) => (
                    <span
                      key={w}
                      className={cn(
                        "h-3.5 rounded-sm bg-well motion-safe:animate-pulse",
                        w,
                      )}
                    />
                  ))}
                </div>
              )}
            </Card>
          )}
          {blocks === "all" && <ReportCharts report={report} />}
          {blocks === "table" && summary && (
            <Prose text={summary} papers={papers} streaming={streaming} />
          )}
        </>
      )}

      {body && (
        <div className="flex flex-col">
          <Prose text={body} papers={papers} streaming={streaming} />
        </div>
      )}

      {reportLayout && report && (
        <ReportDetails report={report} blocks={blocks} onFill={onFill} />
      )}

      {turn.status === "failed" && (
        <FailedAnswer
          message={turn.error}
          limited={turn.limited}
          onRetry={() => onRetry(turn.id)}
        />
      )}

      <AnswerFooter
        turn={turn}
        papers={papers}
        isLast={isLast}
        onAsk={onAsk}
        onOpenReferences={onOpenReferences}
      />
    </div>
  );
});

/** Under every finished answer: its references, copy, literature-review draft, follow-up questions. */
function AnswerFooter({
  turn,
  papers,
  isLast,
  onAsk,
  onOpenReferences,
}: {
  turn: Turn;
  papers: Map<number, CitedRef>;
  isLast: boolean;
  onAsk: (question: string, format?: "bab2") => void;
  onOpenReferences: (turnId: string) => void;
}) {
  if (turn.status !== "done" || !turn.text) return null;
  const report = turn.report;
  return (
    <>
      {papers.size > 0 && (
        <ReferencesRow
          count={papers.size}
          onOpen={() => onOpenReferences(turn.id)}
        />
      )}
      <div className="-ml-2.5 flex flex-wrap items-center gap-1">
        <CopyButton text={plainText(turn.text, papers)} />
        {isLast && report?.run.format !== "bab2" && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              onAsk("Susun tinjauan pustaka dari jawaban ini", "bab2")
            }
          >
            <PencilSimpleLineIcon />
            Jadikan tinjauan pustaka
          </Button>
        )}
      </div>
      {isLast && report?.followUps?.length ? (
        <FollowUps items={report.followUps} onAsk={(q) => onAsk(q)} />
      ) : null}
    </>
  );
}

/** Blocks that read well side by side when two of them follow each other. */
const HALF: ReadonlySet<LayoutBlock["type"]> = new Set([
  "methods",
  "trend",
  "supervisors",
  "research_types",
]);

/**
 * A composed answer: the headline and the blocks the model chose, in its order. Every
 * number inside a data block was resolved on the server; text blocks carry the prose.
 */
const ComposedLayout = memo(function ComposedLayout({
  report,
  layout,
  papers,
  streaming,
  onFill,
}: {
  report: Report;
  layout: LayoutBlock[];
  papers: Map<number, CitedRef>;
  streaming: boolean;
  onFill: (text: string) => void;
}) {
  const relevant = report.run.relevant;
  const byN = new Map(report.papers.map((p) => [p.n, p]));
  const hasData = layout.some((b) => b.type !== "text");

  const render = (b: LayoutBlock, i: number): ReactNode => {
    const growing = streaming && i === layout.length - 1;
    switch (b.type) {
      case "text":
        // The opening answer of a page with data reads as its summary card.
        if (i === 0 && !b.heading && hasData) {
          return (
            <Card className="gap-3">
              <p className="text-row font-medium text-ink-12">Ringkasan</p>
              <Prose text={b.markdown} papers={papers} streaming={growing} />
            </Card>
          );
        }
        return (
          <section className="flex flex-col gap-2">
            {b.heading && (
              <h3 className="text-card-title font-medium text-ink-12">
                {b.heading}
              </h3>
            )}
            <Prose text={b.markdown} papers={papers} streaming={growing} />
          </section>
        );
      case "figures":
        return <KeyFigures figures={b.items} />;
      case "methods":
        return <MethodBars methods={{ items: b.items }} />;
      case "trend":
        return <TrendColumns trend={b.trend} />;
      case "metric":
        return <MetricDotPlot metric={b.metric} />;
      case "table":
        return (
          <ComparisonTable
            table={{ metricLabel: b.metricLabel, rows: b.rows }}
            papers={report.papers}
            relevant={relevant}
            title={b.title}
            columns={b.columns}
          />
        );
      case "papers":
        return (
          <PaperCards title={b.title} items={b.items} papers={report.papers} />
        );
      case "quote":
        return <PaperQuote text={b.text} paper={byN.get(b.n)} />;
      case "supervisors":
        return <SupervisorsCard supervisors={b.items} relevant={relevant} />;
      case "research_types":
        return <ResearchTypesCard types={b.items} />;
      case "gaps":
        return report.gaps ? (
          <ResearchGaps
            gaps={report.gaps}
            relevant={relevant}
            onExplore={onFill}
          />
        ) : null;
    }
  };

  // Pair two half-width blocks that follow each other.
  const rows: Array<{ key: string; nodes: ReactNode[] }> = [];
  for (let i = 0; i < layout.length; i++) {
    const b = layout[i];
    const next = layout[i + 1];
    if (HALF.has(b.type) && next && HALF.has(next.type)) {
      rows.push({
        key: `${i}-${b.type}+${next.type}`,
        nodes: [render(b, i), render(next, i + 1)],
      });
      i++;
    } else {
      rows.push({ key: `${i}-${b.type}`, nodes: [render(b, i)] });
    }
  }

  return (
    <>
      {report.headline && (
        <h2 className="text-page font-medium text-ink-12 text-balance">
          {report.headline}
        </h2>
      )}
      {rows.map((r) =>
        r.nodes.length === 2 ? (
          <div key={r.key} className="grid gap-4 md:grid-cols-2">
            {r.nodes}
          </div>
        ) : (
          <div key={r.key} className="contents">
            {r.nodes}
          </div>
        ),
      )}
    </>
  );
});

const ReportCharts = memo(function ReportCharts({
  report,
}: {
  report: Report;
}) {
  const pair = [report.methods, report.trend].filter(Boolean).length;
  return (
    <>
      <KeyFigures figures={report.figures} />
      {pair > 0 && (
        <div className={cn("grid gap-4", pair === 2 && "md:grid-cols-2")}>
          {report.methods && <MethodBars methods={report.methods} />}
          {report.trend && <TrendColumns trend={report.trend} />}
        </div>
      )}
      {report.metric && <MetricDotPlot metric={report.metric} />}
    </>
  );
});

const ReportDetails = memo(function ReportDetails({
  report,
  blocks,
  onFill,
}: {
  report: Report;
  blocks: "all" | "table";
  onFill: (text: string) => void;
}) {
  const relevant = report.run.relevant;
  const people = [report.supervisors, report.researchTypes].filter(
    Boolean,
  ).length;
  return (
    <>
      {report.table && (
        <ComparisonTable
          table={report.table}
          papers={report.papers}
          relevant={relevant}
        />
      )}
      {blocks === "all" && people > 0 && (
        <div className={cn("grid gap-4", people === 2 && "md:grid-cols-2")}>
          {report.supervisors && (
            <SupervisorsCard
              supervisors={report.supervisors}
              relevant={relevant}
            />
          )}
          {report.researchTypes && (
            <ResearchTypesCard types={report.researchTypes} />
          )}
        </div>
      )}
      {blocks === "all" && report.gaps && (
        <ResearchGaps
          gaps={report.gaps}
          relevant={relevant}
          onExplore={onFill}
        />
      )}
    </>
  );
});

function FollowUps({
  items,
  onAsk,
}: {
  items: string[];
  onAsk: (q: string) => void;
}) {
  return (
    <section className="flex flex-col gap-1">
      <h2 className="text-meta font-medium text-ink-10">Tanya lanjutan</h2>
      <ul className="flex flex-col">
        {items.map((q) => (
          <li key={q} className="border-b-[0.5px] border-line last:border-0">
            <button
              type="button"
              onClick={() => onAsk(q)}
              className="focus-ring flex min-h-11 w-full items-center gap-3 rounded-md px-1 py-2 text-left text-row text-ink-11 transition-colors duration-150 ease-snappy hover:text-ink-12"
            >
              <ArrowBendDownRightIcon className="size-4 shrink-0 text-ink-9" />
              {q}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
