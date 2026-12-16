"use client";

import { nanoid } from "nanoid";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import type { ChatFilters } from "@/components/chat";
import {
  ArrowsDownUpIcon,
  ChatCenteredTextIcon,
  FileMagnifyingGlassIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
  XIcon,
} from "@/components/icons";
import { TopBar } from "@/components/shell/top-bar";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { FilterChip } from "@/components/ui/chip";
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
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Pagination } from "@/components/ui/pagination";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { authClient, signInGoogle } from "@/lib/auth/client";
import { DEFAULT_ASK } from "@/lib/research/answer-options";
import {
  type BrowseState,
  browseHref,
  isDefaultKinds,
  MAX_QUERY,
  NO_BROWSE_FILTERS,
  PAGE_SIZE,
  parseBrowseParams,
  SORTS,
  sortLabel,
} from "@/lib/research/browse/params";
import type { BrowseData, BrowseItem } from "@/lib/research/browse/types";
import { KIND_LABEL, THESIS_KINDS } from "@/lib/research/catalog-meta";
import { cn } from "@/lib/utils";
import { type BrowsePatch, Facets } from "./facets";
import { InsightStrip } from "./insight";
import { NoResults } from "./no-results";
import { Preview } from "./preview";
import { ResultRow } from "./result-row";

const fmt = (n: number) => n.toLocaleString("id-ID");
/** Container widths (px) for three columns, and for facets + list. */
const WIDE = 1100;
const MID = 760;
const TYPE_DEBOUNCE_MS = 500;
const MAX_PAGES = 50;

