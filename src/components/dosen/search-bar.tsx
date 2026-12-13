"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  MagnifyingGlassIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "@/components/icons";
import { ProgramCombobox } from "@/components/profile/profile-controls";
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
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Spinner } from "@/components/ui/spinner";
import {
  ACTIVE_OPTIONS,
  activeLecturerFilters,
  type LecturerFilters,
  MIN_OPTIONS,
  NO_FILTERS,
  SORT_OPTIONS,
} from "@/lib/research/lecturers/filters";
import { cn } from "@/lib/utils";
import { TAP } from "./bits";
import { dosenUrl } from "./url";

/** Segment value for "no limit" (Radix toggle items need a non-empty value). */
const ANY = "semua";

export interface ProgramOption {
  value: string;
  label: string;
}

/**
 * Topic field, "Filter" (program studi, activity, experience, order) and "Cari".
 * Everything lives in the URL; the results below are a Suspense boundary keyed by it.
 * Chips under the bar show what is applied and take one filter off each.
 */
export function DosenSearchBar({
  q,
  topic,
  prodi,
  filters,
  programs,
}: {
  q: string;
  topic: { id: string; label: string } | null;
  prodi: string | null;
  filters: LecturerFilters;
  programs: ProgramOption[];
}) {
  const router = useRouter();
  const [text, setText] = useState(q);
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);

  /** The topic part of the URL as it stands (typed text wins over a topic chip). */
  const topicPart = () => ({
    q: text || null,
    topik: text ? null : (topic?.id ?? null),
  });
  const go = (next: Parameters<typeof dosenUrl>[0]) =>
    start(() => router.push(dosenUrl(next)));
  const apply = (patch: { prodi?: string | null; filters?: LecturerFilters }) =>
    go({
      ...topicPart(),
      prodi: patch.prodi !== undefined ? patch.prodi : prodi,
      filters: patch.filters ?? filters,
    });

  const programLabel = programs.find((p) => p.value === prodi)?.label;
  const browsing = !q && !topic;
  const sortLabel = (value: LecturerFilters["sort"]) => {
    const o = SORT_OPTIONS.find((s) => s.value === value);
    return browsing ? o?.browseLabel : o?.label;
  };
  const count = activeLecturerFilters(filters) + (prodi ? 1 : 0);

  const chips: Array<{ key: string; label: string; clear: () => void }> = [];
  if (prodi)
    chips.push({
      key: "prodi",
      label: programLabel ?? prodi,
      clear: () => apply({ prodi: null }),
    });
  if (filters.active)
    chips.push({
      key: "aktif",
      label: `Aktif ${filters.active} tahun terakhir`,
      clear: () => apply({ filters: { ...filters, active: null } }),
    });
  if (filters.minTheses)
    chips.push({
      key: "min",
      label: `${filters.minTheses}+ TA dibimbing`,
      clear: () => apply({ filters: { ...filters, minTheses: null } }),
    });
  if (filters.sort !== "cocok")
    chips.push({
      key: "urut",
      label: `Urut: ${sortLabel(filters.sort)?.toLowerCase()}`,
      clear: () => apply({ filters: { ...filters, sort: "cocok" } }),
    });

  return (
    <div className="flex flex-col gap-2.5">
      <form
        aria-label="Cari dosen"
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          go({ ...topicPart(), prodi, filters });
        }}
      >
        <InputGroup className={cn("min-w-0 flex-1", TAP)}>
          <InputGroupAddon>
            <MagnifyingGlassIcon />
          </InputGroupAddon>
          {topic && !text && (
            <span className="ml-1 inline-flex h-6 max-w-[60%] shrink-0 items-center gap-1 rounded-sm bg-control-raised pr-1 pl-2 text-meta font-medium text-ink-12 shadow-raised">
              <span className="truncate">{topic.label}</span>
              <button
                type="button"
                aria-label="Hapus topik"
                onClick={() => go({ prodi, filters })}
                className="focus-ring relative grid size-4 shrink-0 place-content-center rounded-full text-ink-10 transition-colors duration-150 ease-snappy after:absolute after:-inset-2 hover:text-ink-12 max-md:after:-inset-3.5"
              >
                <XIcon className="size-2.5" />
              </button>
            </span>
          )}
          <InputGroupInput
            name="q"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              topic
                ? "Atau tulis topik lain…"
                : "Topik TA-mu, mis. deteksi hoaks berita"
            }
            aria-label="Topik TA"
            maxLength={200}
            enterKeyHint="search"
            autoComplete="off"
          />
          {text && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                variant="ghost"
                size="icon-2xs"
                aria-label="Kosongkan"
                onClick={() => setText("")}
                className="rounded-full max-md:size-11"
              >
                <XIcon />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            className={cn("flex-1 sm:flex-none", TAP)}
            onClick={() => setOpen(true)}
          >
            <SlidersHorizontalIcon />
            Filter
            {count > 0 && (
              <span className="text-tag text-ink-10 tabular-nums">{count}</span>
            )}
          </Button>
          <Button
            type="submit"
            className={cn("flex-1 sm:flex-none", TAP)}
            disabled={pending}
          >
            {pending ? (
              <>
                <Spinner />
                Mencari…
              </>
            ) : (
              "Cari"
            )}
          </Button>
        </div>
      </form>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map((c) => (
            <FilterChip
              key={c.key}
              selected
              onClick={c.clear}
              aria-label={`Hapus filter ${c.label}`}
              className="max-w-72 max-md:h-11"
            >
              <span className="truncate">{c.label}</span>
              <XIcon className="size-3 text-ink-10" />
            </FilterChip>
          ))}
          {chips.length > 1 && (
            <button
              type="button"
              onClick={() => apply({ prodi: null, filters: NO_FILTERS })}
              className="focus-ring ml-1 rounded-sm text-meta text-brand-ink max-md:min-h-11"
            >
              Hapus semua
            </button>
          )}
        </div>
      )}

      <FilterDialog
        open={open}
        onOpenChange={setOpen}
        prodi={prodi}
        prodiLabel={programLabel}
        filters={filters}
        browsing={browsing}
        onApply={(next) => {
          setOpen(false);
          apply(next);
        }}
      />
    </div>
  );
}

