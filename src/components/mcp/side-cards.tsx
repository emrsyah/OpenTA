"use client";

import { useId, useMemo, useState } from "react";
import { ChartBarIcon, TableIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { KeyRow, UsageRow } from "@/lib/mcp/store";
import { TOOLS, type ToolName } from "@/lib/mcp/tools";
import { cn } from "@/lib/utils";

const fmt = (n: number) => n.toLocaleString("id-ID");

// ── Tools ────────────────────────────────────────────────────────────

/**
 * Switches belong to one key. With several active keys the card names which app it is
 * changing. At least one tool stays on (a key with no tools would be useless).
 */
export function ToolsCard({
  keys,
  onToggle,
}: {
  keys: KeyRow[];
  onToggle: (keyId: number, tools: ToolName[]) => Promise<void>;
}) {
  const active = keys.filter((k) => !k.revokedAt);
  const [chosen, setChosen] = useState<number | null>(null);
  const current = active.find((k) => k.id === chosen) ?? active[0] ?? null;
  const [pending, setPending] = useState<ToolName | null>(null);
  const [error, setError] = useState<string | null>(null);
  const selectId = useId();

  async function toggle(tool: ToolName, on: boolean) {
    if (!current) return;
    const next = on
      ? TOOLS.map((t) => t.name).filter(
          (n) => n === tool || current.tools.includes(n),
        )
      : current.tools.filter((n) => n !== tool);
    setPending(tool);
    setError(null);
    try {
      await onToggle(current.id, next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setPending(null);
    }
  }

  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle className="text-row">Tool</CardTitle>
        <CardDescription>
          Semua tool hanya membaca katalog. Tidak ada yang mengubah datamu.
        </CardDescription>
      </CardHeader>
      {current ? (
        <>
          {active.length > 1 ? (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={selectId}
                className="text-meta font-medium text-ink-11"
              >
                Berlaku untuk kunci
              </label>
              <Select
                value={String(current.id)}
                onValueChange={(v) => {
                  setChosen(Number(v));
                  setError(null);
                }}
              >
                <SelectTrigger id={selectId} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {active.map((k) => (
                    <SelectItem key={k.id} value={String(k.id)}>
                      {k.appLabel}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <p className="text-meta text-ink-10">
              Berlaku untuk kunci{" "}
              <span className="text-ink-12">{current.appLabel}</span>.
            </p>
          )}
          <ul className="-mx-1 flex flex-col">
            {TOOLS.map((t) => {
              const on = current.tools.includes(t.name);
              const last = on && current.tools.length === 1;
              const id = `${selectId}-${t.name}`;
              return (
                <li
                  key={t.name}
                  className="flex items-start gap-3 border-b-[0.5px] border-line px-1 py-3 last:border-b-0"
                >
                  <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
                    <span className="block text-body font-medium text-ink-12">
                      {t.label}
                    </span>
                    <span className="block text-meta text-pretty text-ink-10">
                      {t.summary}
                    </span>
                  </label>
                  <Switch
                    id={id}
                    aria-label={t.label}
                    className="mt-0.5"
                    checked={on}
                    disabled={last || pending !== null}
                    title={last ? "Minimal satu tool menyala" : undefined}
                    onCheckedChange={(v) => toggle(t.name, v)}
                  />
                </li>
              );
            })}
          </ul>
          {error && <p className="text-meta text-danger-ink">{error}</p>}
        </>
      ) : (
        <ul className="flex flex-col gap-2">
          {TOOLS.map((t) => (
            <li key={t.name}>
              <span className="block text-body font-medium text-ink-12">
                {t.label}
              </span>
              <span className="block text-meta text-ink-10">{t.summary}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ── Usage ────────────────────────────────────────────────────────────

/** YYYY-MM-DD strings for the `days` days ending at `today`. */
function dayRange(today: string, days: number): string[] {
  const end = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: days }, (_, i) =>
    new Date(end - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10),
  );
}

const shortDate = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

function ChartToggle({
  asTable,
  onChange,
}: {
  asTable: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <Button
      variant="ghost"
      size="xs"
      aria-pressed={asTable}
      className="pointer-coarse:h-11"
      onClick={() => onChange(!asTable)}
    >
      {asTable ? <ChartBarIcon /> : <TableIcon />}
      {asTable ? "Grafik" : "Tabel"}
    </Button>
  );
}

function Swatch({ className }: { className: string }) {
  return <span className={cn("size-2.5 shrink-0 rounded-[3px]", className)} />;
}

/**
 * Calls per day stacked by app. DESIGN.md defines two chart series: the busiest app is
 * viz-1; the second app (or "Lainnya" when there are more) is viz-2.
 */
export function UsageCard({
  keys,
  usage,
}: {
  keys: KeyRow[];
  usage: { today: string; rows: UsageRow[] };
}) {
  const [range, setRange] = useState<"14" | "30">("14");
  const [asTable, setAsTable] = useState(false);
  const [toolsAsTable, setToolsAsTable] = useState(false);

  const data = useMemo(() => {
    const days = dayRange(usage.today, Number(range));
    const first = days[0];
    const known = new Map(keys.map((k) => [k.id, k]));
    const rows = usage.rows.filter((r) => r.day >= first && known.has(r.keyId));

    const perKey = new Map<number, number>();
    for (const r of rows)
      perKey.set(r.keyId, (perKey.get(r.keyId) ?? 0) + r.calls);
    const ranked = [...perKey].sort((a, b) => b[1] - a[1]);
    const top = ranked[0]?.[0] ?? null;
    const others = ranked.slice(1);
    const nameOf = (id: number) => {
      const k = known.get(id);
      return k ? `${k.appLabel}${k.revokedAt ? " (dicabut)" : ""}` : "";
    };
    const seriesA = top !== null ? nameOf(top) : "";
    const seriesB =
      others.length === 1
        ? nameOf(others[0][0])
        : others.length > 1
          ? `Lainnya (${others.length} aplikasi)`
          : "";

    const perDay = days.map((day) => ({ day, a: 0, b: 0 }));
    const index = new Map(days.map((d, i) => [d, i]));
    const perTool = new Map<string, number>();
    let errors = 0;
    for (const r of rows) {
      const slot = perDay[index.get(r.day) ?? -1];
      if (slot) {
        if (r.keyId === top) slot.a += r.calls;
        else slot.b += r.calls;
      }
      perTool.set(r.tool, (perTool.get(r.tool) ?? 0) + r.calls);
      errors += r.errors;
    }
    const total = perDay.reduce((s, d) => s + d.a + d.b, 0);
    const tools = TOOLS.map((t) => ({
      label: t.label,
      count: perTool.get(t.name) ?? 0,
    })).sort((a, b) => b.count - a.count);
    return { perDay, seriesA, seriesB, total, errors, tools };
  }, [keys, usage, range]);

  const max = Math.max(1, ...data.perDay.map((d) => d.a + d.b));
  const peak = data.perDay.reduce(
    (best, d, i) => (d.a + d.b > best.v ? { i, v: d.a + d.b } : best),
    { i: -1, v: 0 },
  );
  const HEIGHT = 96;
  const toolMax = Math.max(1, ...data.tools.map((t) => t.count));

  return (
    <>
      <Card className="gap-3">
        <CardHeader>
          <CardTitle className="text-row">Pemakaian</CardTitle>
          <CardDescription>
            Panggilan tool per hari, per aplikasi
          </CardDescription>
          {data.total > 0 && (
            <CardAction>
              <ChartToggle asTable={asTable} onChange={setAsTable} />
            </CardAction>
          )}
        </CardHeader>
        <Segmented
          value={range}
          onValueChange={(v) => setRange(v as "14" | "30")}
          aria-label="Rentang waktu"
        >
          <SegmentedItem value="14" className="pointer-coarse:h-11">
            14 hari
          </SegmentedItem>
          <SegmentedItem value="30" className="pointer-coarse:h-11">
            30 hari
          </SegmentedItem>
        </Segmented>
        {data.total === 0 ? (
          <EmptyState
            icon={<ChartBarIcon />}
            title="Belum ada pemakaian"
            description="Grafik terisi setelah aplikasimu memanggil tool OpenTA."
          />
        ) : (
          <>
            <p className="flex items-baseline gap-1.5">
              <span className="text-section font-medium text-ink-12 tabular-nums">
                {fmt(data.total)}
              </span>
              <span className="text-meta text-ink-10">
                panggilan
                {data.errors > 0 && ` · ${fmt(data.errors)} gagal`}
              </span>
            </p>
            {asTable ? (
              <UsageTable data={data} />
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  <span className="flex min-w-0 items-center gap-1.5 text-tag text-ink-11">
                    <Swatch className="bg-viz-1" />
                    <span className="truncate">{data.seriesA}</span>
                  </span>
                  {data.seriesB && (
                    <span className="flex min-w-0 items-center gap-1.5 text-tag text-ink-11">
                      <Swatch className="bg-viz-2" />
                      <span className="truncate">{data.seriesB}</span>
                    </span>
                  )}
                </div>
                <div
                  className={cn(
                    "flex items-end border-b-[0.5px] border-line",
                    range === "14" ? "gap-1" : "gap-0.5",
                  )}
                  style={{ height: HEIGHT + 18 }}
                >
                  {data.perDay.map((d, i) => {
                    const v = d.a + d.b;
                    return (
                      <div
                        key={d.day}
                        className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-0.5"
                        role="img"
                        aria-label={`${shortDate(d.day)}: ${data.seriesA} ${d.a}${
                          data.seriesB ? `, ${data.seriesB} ${d.b}` : ""
                        }`}
                      >
                        {i === peak.i && (
                          <span className="text-tag font-medium text-ink-12 tabular-nums">
                            {fmt(v)}
                          </span>
                        )}
                        {v > 0 && (
                          <div
                            className="flex w-full flex-col gap-px"
                            style={{ height: Math.max(2, (v / max) * HEIGHT) }}
                          >
                            {d.b > 0 && (
                              <span
                                className="w-full rounded-t-[2px] bg-viz-2"
                                style={{ flexGrow: d.b }}
                              />
                            )}
                            {d.a > 0 && (
                              <span
                                className={cn(
                                  "w-full bg-viz-1",
                                  d.b === 0 && "rounded-t-[2px]",
                                )}
                                style={{ flexGrow: d.a }}
                              />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between text-tag text-ink-10 tabular-nums">
                  <span>{shortDate(data.perDay[0].day)}</span>
                  <span>Hari ini</span>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {data.total > 0 && (
        <Card className="gap-3">
          <CardHeader>
            <CardTitle className="text-row">Per tool</CardTitle>
            <CardDescription>
              Panggilan dalam {range} hari terakhir
            </CardDescription>
            <CardAction>
              <ChartToggle asTable={toolsAsTable} onChange={setToolsAsTable} />
            </CardAction>
          </CardHeader>
          {toolsAsTable ? (
            <table className="w-full text-meta tabular-nums">
              <thead>
                <tr className="border-b-[0.5px] border-line text-left">
                  <th className="py-2 pr-3 font-medium text-ink-12">Tool</th>
                  <th className="py-2 font-medium text-ink-12">Panggilan</th>
                </tr>
              </thead>
              <tbody>
                {data.tools.map((t) => (
                  <tr
                    key={t.label}
                    className="border-b-[0.5px] border-line last:border-0"
                  >
                    <td className="py-2 pr-3 text-ink-12">{t.label}</td>
                    <td className="py-2 text-ink-11">{fmt(t.count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {data.tools.map((t) => (
                <li key={t.label} className="flex items-center gap-3">
                  <span
                    className="w-31 shrink-0 truncate text-meta text-ink-11"
                    title={t.label}
                  >
                    {t.label}
                  </span>
                  <span className="flex min-w-0 flex-1 items-center gap-2">
                    {t.count > 0 && (
                      <span
                        className="h-3.5 rounded-r-sm bg-viz-1"
                        style={{ width: `${(t.count / toolMax) * 80}%` }}
                      />
                    )}
                    <span
                      className={cn(
                        "text-meta font-medium tabular-nums",
                        t.count ? "text-ink-12" : "text-ink-9",
                      )}
                    >
                      {fmt(t.count)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </>
  );
}

function UsageTable({
  data,
}: {
  data: {
    perDay: Array<{ day: string; a: number; b: number }>;
    seriesA: string;
    seriesB: string;
  };
}) {
  const rows = data.perDay.filter((d) => d.a + d.b > 0).reverse();
  return (
    <div className="max-h-72 overflow-y-auto">
      <table className="w-full text-meta tabular-nums">
        <thead className="sticky top-0 bg-raised">
          <tr className="border-b-[0.5px] border-line text-left">
            <th className="py-2 pr-3 font-medium text-ink-12">Tanggal</th>
            <th className="py-2 pr-3 font-medium text-ink-12">
              {data.seriesA}
            </th>
            {data.seriesB && (
              <th className="py-2 font-medium text-ink-12">{data.seriesB}</th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => (
            <tr
              key={d.day}
              className="border-b-[0.5px] border-line last:border-0"
            >
              <td className="py-2 pr-3 text-ink-12">{shortDate(d.day)}</td>
              <td className="py-2 pr-3 text-ink-11">{fmt(d.a)}</td>
              {data.seriesB && <td className="py-2 text-ink-11">{fmt(d.b)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