/** Width of an element, observed (null before the first measure, e.g. during SSR). */
function useWidth(ref: React.RefObject<HTMLElement | null>): number | null {
  const [width, setWidth] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

function filterChips(
  state: BrowseState,
  programLabel: (key: string) => string,
): Array<{ key: string; label: string; patch: Partial<BrowseState> }> {
  const chips: Array<{
    key: string;
    label: string;
    patch: Partial<BrowseState>;
  }> = [];
  if (!isDefaultKinds(state.kinds))
    chips.push({
      key: "jenis",
      label: state.kinds.map((k) => KIND_LABEL[k]).join(", "),
      patch: { kinds: [...THESIS_KINDS] },
    });
  if (state.yearFrom || state.yearTo)
    chips.push({
      key: "tahun",
      label:
        state.yearFrom && state.yearTo
          ? state.yearFrom === state.yearTo
            ? String(state.yearFrom)
            : `${state.yearFrom}–${state.yearTo}`
          : state.yearFrom
            ? `Sejak ${state.yearFrom}`
            : `Sampai ${state.yearTo}`,
      patch: { yearFrom: null, yearTo: null },
    });
  for (const p of state.programs)
    chips.push({
      key: `prodi-${p}`,
      label: programLabel(p),
      patch: { programs: state.programs.filter((x) => x !== p) },
    });
  if (state.supervisor)
    chips.push({
      key: "dosen",
      label: state.supervisor,
      patch: { supervisor: null },
    });
  if (state.online)
    chips.push({
      key: "online",
      label: "Bisa dibuka online",
      patch: { online: false },
    });
  return chips;
}

/** Sort choices for the current mode: without a query, "relevan" reads as newest first. */
function sortChoices(hasQuery: boolean) {
  return hasQuery
    ? SORTS
    : SORTS.filter((s) => s.value !== "terbaru").map((s) => ({
        ...s,
        label: sortLabel(s.value, false),
      }));
}

/** The filter and sort fields of a state, as a patch. */
const filterPatch = (s: BrowseState): Partial<BrowseState> => ({
  kinds: s.kinds,
  yearFrom: s.yearFrom,
  yearTo: s.yearTo,
  programs: s.programs,
  supervisor: s.supervisor,
  online: s.online,
  sort: s.sort,
});

export function BrowseView({ data }: { data: BrowseData }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const state = data.state;
  const rootRef = useRef<HTMLDivElement>(null);
  const width = useWidth(rootRef);
  /** "Tanpa hasil" has its own right column, so it uses the preview's space too. */
  const threeColumns = !data.gap && data.items.length > 0;
  const wide = threeColumns && width !== null && width >= WIDE;
  const mid = width === null || width >= MID;

  // ── Navigation (filters live in the URL; the server renders each state) ──
  // Changes build on the last *requested* state, not the last rendered one, so two
  // clicks during one slow load both count. The server's answer resets it.
  const requested = useRef(state);
  useEffect(() => {
    requested.current = state;
  }, [state]);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navigate = useCallback(
    (input: BrowsePatch, mode: "push" | "replace" = "push") => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = null;
      const patch =
        typeof input === "function" ? input(requested.current) : input;
      if (!Object.keys(patch).length) return;
      const href = browseHref(requested.current, patch);
      requested.current = parseBrowseParams(
        new URL(href, window.location.origin).searchParams,
      );
      startTransition(() => {
        if (mode === "replace") router.replace(href, { scroll: false });
        else router.push(href, { scroll: false });
      });
    },
    [router],
  );

  // Back to the top of the panel when the result set or page changes.
  const firstRender = useRef(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the server data changes
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    document
      .getElementById("panel-scroll")
      ?.scrollTo({ top: 0, behavior: "instant" });
  }, [data]);

  // ── Search box: submit at once; typing searches after a pause ──
  const [text, setText] = useState(state.q);
  /** Last query this box sent; a different server query came from elsewhere (back, a link). */
  const sent = useRef(state.q);
  /** Inside a typing run: the first change is a history entry, the rest replace it. */
  const typed = useRef(false);
  useEffect(() => {
    if (state.q !== sent.current) {
      sent.current = state.q;
      setText(state.q);
    }
  }, [state.q]);
  useEffect(() => {
    const q = text.replace(/\s+/g, " ").trim();
    if (q === sent.current) return;
    const t = setTimeout(() => {
      typingTimer.current = null;
      if (q === sent.current) return;
      sent.current = q;
      navigate({ q }, typed.current ? "replace" : "push");
      typed.current = true;
    }, TYPE_DEBOUNCE_MS);
    typingTimer.current = t;
    return () => clearTimeout(t);
  }, [text, navigate]);
  const submitSearch = () => {
    const q = text.replace(/\s+/g, " ").trim();
    typed.current = false;
    if (q !== sent.current) {
      sent.current = q;
      navigate({ q });
    }
  };

  // ── Selection (client only: ?pilih= kept with replaceState, no server round trip) ──
  const pool: BrowseItem[] = [...data.items, ...(data.gap?.nearest ?? [])];
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  useEffect(() => {
    const pilih = Number(
      new URLSearchParams(window.location.search).get("pilih"),
    );
    setSelectedId(pilih > 0 ? pilih : null);
  }, []);
  const selected =
    pool.find((i) => i.id === selectedId) ??
    (data.gap ? null : (data.items[0] ?? null));
  const explicit = selectedId !== null && selected?.id === selectedId;

  const select = (item: BrowseItem) => {
    setSelectedId(item.id);
    const url = new URL(window.location.href);
    url.searchParams.set("pilih", String(item.id));
    window.history.replaceState(window.history.state, "", url);
    if (!wide) setSheetOpen(true);
  };
  const clearSelection = () => {
    setSelectedId(null);
    setSheetOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.delete("pilih");
    window.history.replaceState(window.history.state, "", url);
  };

  // ── Hand the question to Beranda (same filters as scope) ──
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const askBeranda = () => {
    if (sessionPending) return;
    if (!session?.user) {
      toast.error("Masuk dulu untuk bertanya", {
        id: "auth-required",
        action: {
          label: "Masuk",
          onClick: () => {
            toast.dismiss("auth-required");
            signInGoogle();
          },
        },
      });
      return;
    }
    const filters: ChatFilters = {
      scope: data.scope ?? DEFAULT_ASK.filters,
      depth: DEFAULT_ASK.depth,
      format: DEFAULT_ASK.format,
    };
    const params = new URLSearchParams({
      q: state.q,
      mode: "ai",
      filters: JSON.stringify(filters),
    });
    router.push(`/${nanoid()}?${params.toString()}`);
  };

  const [facetsOpen, setFacetsOpen] = useState(false);
  const [allOpen, setAllOpen] = useState(false);
  const programLabel = (key: string) =>
    data.facets.programs.find((p) => p.value === key)?.label ?? key;
  const chips = filterChips(state, programLabel);
  const hasQuery = !!state.q;
  const countNote = hasQuery
    ? `Jumlah dihitung dari ${fmt(data.total)} hasil teratas.`
    : "Jumlah dihitung dari semua TA di katalog.";
  const facets = (
    <Facets
      facets={data.facets}
      state={state}
      onChange={(patch) => navigate(patch)}
      countNote={countNote}
      onOpenAll={() => {
        setFacetsOpen(false);
        setAllOpen(true);
      }}
    />
  );
  const clearAll = () => navigate(NO_BROWSE_FILTERS);

  const showGap = !!data.gap;
  const pageCount = Math.min(MAX_PAGES, Math.ceil(data.total / PAGE_SIZE));

  return (
    <>
      <TopBar>
        <Breadcrumb items={[{ label: "Jelajah" }]} />
      </TopBar>
      <div
        ref={rootRef}
        className="@container flex-1 px-5 pt-4 pb-10 md:px-6 md:pt-6"
      >
        <div
          className={cn(
            "grid items-start gap-6",
            "@min-[760px]:grid-cols-[232px_minmax(0,1fr)]",
            threeColumns &&
              "@min-[1100px]:grid-cols-[232px_minmax(0,1fr)_400px]",
          )}
        >
          {/* Facets: a column from 760px, a sheet below that. */}
          <aside
            aria-label="Saring"
            className="sticky top-16 hidden max-h-[calc(100svh-6rem)] overflow-y-auto pt-1 pr-1 pb-6 @min-[760px]:block"
          >
            {mid && facets}
          </aside>

          <section
            aria-label="Hasil"
            className="@container flex min-w-0 flex-col gap-4"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitSearch();
              }}
            >
              <InputGroup className="h-10 max-md:h-11">
                <InputGroupAddon>
                  <MagnifyingGlassIcon />
                </InputGroupAddon>
                <InputGroupInput
                  type="search"
                  value={text}
                  maxLength={MAX_QUERY}
                  onChange={(e) => setText(e.target.value)}
                  onBlur={() => {
                    typed.current = false;
                  }}
                  placeholder="Cari judul, topik, metode, atau dosen…"
                  aria-label="Cari di katalog TA"
                  className="text-body"
                />
                {text && (
                  <InputGroupAddon align="inline-end">
                    <button
                      type="button"
                      onClick={() => setText("")}
                      aria-label="Hapus pencarian"
                      className="focus-ring grid size-7 place-content-center rounded-md text-ink-10 hover:text-ink-12 max-md:size-11"
                    >
                      <XIcon className="size-3.5" />
                    </button>
                  </InputGroupAddon>
                )}
              </InputGroup>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              <p
                className="mr-auto text-meta text-ink-10 tabular-nums"
                aria-live="polite"
              >
                {pending
                  ? "Memuat…"
                  : hasQuery
                    ? data.gap?.reason === "filters"
                      ? "0 hasil"
                      : data.gap
                        ? "0 TA memuat semua kata"
                        : state.sort === "relevan"
                          ? `${fmt(data.total)} hasil paling relevan`
                          : `${fmt(data.total)} hasil paling relevan, ${sortLabel(state.sort, true).toLowerCase()} dulu`
                    : `${fmt(data.total)} TA`}
              </p>
              {hasQuery && !showGap && (
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={askBeranda}
                  className="max-md:h-11"
                >
                  <ChatCenteredTextIcon />
                  Tanya di Beranda
                </Button>
              )}
              {!showGap && data.items.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="xs"
                      className="max-md:h-11"
                      aria-label={`Urutkan: ${sortLabel(state.sort, hasQuery)}`}
                    >
                      <ArrowsDownUpIcon />
                      {sortLabel(state.sort, hasQuery)}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuLabel>Urutkan</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                      value={state.sort}
                      onValueChange={(v) =>
                        navigate({ sort: v as BrowseState["sort"] })
                      }
                    >
                      {sortChoices(hasQuery).map((s) => (
                        <DropdownMenuRadioItem key={s.value} value={s.value}>
                          {s.label}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              <Button
                variant="secondary"
                size="xs"
                onClick={() => setFacetsOpen(true)}
                className={cn(
                  "max-md:h-11",
                  // Before the first measure, a viewport guess so phones get it from SSR.
                  width === null ? "md:hidden" : mid && "hidden",
                )}
              >
                <FunnelIcon />
                Saring
                {chips.length > 0 && (
                  <span className="text-tag text-ink-10 tabular-nums">
                    {chips.length}
                  </span>
                )}
              </Button>
            </div>

            {chips.length > 0 && (
              <div className="-mt-1 flex flex-wrap items-center gap-1.5">
                {chips.map((c) => (
                  <FilterChip
                    key={c.key}
                    selected
                    onClick={() => navigate(c.patch)}
                    aria-label={`Hapus filter ${c.label}`}
                    className="max-w-60 max-md:h-11"
                  >
                    <span className="truncate">{c.label}</span>
                    <XIcon className="size-3 text-ink-10" />
                  </FilterChip>
                ))}
                {chips.length > 1 && (
                  <button
                    type="button"
                    onClick={clearAll}
                    className="focus-ring ml-1 rounded-sm text-meta text-brand-ink max-md:min-h-11"
                  >
                    Hapus semua
                  </button>
                )}
              </div>
            )}

            <div
              aria-busy={pending}
              className={cn(
                "flex flex-col gap-4 transition-opacity duration-200 ease-snappy",
                pending && "opacity-60",
              )}
            >
              {state.showAll && hasQuery && (
                <p className="rounded-md bg-well px-3 py-2 text-meta text-ink-11">
                  Tidak ada TA yang memuat semua kata pencarianmu. Ini TA yang
                  maknanya paling dekat.
                </p>
              )}

              {!showGap &&
                data.insight &&
                data.total > 0 &&
                state.page === 1 && (
                  <InsightStrip
                    insight={data.insight}
                    total={data.total}
                    scopeLabel={hasQuery ? "hasil" : "TA"}
                  />
                )}

              {showGap && data.gap ? (
                <NoResults
                  gap={data.gap}
                  state={state}
                  onPatch={(patch) => navigate(patch)}
                  onOpen={select}
                  showAllHref={
                    data.gap.reason === "keywords"
                      ? browseHref(state, { showAll: true })
                      : null
                  }
                />
              ) : data.items.length === 0 ? (
                <EmptyState
                  icon={<FileMagnifyingGlassIcon />}
                  title="Tidak ada TA dengan filter ini"
                  description="Longgarkan tahun, jenis, atau program studi."
                  action={
                    chips.length > 0 ? (
                      <Button variant="secondary" size="xs" onClick={clearAll}>
                        Hapus filter
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <>
                  <ul className="-mx-3 flex flex-col gap-0.5 md:-mx-4">
                    {data.items.map((item) => (
                      <ResultRow
                        key={item.id}
                        item={item}
                        selected={
                          wide
                            ? selected?.id === item.id
                            : explicit && selected?.id === item.id && sheetOpen
                        }
                        onSelect={(it) => select(it)}
                      />
                    ))}
                  </ul>
                  {pageCount > 1 && (
                    <Pagination
                      page={state.page}
                      pageSize={PAGE_SIZE}
                      total={Math.min(data.total, MAX_PAGES * PAGE_SIZE)}
                      onPageChange={(page) => navigate({ page })}
                      className="pt-2"
                    />
                  )}
                </>
              )}
            </div>
          </section>

          {/* Preview: a column from 1100px, a sheet below that. */}
          {threeColumns && selected && (
            <aside
              aria-label="Pratinjau"
              className="sticky top-16 hidden h-[calc(100svh-6rem)] overflow-hidden rounded-lg bg-raised shadow-card @min-[1100px]:block"
            >
              <Preview
                key={selected.id}
                item={selected}
                onClose={explicit ? clearSelection : undefined}
              />
            </aside>
          )}
        </div>
      </div>

      <Sheet
        open={sheetOpen && !wide && !!selected}
        onOpenChange={setSheetOpen}
      >
        <SheetContent
          aria-describedby={undefined}
          className="p-0 max-md:h-[85dvh]"
        >
          <SheetTitle className="sr-only">Pratinjau TA</SheetTitle>
          {selected && <Preview item={selected} inSheet />}
        </SheetContent>
      </Sheet>

      <Sheet open={facetsOpen && !mid} onOpenChange={setFacetsOpen}>
        <SheetContent side="left" aria-describedby={undefined}>
          <SheetHeader>
            <SheetTitle>Saring</SheetTitle>
          </SheetHeader>
          <SheetBody className="pb-6">{facets}</SheetBody>
        </SheetContent>
      </Sheet>

      <AllFilters
        open={allOpen}
        onOpenChange={setAllOpen}
        data={data}
        countNote={countNote}
        onApply={(next) => {
          setAllOpen(false);
          if (browseHref(state, next) !== browseHref(state)) navigate(next);
        }}
      />
    </>
  );
}

/**
 * "Semua filter": every facet with its full list (searchable) and the order, on a draft
 * that applies on "Tampilkan hasil". A dialog on desktop, a bottom sheet on phones.
 */
function AllFilters({
  open,
  onOpenChange,
  data,
  countNote,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: BrowseData;
  countNote: string;
  onApply: (patch: Partial<BrowseState>) => void;
}) {
  const [draft, setDraft] = useState(data.state);
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setDraft(data.state);
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }
  const hasQuery = !!data.state.q;
  const dirty =
    browseHref(data.state, filterPatch(draft)) !== browseHref(data.state);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Semua filter</DialogTitle>
          <DialogDescription>{countNote}</DialogDescription>
        </DialogHeader>
        <DialogBody className="gap-6">
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-tag font-medium text-ink-10">
              Urutkan
            </legend>
            <Segmented
              value={draft.sort}
              onValueChange={(v) =>
                setDraft({ ...draft, sort: v as BrowseState["sort"] })
              }
              aria-label="Urutkan"
              className="max-md:h-11 max-md:w-full"
            >
              {sortChoices(hasQuery).map((s) => (
                <SegmentedItem
                  key={s.value}
                  value={s.value}
                  className="max-md:h-9 max-md:flex-1"
                >
                  {s.label}
                </SegmentedItem>
              ))}
            </Segmented>
          </fieldset>
          <Facets
            facets={data.facets}
            state={draft}
            expanded
            countNote=""
            onChange={(patch) =>
              setDraft((d) => ({
                ...d,
                ...(typeof patch === "function" ? patch(d) : patch),
              }))
            }
          />
        </DialogBody>
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() =>
              setDraft({ ...draft, ...NO_BROWSE_FILTERS, sort: "relevan" })
            }
          >
            Reset
          </Button>
          <Button onClick={() => onApply(filterPatch(draft))} disabled={!dirty}>
            Tampilkan hasil
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