/**
 * "Filter dosen": edits a draft and applies it on "Terapkan". A dialog on desktop,
 * a bottom sheet on phones (DialogContent does both).
 */
function FilterDialog({
  open,
  onOpenChange,
  prodi,
  prodiLabel,
  filters,
  browsing,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prodi: string | null;
  prodiLabel?: string;
  filters: LecturerFilters;
  browsing: boolean;
  onApply: (next: { prodi: string | null; filters: LecturerFilters }) => void;
}) {
  const [draftProdi, setDraftProdi] = useState(prodi);
  const [draft, setDraft] = useState(filters);
  // A fresh draft from what is applied every time the dialog opens.
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  const key = `${prodi}|${JSON.stringify(filters)}`;
  if (open && openedFor !== key) {
    setOpenedFor(key);
    setDraftProdi(prodi);
    setDraft(filters);
  }
  if (!open && openedFor !== null) setOpenedFor(null);

  const changed =
    draftProdi !== null ||
    draft.active !== null ||
    draft.minTheses !== null ||
    draft.sort !== "cocok";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Filter dosen</DialogTitle>
          <DialogDescription>
            Semua dihitung dari TA yang pernah dibimbing di katalog.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="gap-5">
          <Field label="Program studi">
            <ProgramCombobox
              value={draftProdi}
              label={draftProdi === prodi ? prodiLabel : undefined}
              allLabel="Semua prodi"
              onChange={(p) => setDraftProdi(p.value)}
              onClear={() => setDraftProdi(null)}
              className={TAP}
            />
          </Field>

          <Field
            label="Aktif membimbing"
            hint="Pernah membimbing TA dalam rentang ini."
          >
            <Segmented
              value={String(draft.active ?? ANY)}
              onValueChange={(v) =>
                setDraft({
                  ...draft,
                  active:
                    v === ANY ? null : (Number(v) as LecturerFilters["active"]),
                })
              }
              aria-label="Aktif membimbing"
              className="max-w-full overflow-x-auto max-md:h-11 max-md:w-full"
            >
              {ACTIVE_OPTIONS.map((o) => (
                <SegmentedItem
                  key={o.label}
                  value={String(o.value ?? ANY)}
                  className="max-md:h-9 max-md:flex-1"
                >
                  {o.label}
                </SegmentedItem>
              ))}
            </Segmented>
          </Field>

          <Field
            label="Pengalaman"
            hint="Jumlah TA yang pernah dibimbing, sebagai pembimbing 1 atau 2."
          >
            <Segmented
              value={String(draft.minTheses ?? ANY)}
              onValueChange={(v) =>
                setDraft({
                  ...draft,
                  minTheses:
                    v === ANY
                      ? null
                      : (Number(v) as LecturerFilters["minTheses"]),
                })
              }
              aria-label="Pengalaman"
              className="max-w-full overflow-x-auto max-md:h-11 max-md:w-full"
            >
              {MIN_OPTIONS.map((o) => (
                <SegmentedItem
                  key={o.label}
                  value={String(o.value ?? ANY)}
                  className="max-md:h-9 max-md:flex-1"
                >
                  {o.label}
                </SegmentedItem>
              ))}
            </Segmented>
          </Field>

          <Field label="Urutkan">
            <RadioGroup
              value={draft.sort}
              onValueChange={(v) =>
                setDraft({ ...draft, sort: v as LecturerFilters["sort"] })
              }
              aria-label="Urutkan"
              className="gap-0"
            >
              {SORT_OPTIONS.map((o) => (
                <label
                  key={o.value}
                  className={cn(
                    "flex min-h-9 cursor-pointer items-center gap-2.5 text-body max-md:min-h-11",
                    draft.sort === o.value ? "text-ink-12" : "text-ink-11",
                  )}
                >
                  <RadioGroupItem value={o.value} />
                  {browsing ? o.browseLabel : o.label}
                </label>
              ))}
            </RadioGroup>
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setDraftProdi(null);
              setDraft(NO_FILTERS);
            }}
            disabled={!changed}
          >
            Reset
          </Button>
          <Button
            onClick={() => onApply({ prodi: draftProdi, filters: draft })}
          >
            Terapkan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-0.5">
        <span className="text-body font-medium text-ink-12">{label}</span>
        {hint && <span className="text-meta text-ink-10">{hint}</span>}
      </div>
      {children}
    </div>
  );
}
