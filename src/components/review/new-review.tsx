"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PlusIcon, TrashIcon } from "@/components/icons";
import {
  QuotaNote,
  quotaRefusal,
  refreshQuota,
  useQuotaBlocked,
} from "@/components/quota/quota";
import { TopBar } from "@/components/shell/top-bar";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { KIND_LABEL } from "@/lib/research/catalog-meta";
import type { WorkKind } from "@/lib/research/types";
import {
  type CriterionInput,
  isCheckedKind as isChecked,
  KIND_TEXT,
  WORK_KINDS,
  yearLabel,
} from "@/lib/review/shared";

type Row = CriterionInput & { key: number };
type Kind = CriterionInput["kind"];

let nextKey = 1;
const withKey = (c: CriterionInput): Row => ({ ...c, key: nextKey++ });

export function NewReview({
  initialQuestion,
  from,
}: {
  initialQuestion: string;
  from?: string;
}) {
  const router = useRouter();
  const [question, setQuestion] = useState(initialQuestion);
  const [title, setTitle] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [queries, setQueries] = useState<string[]>([]);
  const [proposing, setProposing] = useState(false);
  const kriteriaBlocked = useQuotaBlocked("kriteria");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const proposedFor = useRef("");

  async function propose() {
    const q = question.trim();
    if (q.length < 8 || proposing) return;
    setProposing(true);
    setError(null);
    try {
      const res = await fetch("/api/review/propose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const refused = await quotaRefusal(res);
      if (refused) {
        setError(refused);
        return;
      }
      if (!res.ok) throw new Error();
      refreshQuota();
      const data = (await res.json()) as {
        title: string;
        criteria: CriterionInput[];
        queries: string[];
      };
      proposedFor.current = q;
      setTitle(data.title);
      setRows(data.criteria.map(withKey));
      setQueries(data.queries);
    } catch {
      setError("Kriteria belum bisa disusun. Coba lagi sebentar lagi.");
    } finally {
      setProposing(false);
    }
  }

  // A question sent from Beranda gets its criteria at once.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, on arrival
  useEffect(() => {
    if (initialQuestion.trim().length >= 8) void propose();
  }, []);

  const update = (key: number, patch: Partial<CriterionInput>) =>
    setRows(
      (r) => r?.map((x) => (x.key === key ? { ...x, ...patch } : x)) ?? r,
    );

  const checkedCount = rows?.filter(
    (r) => isChecked(r.kind) && r.label.trim(),
  ).length;
  const canCreate =
    !!rows && !!checkedCount && title.trim().length > 0 && !creating;

  async function create() {
    if (!rows || !canCreate) return;
    setCreating(true);
    setError(null);
    try {
      const criteria = rows
        .filter((r) => r.kind === "year" || r.kind === "type" || r.label.trim())
        .map(({ key: _key, ...c }) =>
          c.kind === "year"
            ? { ...c, label: yearLabel(c.yearFrom ?? null, c.yearTo ?? null) }
            : c.kind === "type"
              ? {
                  ...c,
                  label: `Jenis: ${(c.kinds ?? []).map((k) => KIND_LABEL[k]).join(", ") || "semua"}`,
                }
              : c,
        );
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          question: question.trim(),
          criteria,
          // Queries belong to the question they were written for.
          queries: proposedFor.current === question.trim() ? queries : [],
          origin: { kind: from ? "beranda" : "kosong", ref: from ?? null },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        id?: number;
        error?: string;
      };
      if (!res.ok || !data.id) throw new Error(data.error);
      router.push(`/literatur-review/${data.id}?tab=saring`);
    } catch (e) {
      setError(
        e instanceof Error && e.message
          ? e.message
          : "Proyek belum bisa dibuat. Coba lagi.",
      );
      setCreating(false);
    }
  }

  return (
    <>
      <TopBar>
        <Breadcrumb
          items={[
            { label: "Literatur review", href: "/literatur-review" },
            { label: "Proyek baru" },
          ]}
        />
      </TopBar>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-170 flex-col gap-6 px-5 pt-4 pb-12 md:px-6">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-section font-medium text-ink-12">
              Proyek baru
            </h1>
            <p className="text-body text-ink-10">
              Satu proyek untuk satu pertanyaan riset. Kriteria menentukan paper
              mana yang masuk ke tinjauanmu.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor="question"
              className="text-body font-medium text-ink-12"
            >
              Pertanyaan riset
            </label>
            <Textarea
              id="question"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !rows) {
                  e.preventDefault();
                  void propose();
                }
              }}
              placeholder="Mis. Bagaimana performa IndoBERT untuk analisis sentimen ulasan aplikasi?"
              className="min-h-19"
              maxLength={600}
            />
            {from && <p className="text-meta text-ink-10">Dari Beranda</p>}
            {!rows && (
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <Button
                  variant="secondary"
                  onClick={propose}
                  disabled={
                    question.trim().length < 8 || proposing || kriteriaBlocked
                  }
                >
                  {proposing ? (
                    <>
                      <Spinner />
                      Menyusun kriteria…
                    </>
                  ) : (
                    "Susun kriteria"
                  )}
                </Button>
                <QuotaNote action="kriteria" />
              </div>
            )}
          </div>

          {rows && (
            <>
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="title"
                  className="text-body font-medium text-ink-12"
                >
                  Nama proyek
                </label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={120}
                />
              </div>

              <Card className="gap-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-card-title font-medium text-ink-12">
                      Kriteria
                    </p>
                    <p className="text-meta text-ink-10">
                      Kriteria wajib dicek di setiap abstrak. Tahun dan jenis
                      langsung jadi filter katalog.
                    </p>
                  </div>
                  {proposedFor.current !== question.trim() && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={propose}
                      disabled={proposing}
                    >
                      {proposing ? <Spinner /> : null}
                      Susun ulang
                    </Button>
                  )}
                </div>
                <ol className="flex flex-col gap-2">
                  {rows.map((r, i) => (
                    <CriterionRow
                      key={r.key}
                      n={i + 1}
                      row={r}
                      onChange={(patch) => update(r.key, patch)}
                      onRemove={() =>
                        setRows((x) => x?.filter((y) => y.key !== r.key) ?? x)
                      }
                    />
                  ))}
                </ol>
                <Button
                  variant="ghost"
                  size="sm"
                  className="self-start"
                  onClick={() =>
                    setRows((x) => [
                      ...(x ?? []),
                      withKey({ label: "", kind: "free", required: false }),
                    ])
                  }
                  disabled={rows.length >= 8}
                >
                  <PlusIcon />
                  Tambah kriteria
                </Button>
              </Card>
            </>
          )}

          {error && (
            <EmptyState
              className="bg-danger-tint [&_p:first-of-type]:text-danger-ink"
              title={error}
            />
          )}

          {rows && (
            <div className="flex flex-col-reverse gap-3 border-t-[0.5px] border-line pt-4 sm:flex-row sm:items-center">
              <Button variant="ghost" asChild>
                <Link href="/literatur-review">Batal</Link>
              </Button>
              <p className="text-meta text-ink-10 sm:flex-1 sm:text-right">
                {checkedCount
                  ? "Hingga 80 paper terdekat dari katalog TA"
                  : "Tambahkan minimal satu kriteria topik, metode, atau bebas"}
              </p>
              <Button onClick={create} disabled={!canCreate}>
                {creating ? (
                  <>
                    <Spinner />
                    Mencari paper…
                  </>
                ) : (
                  "Buat proyek"
                )}
              </Button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function CriterionRow({
  n,
  row,
  onChange,
  onRemove,
}: {
  n: number;
  row: Row;
  onChange: (patch: Partial<CriterionInput>) => void;
  onRemove: () => void;
}) {
  return (
    <li className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
      <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-well text-tag text-ink-11 tabular-nums">
        {n}
      </span>
      <div className="min-w-0 flex-1">
        {row.kind === "year" ? (
          <div className="flex items-center gap-2">
            <Input
              type="number"
              inputMode="numeric"
              aria-label="Dari tahun"
              placeholder="Dari"
              value={row.yearFrom ?? ""}
              onChange={(e) =>
                onChange({
                  yearFrom: e.target.value ? Number(e.target.value) : null,
                })
              }
              className="w-24"
            />
            <span className="text-meta text-ink-10">sampai</span>
            <Input
              type="number"
              inputMode="numeric"
              aria-label="Sampai tahun"
              placeholder="Sekarang"
              value={row.yearTo ?? ""}
              onChange={(e) =>
                onChange({
                  yearTo: e.target.value ? Number(e.target.value) : null,
                })
              }
              className="w-24"
            />
          </div>
        ) : row.kind === "type" ? (
          <Select
            value={row.kinds?.[0] ?? ""}
            onValueChange={(v) => onChange({ kinds: [v as WorkKind] })}
          >
            <SelectTrigger aria-label="Jenis karya" className="w-full">
              <SelectValue placeholder="Pilih jenis karya" />
            </SelectTrigger>
            <SelectContent>
              {WORK_KINDS.map((k) => (
                <SelectItem key={k} value={k}>
                  {KIND_LABEL[k]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Input
            aria-label={`Kriteria ${n}`}
            value={row.label}
            placeholder="Mis. Memakai data ulasan berbahasa Indonesia"
            onChange={(e) => onChange({ label: e.target.value })}
            maxLength={200}
          />
        )}
      </div>
      <Select
        value={row.kind}
        onValueChange={(v) => {
          const kind = v as Kind;
          onChange({
            kind,
            required: isChecked(kind) ? row.required : true,
            ...(kind === "type" && !row.kinds?.length
              ? { kinds: ["skripsi"] }
              : {}),
          });
        }}
      >
        <SelectTrigger
          surface="raised"
          aria-label="Jenis kriteria"
          className="w-24"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(KIND_TEXT) as Kind[]).map((k) => (
            <SelectItem key={k} value={k}>
              {KIND_TEXT[k]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {isChecked(row.kind) ? (
        <label className="flex h-9 w-20 shrink-0 items-center gap-2 text-meta text-ink-11">
          <Switch
            checked={row.required}
            onCheckedChange={(v) => onChange({ required: v })}
          />
          Wajib
        </label>
      ) : (
        <span className="flex h-9 w-20 shrink-0 items-center text-meta text-ink-10">
          Filter
        </span>
      )}
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Hapus kriteria ${n}`}
        onClick={onRemove}
        className="text-ink-10"
      >
        <TrashIcon />
      </Button>
    </li>
  );
}
