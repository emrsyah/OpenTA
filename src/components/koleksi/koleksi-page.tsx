"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowRightIcon,
  BookmarkSimpleIcon,
  CaretDownIcon,
  ChartBarIcon,
  CheckIcon,
  CopyIcon,
  DotsThreeIcon,
  FilesIcon,
  MagnifyingGlassIcon,
  PencilSimpleIcon,
  PlusIcon,
  TrashIcon,
  WarningCircleIcon,
  XIcon,
} from "@/components/icons";
import { TopBar } from "@/components/shell/top-bar";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { koleksi, useLibrary } from "@/hooks/use-koleksi";
import { useMediaQuery } from "@/hooks/use-media-query";
import { signInGoogle } from "@/lib/auth/client";
import { apaList } from "@/lib/cite";
import { filterPapers, type Sort, sortPapers } from "@/lib/koleksi/aggregate";
import type { KoleksiPaper, ReviewProjectRef } from "@/lib/koleksi/types";
import { cn } from "@/lib/utils";
import { CollectionNameDialog } from "./collection-name-dialog";
import { CollectionRail } from "./collection-rail";
import { EmptyKoleksi } from "./empty-koleksi";
import { InsightPanel } from "./insight-panel";
import { HIT_AREA, PaperItem, PaperItemSkeleton } from "./paper-item";
import { failed, SaveToCollection } from "./save-to-collection";
import { useCopy } from "./use-copy";

const SORT_LABEL: Record<Sort, string> = {
  saved: "terakhir disimpan",
  newest: "tahun terbaru",
  title: "judul A–Z",
};

/**
 * /koleksi (DESIGN.md §3 "Koleksi"): rail 228 · list with its own bulk bar · panel 316.
 * Below 1280px the panel is a sheet; below 768px the rail is too (bottom sheets on phones).
 * The chosen collection lives in `?k=` so back/forward and links work.
 */
