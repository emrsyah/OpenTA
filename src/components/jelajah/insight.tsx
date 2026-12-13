import type { BrowseInsight } from "@/lib/research/browse/types";
import { cn } from "@/lib/utils";
import { CountBars, YearColumns } from "./charts";

const fmt = (n: number) => n.toLocaleString("id-ID");

function Tile({
  value,
  label,
  children,
  className,
}: {
  value: string;
  label: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-2.5 rounded-lg bg-raised p-3.5 shadow-raised",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-lg leading-6 font-medium text-ink-12 tabular-nums">
          {value}
        </span>
        <span className="truncate text-tag text-ink-10" title={label}>
          {label}
        </span>
      </div>
      {children}
    </div>
  );
}

/**
 * DESIGN.md shared pattern "strip insight": small raised tiles, an 18/500 number and a
 * one-series mini chart. Counted over the same set the list shows.
 */
export function InsightStrip({
  insight,
  total,
  scopeLabel,
}: {
  insight: BrowseInsight;
  total: number;
  /** "hasil" (query) or "TA" (catalog). */
  scopeLabel: string;
}) {
  const methods = insight.methods.slice(0, 3);
  return (
    <div className="grid gap-2 @lg:grid-cols-3">
      <Tile value={fmt(total)} label={`${scopeLabel} per tahun terbit`}>
        {insight.years.length > 1 && (
          <YearColumns years={insight.years} height={28} />
        )}
      </Tile>
      {methods.length > 0 ? (
        <Tile
          value={methods[0].label}
          label={`metode paling sering, dari ${fmt(insight.base)} abstrak`}
          className="@max-lg:hidden"
        >
          <CountBars rows={methods} />
        </Tile>
      ) : null}
      {insight.metric ? (
        <Tile
          value={insight.metric.median}
          label={`median ${insight.metric.label.toLowerCase()} dari ${fmt(insight.metric.papers)} TA`}
          className="@max-lg:hidden"
        >
          <p className="text-tag text-pretty text-ink-10">
            Angka tertinggi tiap TA, dikutip dari abstraknya. Beda data dan
            metode, jadi baca sebagai gambaran, bukan peringkat.
          </p>
        </Tile>
      ) : insight.researchTypes.length > 0 ? (
        <Tile
          value={insight.researchTypes[0].label}
          label="jenis penelitian terbanyak"
          className="@max-lg:hidden"
        >
          <CountBars rows={insight.researchTypes} />
        </Tile>
      ) : null}
    </div>
  );
}
