"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DotsThreeIcon,
  DownloadSimpleIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  TrashIcon,
} from "@/components/icons";
import { quotaRefusal, refreshQuota } from "@/components/quota/quota";
import { Button } from "@/components/ui/button";
import { FilterChip } from "@/components/ui/chip";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { ValueKind } from "@/db/schema/review";
import { KIND_LABEL } from "@/lib/research/catalog-meta";
import type { WorkKind } from "@/lib/research/types";
import type {
  Matrix,
  MatrixCell,
  MatrixColumn,
  MatrixRow,
} from "@/lib/review/matrix";
import { displayTitle } from "@/lib/review/shared";
import { cn } from "@/lib/utils";

type Status = MatrixCell["status"];

/** The sticky paper column: 330 on desktop, narrow on phones so a value column shows. */
const PAPER_COL =
  "w-[330px] min-w-[330px] max-w-[330px] max-md:w-44 max-md:min-w-44 max-md:max-w-44";

const STATUS: Record<Status, { label: string; dot: string | null }> = {
  verified: { label: "Terverifikasi", dot: "bg-success-solid" },
  catalog: { label: "Dari katalog", dot: "bg-ink-10" },
  needs_check: { label: "Perlu dicek", dot: "bg-brand" },
  filling: { label: "Sedang diisi", dot: "bg-ink-9" },
  not_in_abstract: { label: "Tidak disebut di abstrak", dot: null },
};

const SOURCE: Record<MatrixCell["source"], string> = {
  attributes: "Diekstrak dari abstrak saat katalog diperkaya.",
  model: "Diisi dari abstrak untuk kolom ini.",
  student: "Diubah olehmu.",
};

/**
 * One row per included paper. Model columns fill in batches while this tab is open;
 * the evidence popover shows the quote behind each cell.
 */