export function KoleksiPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { data, error, isLoading, mutate, signedIn, authPending } =
    useLibrary();
  const wide = useMediaQuery("(min-width: 1280px)");
  const md = useMediaQuery("(min-width: 768px)");

  const collections = data?.collections ?? [];
  const papers = data?.papers ?? [];
  const kParam = Number(params.get("k")) || null;
  // A deleted or foreign id falls back to everything saved.
  const selected =
    kParam !== null && collections.some((k) => k.id === kParam) ? kParam : null;
  const current = collections.find((k) => k.id === selected) ?? null;
  const viewName = current?.name ?? "Semua tersimpan";

  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("saved");
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [railOpen, setRailOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [unsaving, setUnsaving] = useState<number[] | null>(null);

  const select = useCallback(
    (id: number | null) => {
      setRailOpen(false);
      router.replace(id === null ? pathname : `${pathname}?k=${id}`, {
        scroll: false,
      });
    },
    [router, pathname],
  );

  // A new view starts with nothing picked and no search.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset when the view changes
  useEffect(() => {
    setPicked(new Set());
    setQuery("");
  }, [selected]);

  const inView = useMemo(
    () => filterPapers(papers, selected, ""),
    [papers, selected],
  );
  const shown = useMemo(
    () => sortPapers(filterPapers(inView, null, query), sort),
    [inView, query, sort],
  );
  // Keyed on ids + names only: count changes (every save) must not re-render each row.
  const namesKey = collections
    .map((k) => `${k.id}\u0000${k.name}`)
    .join("\u0001");
  // biome-ignore lint/correctness/useExhaustiveDependencies: namesKey stands for collections
  const names = useMemo(
    () => new Map(collections.map((k) => [k.id, k.name])),
    [namesKey],
  );
  // Picked papers that are still on screen (a removal or a search drops them).
  const pickedShown = shown.filter((p) => picked.has(p.catalogId));

  const onPick = useCallback((id: number, on: boolean) => {
    setPicked((cur) => {
      const next = new Set(cur);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);
  const onRemove = useCallback((id: number) => setUnsaving([id]), []);

  const loading = authPending || (signedIn && isLoading && !data);

  const panel = (
    <InsightPanel
      papers={inView}
      collectionId={selected}
      collectionName={viewName}
      collectionNames={names}
      loading={loading}
    />
  );
  const rail = (
    <CollectionRail
      collections={collections}
      total={papers.length}
      selected={selected}
      onSelect={select}
      onCreate={() => setCreating(true)}
      loading={loading}
    />
  );

  return (
    <>
      <TopBar
        actions={
          signedIn && (
            <>
              {!wide && data && papers.length > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPanelOpen(true)}
                  className="pointer-coarse:h-11"
                >
                  <ChartBarIcon />
                  Isi koleksi
                </Button>
              )}
              {md && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setCreating(true)}
                >
                  <PlusIcon />
                  Koleksi baru
                </Button>
              )}
            </>
          )
        }
      >
        <Breadcrumb
          items={
            // Phones show the collection name as the page heading instead.
            current && md
              ? [
                  { label: "Koleksi", href: "/koleksi" },
                  { label: current.name },
                ]
              : [{ label: "Koleksi" }]
          }
        />
      </TopBar>

      {!authPending && !signedIn ? (
        <div className="mx-auto w-full max-w-130 px-5 py-10">
          <EmptyState
            icon={<BookmarkSimpleIcon />}
            title="Masuk untuk melihat koleksimu"
            description="Paper yang kamu simpan dari Beranda dan katalog tersimpan di akunmu."
            action={
              <Button variant="secondary" size="xs" onClick={signInGoogle}>
                Masuk dengan Google
              </Button>
            }
          />
        </div>
      ) : error && !data ? (
        <div className="mx-auto w-full max-w-130 px-5 py-10">
          <EmptyState
            icon={<WarningCircleIcon />}
            title="Koleksi gagal dimuat"
            description="Periksa koneksimu, lalu muat ulang."
            action={
              <Button variant="secondary" size="xs" onClick={() => mutate()}>
                Coba lagi
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          {md && (
            <aside className="w-57 shrink-0 overflow-y-auto border-r-[0.5px] border-line px-3 pt-1 pb-4">
              {rail}
            </aside>
          )}

          <section
            aria-label={viewName}
            className="flex min-w-0 flex-1 flex-col overflow-y-auto"
          >
            {!loading && papers.length === 0 && selected === null ? (
              <EmptyKoleksi
                existingNames={
                  new Set(collections.map((k) => k.name.toLowerCase()))
                }
              />
            ) : (
              <div className="flex w-full flex-1 flex-col px-3 pb-10 md:px-5">
                <header className="flex items-start gap-3 px-2 pt-2 pb-3">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    {!md && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => setRailOpen(true)}
                        className="-ml-2.5 h-11 self-start text-ink-10"
                      >
                        Ganti koleksi
                        <CaretDownIcon className="text-ink-9" />
                      </Button>
                    )}
                    {loading ? (
                      <Skeleton className="my-0.5 h-7 w-48" />
                    ) : (
                      <h1
                        className="truncate text-page font-medium text-ink-12"
                        title={viewName}
                      >
                        {viewName}
                      </h1>
                    )}
                    <p className="text-meta text-ink-10 tabular-nums">
                      {loading
                        ? " "
                        : `${inView.length.toLocaleString("id-ID")} paper${
                            data?.truncated && selected === null
                              ? " terbaru (sebagian ditampilkan)"
                              : ""
                          }`}
                    </p>
                  </div>
                  {current && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Aksi koleksi ${current.name}`}
                          className="mt-1 pointer-coarse:size-11"
                        >
                          <DotsThreeIcon />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => setRenaming(true)}>
                          <PencilSimpleIcon />
                          Ganti nama
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          onSelect={() => setDeleting(true)}
                        >
                          <TrashIcon />
                          Hapus koleksi
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </header>

                <Toolbar
                  shown={shown}
                  picked={pickedShown}
                  onPickAll={(on) =>
                    setPicked(
                      on ? new Set(shown.map((p) => p.catalogId)) : new Set(),
                    )
                  }
                  onClear={() => setPicked(new Set())}
                  query={query}
                  onQuery={setQuery}
                  sort={sort}
                  onSort={setSort}
                  current={selected}
                  collections={collections}
                  projects={data?.projects ?? null}
                  onUnsave={(ids) => setUnsaving(ids)}
                  disabled={loading}
                />

                {loading ? (
                  <ul className="flex flex-col">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <PaperItemSkeleton key={i} />
                    ))}
                  </ul>
                ) : shown.length ? (
                  <ul className="flex flex-col gap-0.5">
                    {shown.map((p) => (
                      <PaperItem
                        key={p.catalogId}
                        paper={p}
                        selected={picked.has(p.catalogId)}
                        onSelectedChange={onPick}
                        collectionNames={names}
                        currentCollection={selected}
                        onRemove={onRemove}
                      />
                    ))}
                  </ul>
                ) : query ? (
                  <EmptyState
                    className="mx-2 mt-2"
                    icon={<MagnifyingGlassIcon />}
                    title={`Tidak ada paper yang cocok dengan “${query}”`}
                    description="Pencarian melihat judul, penulis, tahun, metode, dan catatan."
                    action={
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => setQuery("")}
                      >
                        Hapus pencarian
                      </Button>
                    }
                  />
                ) : (
                  <EmptyState
                    className="mx-2 mt-2"
                    icon={<FilesIcon />}
                    title="Koleksi ini masih kosong"
                    description="Pilih paper di Semua tersimpan lalu Masukkan ke koleksi, atau simpan langsung dari referensi di Beranda."
                    action={
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => select(null)}
                      >
                        Lihat semua tersimpan
                        <ArrowRightIcon />
                      </Button>
                    }
                  />
                )}
              </div>
            )}
          </section>

          {wide && (papers.length > 0 || loading) && (
            <aside
              aria-label="Isi koleksi"
              className="w-79 shrink-0 overflow-y-auto border-l-[0.5px] border-line"
            >
              {panel}
            </aside>
          )}
        </div>
      )}

      {/* Narrow screens: rail and panel as sheets (bottom sheets on phones). */}
      <Sheet open={railOpen && !md} onOpenChange={setRailOpen}>
        <SheetContent side="left">
          <SheetHeader>
            <SheetTitle>Koleksi</SheetTitle>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pb-6">
            {rail}
          </div>
        </SheetContent>
      </Sheet>
      <Sheet open={panelOpen && !wide} onOpenChange={setPanelOpen}>
        <SheetContent className="md:w-90">
          <SheetHeader>
            <SheetTitle>{viewName}</SheetTitle>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto">{panel}</div>
        </SheetContent>
      </Sheet>

      <CollectionNameDialog
        open={creating}
        onOpenChange={setCreating}
        title="Koleksi baru"
        description="Kelompokkan paper per bab, metode, atau dataset."
        confirmLabel="Buat koleksi"
        onSubmit={async (name) => {
          const k = await koleksi.create(name);
          select(k.id);
        }}
      />
      {current && (
        <CollectionNameDialog
          open={renaming}
          onOpenChange={setRenaming}
          title="Ganti nama koleksi"
          initialName={current.name}
          confirmLabel="Simpan"
          onSubmit={(name) => koleksi.rename(current.id, name)}
        />
      )}
      {current && (
        <ConfirmDialog
          open={deleting}
          onOpenChange={setDeleting}
          title={`Hapus koleksi “${current.name}”?`}
          description={`${current.count} paper di dalamnya tetap tersimpan, beserta catatannya, di Semua tersimpan.`}
          confirmLabel="Hapus koleksi"
          onConfirm={() => {
            const id = current.id;
            select(null);
            koleksi
              .deleteCollection(id)
              .catch(() => failed("Menghapus koleksi"));
          }}
        />
      )}
      <ConfirmDialog
        open={!!unsaving}
        onOpenChange={(o) => !o && setUnsaving(null)}
        title={
          unsaving && unsaving.length > 1
            ? `Hapus ${unsaving.length} paper dari tersimpan?`
            : "Hapus paper ini dari tersimpan?"
        }
        description="Paper keluar dari semua koleksimu, dan catatannya ikut terhapus. Paper di katalog tidak berubah."
        confirmLabel="Hapus"
        onConfirm={() => {
          const ids = unsaving ?? [];
          setUnsaving(null);
          setPicked((cur) => {
            const next = new Set(cur);
            for (const id of ids) next.delete(id);
            return next;
          });
          koleksi.remove(ids, null).catch(() => failed("Menghapus"));
        }}
      />
    </>
  );
}

// ── Toolbar / bulk bar ───────────────────────────────────────────────

/**
 * One 44px row above the list. Nothing picked: select-all, search, sort. Something picked:
 * the bulk bar in its place (same height, so the list never jumps).
 */
function Toolbar({
  shown,
  picked,
  onPickAll,
  onClear,
  query,
  onQuery,
  sort,
  onSort,
  current,
  collections,
  projects,
  onUnsave,
  disabled,
}: {
  shown: KoleksiPaper[];
  picked: KoleksiPaper[];
  onPickAll: (on: boolean) => void;
  onClear: () => void;
  query: string;
  onQuery: (q: string) => void;
  sort: Sort;
  onSort: (s: Sort) => void;
  current: number | null;
  collections: Array<{ id: number; name: string }>;
  projects: ReviewProjectRef[] | null;
  onUnsave: (ids: number[]) => void;
  disabled?: boolean;
}) {
  const [copyState, copy] = useCopy();
  const ids = picked.map((p) => p.catalogId);
  const all = shown.length > 0 && picked.length === shown.length;
  const some = picked.length > 0;

  return (
    <div
      className={cn(
        "sticky top-0 z-10 mb-1 flex min-h-11 items-center gap-2 rounded-lg px-3 py-1.5 md:px-4",
        some ? "bg-well" : "bg-panel",
      )}
    >
      <Checkbox
        checked={all ? true : some ? "indeterminate" : false}
        onCheckedChange={() => onPickAll(!all)}
        disabled={disabled || !shown.length}
        aria-label={all ? "Batalkan semua pilihan" : "Pilih semua paper"}
        className={HIT_AREA}
      />
      {some ? (
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
          <span className="shrink-0 pr-1.5 pl-1 text-body font-medium text-ink-12 tabular-nums">
            {picked.length} dipilih
          </span>
          <SaveToCollection
            catalogIds={ids}
            size="xs"
            label="Masukkan ke koleksi"
            savedLabel="Masukkan ke koleksi"
            align="start"
            className="shrink-0 pointer-coarse:h-11"
          />
          <Button
            variant="ghost"
            size="xs"
            className="shrink-0 pointer-coarse:h-11"
            onClick={() => copy(apaList(picked))}
          >
            {copyState === "done" ? <CheckIcon /> : <CopyIcon />}
            {copyState === "done"
              ? "Tersalin"
              : copyState === "failed"
                ? "Gagal menyalin"
                : "Salin sitasi"}
          </Button>
          {current !== null ? (
            <Button
              variant="ghost"
              size="xs"
              className="shrink-0 pointer-coarse:h-11"
              onClick={() => {
                onClear();
                koleksi
                  .remove(ids, current)
                  .catch(() => failed("Mengeluarkan dari koleksi"));
              }}
            >
              <XIcon />
              Keluarkan
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="xs"
              className="shrink-0 text-danger-ink hover:text-danger-ink pointer-coarse:h-11"
              onClick={() => onUnsave(ids)}
            >
              <TrashIcon />
              Hapus
            </Button>
          )}
          <MoreBulk
            ids={ids}
            current={current}
            collections={collections}
            projects={projects}
            onClear={onClear}
          />
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={onClear}
            aria-label="Batalkan pilihan"
            className="ml-auto shrink-0 pointer-coarse:size-11"
          >
            <XIcon />
          </Button>
        </div>
      ) : (
        <>
          <label className="field relative flex h-8 min-w-0 flex-1 items-center gap-2 px-2.5 md:max-w-80 pointer-coarse:h-11">
            <MagnifyingGlassIcon className="size-3.5 shrink-0 text-ink-10" />
            <input
              type="search"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder="Cari di koleksi ini…"
              aria-label="Cari di koleksi ini"
              disabled={disabled}
              className="h-full min-w-0 flex-1 bg-transparent text-base text-ink-12 outline-none placeholder:text-ink-10 pointer-fine:text-body"
            />
          </label>
          <DropdownMenu>
            <DropdownMenuTrigger
              disabled={disabled}
              className="focus-ring ml-auto flex h-8 shrink-0 items-center gap-1 rounded-md px-1.5 text-body text-ink-10 transition-[color] duration-150 ease-snappy hover:text-ink-12 pointer-coarse:h-11"
            >
              <span className="max-sm:hidden">Urut:</span> {SORT_LABEL[sort]}
              <CaretDownIcon className="size-3 text-ink-9" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuRadioGroup
                value={sort}
                onValueChange={(v) => onSort(v as Sort)}
              >
                {(Object.keys(SORT_LABEL) as Sort[]).map((s) => (
                  <DropdownMenuRadioItem key={s} value={s}>
                    {SORT_LABEL[s].charAt(0).toUpperCase() +
                      SORT_LABEL[s].slice(1)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}
    </div>
  );
}

/** The less frequent bulk actions: move (inside a collection) and add to a review project. */
function MoreBulk({
  ids,
  current,
  collections,
  projects,
  onClear,
}: {
  ids: number[];
  current: number | null;
  collections: Array<{ id: number; name: string }>;
  projects: ReviewProjectRef[] | null;
  onClear: () => void;
}) {
  const targets =
    current !== null ? collections.filter((k) => k.id !== current) : [];
  const hasProjects = !!projects && projects.length > 0;
  if (!targets.length && !hasProjects) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="xs"
          className="shrink-0 pointer-coarse:h-11"
        >
          Lainnya
          <CaretDownIcon className="text-ink-9" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        {current !== null && targets.length > 0 && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <ArrowRightIcon />
              Pindahkan ke koleksi
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="max-h-80 w-60 overflow-y-auto">
              {targets.map((k) => (
                <DropdownMenuItem
                  key={k.id}
                  onSelect={() => {
                    onClear();
                    koleksi
                      .move(ids, current, k.id)
                      .catch(() => failed("Memindahkan"));
                  }}
                >
                  <span className="truncate">{k.name}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
        {hasProjects && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <FilesIcon />
              Tambah ke proyek literatur review
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="max-h-80 w-72 overflow-y-auto">
              {projects.map((p) => (
                <DropdownMenuItem
                  key={p.id}
                  onSelect={async () => {
                    try {
                      const added = await koleksi.addToProject(ids, p.id);
                      toast.success(
                        added
                          ? `${added} paper masuk ke “${p.title}”`
                          : `Semua paper ini sudah ada di “${p.title}”`,
                      );
                    } catch {
                      failed("Menambahkan ke proyek");
                    }
                  }}
                >
                  <span className="min-w-0 flex-1 truncate">{p.title}</span>
                  <span className="text-tag text-ink-10 tabular-nums">
                    {p.papers}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
