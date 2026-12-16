"use client";

import "./no-devtools";
import {
  type ComponentRenderer,
  type ComponentRenderProps,
  createLibrary,
  defineComponent,
} from "@openuidev/react-lang";
import { type ReactNode, useMemo, useState } from "react";
import {
  ArrowBendDownRightIcon,
  CaretDownIcon,
  InfoIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import type { MetricKey } from "@/lib/research/report/build";
import { type BlockSpec, resolveBlock } from "@/lib/research/report/compose";
import {
  type ComponentName,
  type Define,
  elementToSpec,
  reportComponents,
} from "@/lib/research/report/genui/catalog";
import {
  type LayoutBlock,
  type Report,
  TABLE_COLUMNS,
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
} from "../blocks";
import { citeLabel } from "../citations";
import { Prose } from "../prose";
import { usePage } from "./context";

type Props = ComponentRenderProps<Record<string, unknown>>;

// ── Shared pieces ────────────────────────────────────────────────────

/** The block's data, resolved from the paper set exactly as the server checked it. */
function useResolved<T extends LayoutBlock["type"]>(
  name: ComponentName,
  props: Record<string, unknown>,
): Extract<LayoutBlock, { type: T }> | null {
  const { analysis } = usePage();
  const key = JSON.stringify(props);
  // biome-ignore lint/correctness/useExhaustiveDependencies: props are compared by value (key)
  return useMemo(() => {
    const spec = elementToSpec({
      type: "element",
      typeName: name,
      props,
      partial: false,
    });
    if (!spec || spec.type === "text") return null;
    const r = resolveBlock(
      spec as Exclude<BlockSpec, { type: "text" }>,
      analysis,
    );
    return r.ok ? (r.block as Extract<LayoutBlock, { type: T }>) : null;
  }, [analysis, name, key]);
}

/** Holds a block's place while the model is still writing it; nothing once the page is done. */
function Pending({ kind }: { kind: "chart" | "figures" | "table" | "cards" }) {
  const { streaming } = usePage();
  if (!streaming) return null;
  return (
    <Card className="gap-4" aria-hidden>
      {kind === "figures" ? (
        <div className="grid grid-cols-2 gap-4 @xl:grid-cols-4">
          {["a", "b", "c", "d"].map((k) => (
            <div key={k} className="flex flex-col gap-2">
              <Skeleton className="h-7 w-14" />
              <Skeleton className="h-3 w-24" />
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-56" />
          </div>
          <div
            className={cn(
              "flex flex-col gap-2.5",
              kind === "table" ? "h-44" : kind === "cards" ? "h-28" : "h-36",
            )}
          >
            {["w-11/12", "w-3/4", "w-2/3", "w-1/2"].map((w) => (
              <Skeleton key={w} className={cn("h-3.5", w)} />
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

/** The model's suggested next question for a block. */
function Ask({ question }: { question: unknown }) {
  const { onAsk, streaming } = usePage();
  if (typeof question !== "string" || !question.trim() || streaming)
    return null;
  return (
    <Button
      variant="ghost"
      size="xs"
      className="-mt-2 -ml-2 self-start text-ink-11 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-300"
      onClick={() => onAsk(question)}
    >
      <ArrowBendDownRightIcon />
      {question}
    </Button>
  );
}

function WithAsk({ ask, children }: { ask: unknown; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {children}
      <Ask question={ask} />
    </div>
  );
}

/** A compact menu trigger for a card header. */
function MenuChip({ label, icon }: { label: string; icon?: ReactNode }) {
  return (
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" size="xs">
        {icon}
        {label}
        <CaretDownIcon className="text-ink-9" />
      </Button>
    </DropdownMenuTrigger>
  );
}

// ── Layout ───────────────────────────────────────────────────────────

function Page({ props, renderNode }: Props) {
  const ctx = usePage();
  const { focus, setFocus, year, setYear, paper, setPaper, report, dimmed } =
    ctx;
  const blocks = Array.isArray(props.blocks) ? props.blocks : [];
  const headline = typeof props.headline === "string" ? props.headline : "";
  const shown = report.papers.filter((p) => !dimmed(p.n)).length;
  const cited = paper === null ? undefined : ctx.papers.get(paper);
  return (
    <>
      {headline && (
        <h2 className="text-page font-medium text-ink-12 text-balance">
          {headline}
        </h2>
      )}
      {(focus || year !== null || cited) && (
        <div
          aria-live="polite"
          className="sticky top-18 z-10 -mb-2 flex flex-wrap items-center gap-2 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-150"
        >
          {focus && (
            <Highlight label="Metode" onClear={() => setFocus(null)}>
              {focus}
            </Highlight>
          )}
          {year !== null && (
            <Highlight label="Tahun" onClear={() => setYear(null)}>
              {year}
            </Highlight>
          )}
          {(focus || year !== null) && (
            <span className="text-meta text-ink-10 tabular-nums">
              {shown} dari {report.run.relevant} paper
            </span>
          )}
          {cited && (
            <Highlight label="Paper" onClear={() => setPaper(null)}>
              {citeLabel(cited)}
            </Highlight>
          )}
        </div>
      )}
      {blocks.map((b, i) => {
        const id =
          (b as { statementId?: string } | null)?.statementId ?? `block-${i}`;
        return <Reveal key={id}>{renderNode(b)}</Reveal>;
      })}
    </>
  );
}

/** One highlight in the bar under the headline, with its own ×. */
function Highlight({
  label,
  onClear,
  children,
}: {
  label: string;
  onClear: () => void;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-md bg-control-raised pr-1 pl-2.5 text-meta text-ink-10 shadow-raised">
      {label}
      <span className="font-medium text-ink-12">{children}</span>
      <button
        type="button"
        aria-label={`Hapus sorotan ${label.toLowerCase()}`}
        onClick={onClear}
        className="focus-ring relative grid size-5 place-content-center rounded-sm text-ink-10 transition-colors duration-150 ease-snappy after:absolute after:-inset-2 hover:text-ink-12"
      >
        <XIcon className="size-3" />
      </button>
    </span>
  );
}

/** Blocks enter with a short rise; reduced motion gets the crossfade only. */
function Reveal({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-300 motion-safe:ease-snappy motion-reduce:animate-in motion-reduce:fade-in-0 motion-reduce:duration-150 empty:hidden">
      {children}
    </div>
  );
}

function Row({ props, renderNode }: Props) {
  const blocks = (Array.isArray(props.blocks) ? props.blocks : []).filter(
    Boolean,
  );
  if (!blocks.length) return null;
  return (
    <div
      className={cn(
        "grid items-start gap-4",
        blocks.length > 1 && "@2xl:grid-cols-2",
      )}
    >
      {blocks.map((b, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: a row holds at most two blocks in program order
          key={i}
          className="flex min-w-0 flex-col empty:hidden"
        >
          {renderNode(b)}
        </div>
      ))}
    </div>
  );
}

// ── Prose ────────────────────────────────────────────────────────────

function Text({ props, statementId }: Props) {
  const { papers, streaming, summaryId } = usePage();
  const markdown = typeof props.markdown === "string" ? props.markdown : "";
  const heading = typeof props.heading === "string" ? props.heading : null;
  if (!markdown) return null;
  if (statementId && statementId === summaryId) {
    return (
      <Card className="gap-3">
        <p className="text-row font-medium text-ink-12">Ringkasan</p>
        <Prose text={markdown} papers={papers} streaming={streaming} />
      </Card>
    );
  }
  return (
    <section className="flex flex-col gap-2">
      {heading && (
        <h3 className="text-card-title font-medium text-ink-12">{heading}</h3>
      )}
      <Prose text={markdown} papers={papers} streaming={streaming} />
    </section>
  );
}

function Note({ props }: Props) {
  const { papers, streaming } = usePage();
  const markdown = typeof props.markdown === "string" ? props.markdown : "";
  if (!markdown) return null;
  return (
    <aside className="flex gap-3 rounded-lg bg-well p-4">
      <InfoIcon className="mt-1 size-4 shrink-0 text-ink-10" />
      <div className="min-w-0 flex-1 [&_p]:text-body">
        <Prose text={markdown} papers={papers} streaming={streaming} />
      </div>
    </aside>
  );
}

// ── Data blocks ──────────────────────────────────────────────────────

function Figures({ props }: Props) {
  const block = useResolved<"figures">("Figures", props);
  const { analysis, papers, papersWith, focus, setFocus, report } = usePage();
  if (!block) return <Pending kind="figures" />;

  /** The papers a figure counts, when it counts papers (medians are not listed). */
  const behind = (f: Report["figures"][number]) => {
    const id = analysis.figures.find(
      (x) => x.value === f.value && x.label === f.label,
    )?.id;
    if (!id) return null;
    const all = analysis.papers.map((p) => p.n);
    if (id === "relevan") return { ns: all, method: null };
    if (id.startsWith("metode:")) {
      const label = id.slice("metode:".length);
      return {
        ns: [...papersWith(label)].sort((a, b) => a - b),
        method: label,
      };
    }
    if (id === "terbaru") {
      const latest = Math.max(...analysis.papers.map((p) => p.year ?? 0));
      return {
        ns: analysis.papers
          .filter((p) => (p.year ?? 0) >= latest - 2)
          .map((p) => p.n),
        method: null,
      };
    }
    if (id === "pembimbing") {
      const name = analysis.supervisors?.[0]?.name;
      const ids = new Set(
        report.dataset?.supervisors
          .filter((s) => s.name === name)
          .map((s) => s.catalogId),
      );
      return {
        ns: analysis.papers.filter((p) => ids.has(p.id)).map((p) => p.n),
        method: null,
      };
    }
    return null;
  };

  return (
    <KeyFigures
      figures={block.items}
      detail={(f) => {
        const b = behind(f);
        if (!b?.ns.length) return null;
        const shown = b.ns.slice(0, 6);
        return (
          <div className="flex flex-col gap-3">
            <p className="text-meta font-medium text-ink-12">
              Dihitung dari {b.ns.length} paper ini
            </p>
            <ul className="flex flex-col gap-2">
              {shown.map((n) => {
                const p = papers.get(n);
                if (!p) return null;
                return (
                  <li key={n} className="flex gap-2 text-meta">
                    <span className="w-5 shrink-0 text-ink-10 tabular-nums">
                      {n}
                    </span>
                    <span className="min-w-0">
                      <span className="line-clamp-1 text-ink-12">
                        {p.title}
                      </span>
                      <span className="text-tag text-ink-10">
                        {citeLabel(p)}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
            {b.ns.length > shown.length && (
              <p className="text-tag text-ink-10">
                dan {b.ns.length - shown.length} lainnya di panel referensi
              </p>
            )}
            {b.method && (
              <Button
                variant="secondary"
                size="xs"
                className="self-start"
                onClick={() => setFocus(focus === b.method ? null : b.method)}
              >
                {focus === b.method
                  ? "Hapus sorotan"
                  : `Sorot ${b.method} di jawaban`}
              </Button>
            )}
          </div>
        );
      }}
    />
  );
}

function Methods({ props }: Props) {
  const block = useResolved<"methods">("Methods", props);
  const { focus, setFocus, year, yearAnalysis } = usePage();
  if (!block) return <Pending kind="chart" />;
  // With a year highlighted, the same methods recounted over that year's papers.
  const items = yearAnalysis
    ? block.items.map((m) => ({
        label: m.label,
        count:
          yearAnalysis.methodCounts.find(
            (c) => c.key === yearAnalysis.methodKey(m.label),
          )?.count ?? 0,
      }))
    : block.items;
  return (
    <WithAsk ask={props.ask}>
      <MethodBars
        methods={{ items }}
        description={
          yearAnalysis
            ? `Jumlah paper tahun ${year}; satu paper bisa lebih dari satu metode`
            : "Klik metode untuk menyorotnya di seluruh jawaban"
        }
        focus={focus}
        onFocus={(label) => setFocus(focus === label ? null : label)}
      />
    </WithAsk>
  );
}

function Trend({ props }: Props) {
  const block = useResolved<"trend">("Trend", props);
  const { analysis, focus, setFocus, year, setYear } = usePage();
  /** undefined: follow the model's split; null: no split. */
  const [own, setOwn] = useState<string | null | undefined>(undefined);
  const modelSplit = typeof props.split === "string" ? props.split : null;
  const split = focus ?? (own === undefined ? modelSplit : own);
  const trend = useMemo(() => {
    const key = split ? analysis.methodKey(split) : null;
    return analysis.trend(key) ?? block?.trend ?? null;
  }, [analysis, split, block]);
  if (!block || !trend) return <Pending kind="chart" />;
  const options = analysis.methodCounts.filter((m) => m.count >= 2).slice(0, 6);
  const current = split ? (analysis.methodKey(split) ?? "") : "";
  const currentLabel =
    options.find((m) => m.key === current)?.label ?? "Semua paper";
  return (
    <WithAsk ask={props.ask}>
      <TrendColumns
        trend={trend}
        year={year}
        onYear={(y) => setYear(year === y ? null : y)}
        action={
          options.length > 0 && (
            <DropdownMenu>
              <MenuChip label={currentLabel} />
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Pisahkan per metode</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={current}
                  onValueChange={(key) => {
                    const label =
                      options.find((m) => m.key === key)?.label ?? null;
                    setOwn(label);
                    setFocus(label);
                  }}
                >
                  <DropdownMenuRadioItem value="">
                    Semua paper
                  </DropdownMenuRadioItem>
                  {options.map((m) => (
                    <DropdownMenuRadioItem key={m.key} value={m.key}>
                      {m.label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
      />
    </WithAsk>
  );
}

function Metric({ props }: Props) {
  const { analysis, focus } = usePage();
  const [own, setOwn] = useState<MetricKey | null>(null);
  const first = useResolved<"metric">("Metric", props);
  const options = useMemo(
    () => analysis.metrics.filter((m) => analysis.metric(m.key)),
    [analysis],
  );
  const metric = own ? analysis.metric(own) : (first?.metric ?? null);
  if (!first || !metric) return <Pending kind="chart" />;
  return (
    <WithAsk ask={props.ask}>
      <MetricDotPlot
        metric={metric}
        highlight={focus}
        action={
          options.length > 1 && (
            <DropdownMenu>
              <MenuChip label={metric.label} />
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Ukuran hasil</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={metric.metric}
                  onValueChange={(k) => setOwn(k as MetricKey)}
                >
                  {options.map((m) => (
                    <DropdownMenuRadioItem key={m.key} value={m.key}>
                      {m.label}
                      <span className="ml-auto pl-4 text-tag text-ink-10 tabular-nums">
                        {m.papers} paper
                      </span>
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
      />
    </WithAsk>
  );
}

const COLUMN_LABEL: Record<(typeof TABLE_COLUMNS)[number], string> = {
  methods: "Metode",
  data: "Data",
  metric: "Hasil",
  year: "Tahun",
  findings: "Temuan",
};

function Table({ props }: Props) {
  const block = useResolved<"table">("Table", props);
  const { report, dimmed, paper, onAsk, papers } = usePage();
  const [columns, setColumns] = useState<Array<
    (typeof TABLE_COLUMNS)[number]
  > | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  if (!block) return <Pending kind="table" />;
  const shown = columns ?? block.columns;
  const chosen = [...selected].sort((a, b) => a - b);
  const compare = () => {
    const names = chosen
      .map((n) => papers.get(n))
      .filter((p) => p !== undefined)
      .map((p) => `"${p.title}" (${citeLabel(p)})`);
    onAsk(
      `Bandingkan lebih dalam ${names.length} paper ini: ${names.join("; ")}. Bandingkan masalah, metode, data, hasil, dan kekurangannya.`,
    );
    setSelected(new Set());
  };
  return (
    <WithAsk ask={props.ask}>
      <ComparisonTable
        table={{ metricLabel: block.metricLabel, rows: block.rows }}
        papers={report.papers}
        relevant={report.run.relevant}
        title={block.title}
        columns={shown}
        dim={dimmed}
        active={paper}
        selection={{
          selected,
          toggle: (n) =>
            setSelected((s) => {
              const next = new Set(s);
              if (next.has(n)) next.delete(n);
              else next.add(n);
              return next;
            }),
        }}
        action={
          <DropdownMenu>
            <MenuChip
              label="Kolom"
              icon={<SlidersHorizontalIcon className="text-ink-10" />}
            />
            <DropdownMenuContent align="end">
              {TABLE_COLUMNS.map((c) => (
                <DropdownMenuCheckboxItem
                  key={c}
                  checked={shown.includes(c)}
                  disabled={shown.length === 1 && shown.includes(c)}
                  onCheckedChange={(on) =>
                    setColumns(
                      TABLE_COLUMNS.filter((x) =>
                        x === c ? on : shown.includes(x),
                      ),
                    )
                  }
                  // Keep the menu open while several columns are toggled.
                  onSelect={(e) => e.preventDefault()}
                >
                  {c === "metric" && block.metricLabel
                    ? block.metricLabel
                    : COLUMN_LABEL[c]}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        }
        footer={
          chosen.length ? (
            <div className="flex min-h-9 flex-wrap items-center gap-2 px-5 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-150">
              <p className="flex-1 text-meta text-ink-11">
                {chosen.length === 1
                  ? "1 paper dipilih. Pilih satu lagi untuk membandingkan."
                  : `${chosen.length} paper dipilih`}
              </p>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => setSelected(new Set())}
              >
                Batal
              </Button>
              <Button
                variant="secondary"
                size="xs"
                disabled={chosen.length < 2}
                onClick={compare}
              >
                Bandingkan lebih dalam
              </Button>
            </div>
          ) : undefined
        }
      />
    </WithAsk>
  );
}

function Papers({ props }: Props) {
  const block = useResolved<"papers">("Papers", props);
  const { report, dimmed, paper, onAsk } = usePage();
  if (!block) return <Pending kind="cards" />;
  return (
    <PaperCards
      title={block.title}
      items={block.items}
      papers={report.papers}
      dim={dimmed}
      active={paper}
      onDiscuss={(p) =>
        onAsk(
          `Jelaskan lebih dalam paper "${p.title}" (${citeLabel(p)}): masalah, metode, data, hasil, dan apa yang bisa kulanjutkan.`,
        )
      }
    />
  );
}

function Quote({ props }: Props) {
  const block = useResolved<"quote">("Quote", props);
  const { report } = usePage();
  if (!block) return null;
  return (
    <PaperQuote
      text={block.text}
      paper={report.papers.find((p) => p.n === block.n)}
    />
  );
}

function Supervisors({ props }: Props) {
  const block = useResolved<"supervisors">("Supervisors", props);
  const { report } = usePage();
  if (!block) return <Pending kind="chart" />;
  return (
    <WithAsk ask={props.ask}>
      <SupervisorsCard
        supervisors={block.items}
        relevant={report.run.relevant}
      />
    </WithAsk>
  );
}

function ResearchTypes({ props }: Props) {
  const block = useResolved<"research_types">("ResearchTypes", props);
  if (!block) return <Pending kind="chart" />;
  return <ResearchTypesCard types={block.items} />;
}

function Gaps() {
  const { report, onFill } = usePage();
  // Gaps are proposed next to the page and arrive with the answer's extras.
  if (!report.gaps) return <Pending kind="cards" />;
  return (
    <ResearchGaps
      gaps={report.gaps}
      relevant={report.run.relevant}
      onExplore={onFill}
    />
  );
}

// ── Library ──────────────────────────────────────────────────────────

const RENDERERS: Record<
  ComponentName,
  ComponentRenderer<Record<string, unknown>>
> = {
  Page,
  Row,
  Text,
  Note,
  Figures,
  Methods,
  Trend,
  Metric,
  Table,
  Papers,
  Quote,
  Supervisors,
  ResearchTypes,
  Gaps,
};

/** The generated page's components: catalog.ts specs with these renderers. */
export const reportLibrary = createLibrary({
  root: "Page",
  components: reportComponents(
    defineComponent as unknown as Define<
      ComponentRenderer<Record<string, unknown>>
    >,
    (name) => RENDERERS[name],
  ),
});