export function Matriks({
  projectId,
  includedKey,
  includedCount,
  onOpenSaring,
}: {
  projectId: number;
  /** Changes whenever the set of included papers changes. */
  includedKey: string;
  includedCount: number;
  onOpenSaring: () => void;
}) {
  const [matrix, setMatrix] = useState<Matrix | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [onlyCheck, setOnlyCheck] = useState(false);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<MatrixColumn | null>(null);
  const loading = useRef<Promise<void> | null>(null);
  const again = useRef(false);

  const load = useCallback(async (): Promise<void> => {
    if (loading.current) {
      again.current = true;
      return loading.current;
    }
    loading.current = (async () => {
      do {
        again.current = false;
        const res = await fetch(`/api/review/${projectId}/matrix`, {
          cache: "no-store",
        }).catch(() => null);
        if (!res?.ok) {
          setFailed(true);
          return;
        }
        setFailed(false);
        setMatrix((await res.json()) as Matrix);
      } while (again.current);
    })().finally(() => {
      loading.current = null;
    });
    return loading.current;
  }, [projectId]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reload when the included set changes
  useEffect(() => {
    void load();
  }, [load, includedKey]);

  // Cells still to fill, one loop per job, one batch at a time: each model column fills
  // its own cells; papers the catalog has not enriched yet fill all preset columns.
  const jobs = useMemo(() => {
    if (!matrix) return [];
    const waiting = (c: MatrixColumn) =>
      matrix.rows.some((r) => r.cells[c.id]?.status === "filling");
    const out = matrix.columns
      .filter((c) => !c.preset && waiting(c))
      .map((c) => `columns/${c.id}/fill`);
    if (matrix.columns.some((c) => c.preset && waiting(c))) {
      out.push("matrix/enrich");
    }
    return out;
  }, [matrix]);
  // Each job runs on its own: a column finishing never cancels the others' paid calls.
  // A job that fails twice or stops making progress is parked until "Coba lagi".
  const running = useRef(new Map<string, AbortController>());
  const [stuck, setStuck] = useState<ReadonlySet<string>>(new Set());
  // The daily quota's message once it refuses a job: every job waits until tomorrow.
  const [limit, setLimit] = useState<string | null>(null);
  useEffect(() => {
    if (limit) return;
    for (const path of jobs) {
      if (running.current.has(path) || stuck.has(path)) continue;
      const ctrl = new AbortController();
      running.current.set(path, ctrl);
      const park = () => setStuck((s) => new Set(s).add(path));
      void (async () => {
        let failures = 0;
        while (!ctrl.signal.aborted) {
          try {
            const res = await fetch(`/api/review/${projectId}/${path}`, {
              method: "POST",
              signal: ctrl.signal,
            });
            const refused = await quotaRefusal(res);
            if (refused) {
              setLimit(refused);
              return;
            }
            if (!res.ok) throw new Error(String(res.status));
            const out = (await res.json()) as {
              filled?: number;
              enriched?: number;
              remaining: number;
            };
            failures = 0;
            refreshQuota();
            await load();
            if (!out.remaining) return;
            if (!(out.filled ?? out.enriched)) return park();
          } catch {
            if (ctrl.signal.aborted) return;
            if (++failures >= 2) return park();
            await new Promise((r) => setTimeout(r, 1500));
          }
        }
      })().finally(() => running.current.delete(path));
    }
  }, [jobs, stuck, limit, projectId, load]);
  useEffect(() => {
    const live = running.current;
    return () => {
      for (const c of live.values()) c.abort();
    };
  }, []);
  const fillFailed = jobs.some((j) => stuck.has(j));
  const jobOf = (c: MatrixColumn) =>
    c.preset ? "matrix/enrich" : `columns/${c.id}/fill`;

  const counts = useMemo(() => {
    const out: Record<Status, number> = {
      verified: 0,
      catalog: 0,
      needs_check: 0,
      filling: 0,
      not_in_abstract: 0,
    };
    for (const r of matrix?.rows ?? []) {
      for (const c of matrix?.columns ?? []) {
        const s = r.cells[c.id]?.status;
        if (s) out[s]++;
      }
    }
    return out;
  }, [matrix]);

  const rows = useMemo(() => {
    if (!matrix) return [];
    const q = query.trim().toLowerCase();
    return matrix.rows.filter(
      (r) =>
        (!q ||
          r.title.toLowerCase().includes(q) ||
          r.authors.some((a) => a.toLowerCase().includes(q))) &&
        (!onlyCheck ||
          matrix.columns.some((c) => r.cells[c.id]?.status === "needs_check")),
    );
  }, [matrix, query, onlyCheck]);

  /** Optimistic cell update; the next load brings the stored truth. */
  const saveCell = async (
    row: MatrixRow,
    col: MatrixColumn,
    patch: { value?: string | null; verified?: true },
  ) => {
    setMatrix((m) =>
      m
        ? {
            ...m,
            rows: m.rows.map((r) =>
              r.catalogId === row.catalogId
                ? {
                    ...r,
                    cells: {
                      ...r.cells,
                      [col.id]: {
                        ...r.cells[col.id],
                        ...(patch.value !== undefined
                          ? {
                              value: patch.value,
                              quote: null,
                              note: null,
                              source: "student" as const,
                            }
                          : {}),
                        status:
                          patch.value === null || patch.value === ""
                            ? "not_in_abstract"
                            : "verified",
                        editedByUser: true,
                      },
                    },
                  }
                : r,
            ),
          }
        : m,
    );
    const res = await fetch(`/api/review/${projectId}/cells`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        columnId: col.id,
        catalogId: row.catalogId,
        ...patch,
      }),
    }).catch(() => null);
    await load();
    return !!res?.ok;
  };

  const removeColumn = async (col: MatrixColumn) => {
    setMatrix((m) =>
      m ? { ...m, columns: m.columns.filter((c) => c.id !== col.id) } : m,
    );
    await fetch(`/api/review/${projectId}/columns/${col.id}`, {
      method: "DELETE",
    }).catch(() => null);
    await load();
  };

  if (includedCount === 0) {
    return (
      <div className="px-5 pt-6 md:px-6">
        <EmptyState
          className="max-w-150"
          title="Belum ada paper yang masuk"
          description="Matriks berisi paper yang kamu masukkan di Saring. Metode, data, angka kunci, dan temuannya langsung terisi."
          action={
            <Button variant="secondary" size="sm" onClick={onOpenSaring}>
              Buka Saring
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 px-5 pt-4 pb-8 md:px-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-meta text-ink-11 tabular-nums">
          {(Object.keys(STATUS) as Status[])
            .filter((s) => counts[s] > 0 || s === "needs_check")
            .map((s) => (
              <span key={s} className="inline-flex items-center gap-1.5">
                {STATUS[s].dot ? (
                  <span
                    aria-hidden
                    className={cn("size-1.5 rounded-full", STATUS[s].dot)}
                  />
                ) : (
                  <span
                    aria-hidden
                    className="size-1.5 rounded-full border border-ink-9"
                  />
                )}
                {counts[s]} {STATUS[s].label.toLowerCase()}
              </span>
            ))}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2 max-sm:w-full">
          <div className="relative max-sm:basis-full">
            <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-10" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari paper"
              aria-label="Cari paper di matriks"
              className="h-8 pl-8 max-md:h-11 max-md:text-[16px] sm:w-52"
            />
          </div>
          <FilterChip
            selected={onlyCheck}
            onClick={() => setOnlyCheck((v) => !v)}
            count={counts.needs_check || undefined}
            className="max-md:h-11 max-md:px-3.5"
          >
            Perlu dicek
          </FilterChip>
          <Button
            variant="secondary"
            size="sm"
            className="max-md:h-11"
            onClick={() => setAdding(true)}
          >
            <PlusIcon />
            Tambah kolom
          </Button>
          <Button variant="ghost" size="sm" className="max-md:h-11" asChild>
            <a href={`/api/review/${projectId}/matrix?format=csv`} download>
              <DownloadSimpleIcon />
              CSV
            </a>
          </Button>
        </div>
      </div>

      {limit && jobs.length > 0 ? (
        <EmptyState
          className="bg-warning-tint [&_p:first-of-type]:text-warning-ink"
          title="Pengisian sel dijeda"
          description={`${limit} Sel yang sudah terisi tetap tersimpan, dan kamu bisa mengisi sisanya sendiri lewat Ubah isi.`}
        />
      ) : (
        fillFailed && (
          <EmptyState
            className="bg-danger-tint"
            title="Sebagian sel belum bisa diisi"
            description="Sel yang lain tetap tersimpan. Kamu juga bisa mengisinya sendiri lewat Ubah isi."
            action={
              <Button
                variant="secondary"
                size="sm"
                className="max-md:h-11"
                onClick={() => setStuck(new Set())}
              >
                Coba lagi
              </Button>
            }
          />
        )
      )}
      {failed && !matrix ? (
        <EmptyState
          title="Matriks belum bisa dimuat"
          action={
            <Button variant="secondary" size="sm" onClick={() => void load()}>
              Coba lagi
            </Button>
          }
        />
      ) : !matrix ? (
        <MatrixSkeleton rows={Math.min(includedCount, 6)} />
      ) : (
        <div className="min-h-0 overflow-auto rounded-lg bg-raised shadow-card">
          <table className="w-max min-w-full border-separate border-spacing-0 text-left">
            <thead>
              <tr>
                <th
                  className={cn(
                    PAPER_COL,
                    "sticky top-0 left-0 z-20 h-11 border-b-[0.5px] border-line bg-raised px-4 text-meta font-medium text-ink-10",
                  )}
                >
                  Paper
                </th>
                {matrix.columns.map((c) => (
                  <th
                    key={c.id}
                    className="sticky top-0 z-10 h-11 w-60 min-w-60 border-b-[0.5px] border-l-[0.5px] border-line bg-raised px-3 text-meta font-medium text-ink-10"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="truncate"
                        title={c.instruction ?? undefined}
                      >
                        {c.label}
                      </span>
                      {!c.preset && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Menu kolom ${c.label}`}
                              className="text-ink-10 max-md:size-11"
                            >
                              <DotsThreeIcon />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              className="text-danger-ink"
                              onSelect={() => setRemoving(c)}
                            >
                              <TrashIcon />
                              Hapus kolom
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.catalogId} className="group">
                  <th
                    scope="row"
                    className={cn(
                      PAPER_COL,
                      "sticky left-0 z-10 border-b-[0.5px] border-line bg-raised px-4 py-3 align-top font-normal group-last:border-b-0",
                    )}
                  >
                    <p className="line-clamp-2 text-body font-medium text-ink-12">
                      {displayTitle(r.title)}
                    </p>
                    <p className="mt-0.5 truncate text-meta text-ink-10">
                      {[
                        r.authors[0],
                        r.year,
                        KIND_LABEL[r.kind as WorkKind] ?? null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </th>
                  {matrix.columns.map((c) => (
                    <td
                      key={c.id}
                      className="border-b-[0.5px] border-l-[0.5px] border-line p-1 align-top group-last:border-b-0"
                    >
                      <Cell
                        cell={r.cells[c.id]}
                        stuck={stuck.has(jobOf(c))}
                        column={c}
                        row={r}
                        onSave={(patch) => saveCell(r, c, patch)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <p className="px-4 py-6 text-body text-ink-10">
              Tidak ada paper yang cocok dengan pencarian atau filter ini.
            </p>
          )}
        </div>
      )}

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(v) => !v && setRemoving(null)}
        title={`Hapus kolom "${removing?.label ?? ""}"?`}
        description="Isi kolom ini, termasuk yang sudah kamu ubah, ikut terhapus. Kolom lain dan paper di matriks tetap ada."
        confirmLabel="Hapus kolom"
        onConfirm={() => {
          if (removing) void removeColumn(removing);
          setRemoving(null);
        }}
      />
      <AddColumnDialog
        open={adding}
        onOpenChange={setAdding}
        projectId={projectId}
        onAdded={() => void load()}
      />
    </div>
  );
}

function Cell({
  cell,
  stuck,
  column,
  row,
  onSave,
}: {
  cell: MatrixCell | undefined;
  stuck: boolean;
  column: MatrixColumn;
  row: MatrixRow;
  onSave: (patch: {
    value?: string | null;
    verified?: true;
  }) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!cell) return null;

  if (cell.status === "filling") {
    return (
      <div className="flex min-h-15 items-start gap-1.5 px-2 py-2 text-meta text-ink-9">
        {stuck ? (
          "Belum terbaca"
        ) : (
          <>
            <Spinner className="mt-0.5 size-3" />
            Mengisi…
          </>
        )}
      </div>
    );
  }

  const save = async (patch: { value?: string | null; verified?: true }) => {
    setSaving(true);
    setFailed(false);
    const ok = await onSave(patch);
    setSaving(false);
    if (ok) {
      setEditing(false);
      setOpen(false);
    } else setFailed(true);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) setEditing(false);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "focus-ring flex min-h-15 w-full items-start gap-1.5 rounded-[5px] px-2 py-2 text-left transition-colors duration-150 ease-snappy pointer-fine:hover:bg-control-hover",
            open && "bg-warning-tint ring-[1.5px] ring-brand",
          )}
          aria-label={`${column.label}: ${cell.value ?? STATUS[cell.status].label}`}
        >
          {cell.status === "needs_check" && (
            <span
              aria-hidden
              className="mt-[7px] size-1.5 shrink-0 rounded-full bg-brand"
            />
          )}
          {cell.status === "not_in_abstract" ? (
            <span className="text-meta text-ink-9">
              Tidak disebut di abstrak
            </span>
          ) : (
            <span className="line-clamp-3 text-body text-ink-12">
              {cell.value}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="flex w-100 max-w-[calc(100vw-2rem)] flex-col gap-3 p-4"
      >
        <div className="flex items-center gap-1.5 text-meta text-ink-10">
          {STATUS[cell.status].dot && (
            <span
              aria-hidden
              className={cn("size-1.5 rounded-full", STATUS[cell.status].dot)}
            />
          )}
          {STATUS[cell.status].label} · {column.label}
        </div>
        {editing ? (
          <Textarea
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={1000}
            className="min-h-20"
            aria-label={`Isi ${column.label}`}
          />
        ) : (
          <p className="text-row font-medium text-ink-12">
            {cell.value ?? "Abstraknya tidak menyebut ini."}
          </p>
        )}
        {!editing && cell.quote && (
          <blockquote className="rounded-md bg-well px-3 py-2 text-meta text-ink-11">
            “{cell.quote}”
          </blockquote>
        )}
        {!editing && (
          <p className="text-meta text-ink-10">
            {[cell.note, SOURCE[cell.source]].filter(Boolean).join(" ")}
          </p>
        )}
        <p className="truncate text-tag text-ink-10">
          {displayTitle(row.title)}
        </p>
        {failed && (
          <p className="text-meta text-danger-ink">
            Belum tersimpan. Coba lagi.
          </p>
        )}
        <div className="flex justify-end gap-2">
          {editing ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setEditing(false)}
                disabled={saving}
              >
                Batal
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={saving}
                onClick={() => void save({ value: draft.trim() || null })}
              >
                {saving ? "Menyimpan…" : "Simpan"}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDraft(cell.value ?? "");
                  setEditing(true);
                }}
              >
                Ubah isi
              </Button>
              {(cell.status === "needs_check" || cell.status === "catalog") && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={saving}
                  onClick={() => void save({ verified: true })}
                >
                  Tandai benar
                </Button>
              )}
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

const KINDS: Array<{ value: ValueKind; label: string }> = [
  { value: "text", label: "Teks singkat" },
  { value: "number", label: "Angka" },
  { value: "list", label: "Daftar" },
];

function AddColumnDialog({
  open,
  onOpenChange,
  projectId,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  projectId: number;
  onAdded: () => void;
}) {
  const [label, setLabel] = useState("");
  const [instruction, setInstruction] = useState("");
  const [kind, setKind] = useState<ValueKind>("text");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const valid = label.trim().length > 0 && instruction.trim().length >= 4;

  async function submit() {
    if (!valid || busy) return;
    setBusy(true);
    setFailed(false);
    const res = await fetch(`/api/review/${projectId}/columns`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: label.trim(),
        instruction: instruction.trim(),
        valueKind: kind,
      }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setFailed(true);
      return;
    }
    setLabel("");
    setInstruction("");
    setKind("text");
    onOpenChange(false);
    onAdded();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tambah kolom</DialogTitle>
          <DialogDescription>
            Isinya dicari di abstrak setiap paper yang masuk, lengkap dengan
            kutipannya.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="col-label"
              className="text-body font-medium text-ink-12"
            >
              Nama kolom
            </label>
            <Input
              id="col-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Mis. Ukuran dataset"
              maxLength={60}
            />
          </div>
          <div className="flex flex-col gap-2">
            <label
              htmlFor="col-instruction"
              className="text-body font-medium text-ink-12"
            >
              Apa yang dicari
            </label>
            <Textarea
              id="col-instruction"
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="Mis. Berapa banyak data yang dipakai untuk melatih model"
              maxLength={400}
              className="min-h-20"
            />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-body font-medium text-ink-12">
              Bentuk isi
            </span>
            <Select value={kind} onValueChange={(v) => setKind(v as ValueKind)}>
              <SelectTrigger aria-label="Bentuk isi" className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {KINDS.map((k) => (
                  <SelectItem key={k.value} value={k.value}>
                    {k.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {failed && (
            <p className="text-meta text-danger-ink">
              Kolom belum bisa ditambahkan. Coba lagi.
            </p>
          )}
        </DialogBody>
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={busy}
          >
            Batal
          </Button>
          <Button onClick={() => void submit()} disabled={!valid || busy}>
            {busy ? "Menambahkan…" : "Tambah kolom"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MatrixSkeleton({ rows }: { rows: number }) {
  return (
    <div className="overflow-hidden rounded-lg bg-raised shadow-card">
      <div className="flex h-11 items-center gap-4 border-b-[0.5px] border-line px-4">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="ml-auto h-3 w-24" />
        <Skeleton className="h-3 w-24" />
      </div>
      {Array.from({ length: rows }, (_, i) => `row-${i}`).map((id) => (
        <div
          key={id}
          className="flex h-17 items-center gap-4 border-b-[0.5px] border-line px-4 last:border-b-0"
        >
          <div className="flex w-[300px] flex-col gap-2">
            <Skeleton className="h-3.5 w-11/12" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-3 w-40" />
        </div>
      ))}
    </div>
  );
}
