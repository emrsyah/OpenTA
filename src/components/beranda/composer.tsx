"use client";

import {
  type ComponentProps,
  type FormEvent,
  forwardRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  ArrowUpIcon,
  CaretDownIcon,
  FileTextIcon,
  LayoutIcon,
  LightningIcon,
  ListChecksIcon,
  QuotesIcon,
  SlidersHorizontalIcon,
  TableIcon,
} from "@/components/icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  type AnswerDepth,
  type AnswerFormat,
  type AskOptions,
  activeFilterCount,
  DEPTHS,
  FORMATS,
  isDepth,
  isFormat,
} from "@/lib/research/answer-options";
import { cn } from "@/lib/utils";
import { FilterPopover } from "./filter-popover";

const FORMAT_ICON: Record<AnswerFormat, typeof LayoutIcon> = {
  otomatis: LayoutIcon,
  singkat: ListChecksIcon,
  tabel: TableIcon,
  bab2: FileTextIcon,
  sitasi: QuotesIcon,
};

const ESTIMATE: Record<AnswerDepth, string> = {
  cepat: "Membaca ±10 abstrak teratas · sekitar 10 detik",
  mendalam:
    "Membaca sampai 50 abstrak dari beberapa pencarian · sekitar 1 menit",
};

/**
 * Beranda composer (DESIGN.md "Composer"): text, then Mode · Filter · Format and the send button.
 * Only controls the agent acts on are shown: no "+" context menu and no Sumber menu until
 * collections and uploads reach the backend.
 */
export const Composer = forwardRef<
  HTMLTextAreaElement,
  {
    text: string;
    onTextChange: (text: string) => void;
    options: AskOptions;
    onOptionsChange: (options: AskOptions) => void;
    onSubmit: () => void;
    busy?: boolean;
  }
>(function Composer(
  { text, onTextChange, options, onOptionsChange, onSubmit, busy },
  ref,
) {
  const ready = text.trim().length > 0 && !busy;
  const filterCount = activeFilterCount(options.filters);
  const depth = DEPTHS.find((d) => d.value === options.depth) ?? DEPTHS[0];
  const format = FORMATS.find((f) => f.value === options.format) ?? FORMATS[0];

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (ready) onSubmit();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <form
        onSubmit={submit}
        className="flex flex-col gap-3 rounded-xl bg-raised px-4 pt-4 pb-3 shadow-card transition-shadow duration-150 ease-snappy focus-within:shadow-[0_0_0_1px_var(--color-ink-9),var(--elev-card)]"
      >
        <label htmlFor="beranda-composer" className="sr-only">
          Pertanyaan
        </label>
        <textarea
          id="beranda-composer"
          ref={ref}
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          onKeyDown={onKeyDown}
          rows={2}
          placeholder="Contoh: metode apa yang paling sering dipakai untuk deteksi hoaks bahasa Indonesia, dan seberapa bagus hasilnya?"
          className="field-sizing-content max-h-60 min-h-16 w-full resize-none bg-transparent text-base text-ink-12 outline-none placeholder:text-ink-10 md:text-read"
        />
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <ToolButton
                  icon={<LightningIcon />}
                  aria-label={`Mode: ${depth.label}`}
                >
                  {depth.label}
                </ToolButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-75" side="top">
                <DropdownMenuRadioGroup
                  value={options.depth}
                  onValueChange={(v) =>
                    isDepth(v) && onOptionsChange({ ...options, depth: v })
                  }
                >
                  {DEPTHS.map((d) => (
                    <DropdownMenuRadioItem
                      key={d.value}
                      value={d.value}
                      className="items-start"
                    >
                      <LightningIcon className="mt-0.5" />
                      <span className="flex min-w-0 flex-col">
                        <span>{d.label}</span>
                        <span className="text-tag font-normal text-ink-10">
                          {d.description}
                        </span>
                      </span>
                      <DropdownMenuShortcut className="mt-0.5">
                        {d.estimate}
                      </DropdownMenuShortcut>
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            <FilterPopover
              value={options.filters}
              onApply={(filters) => onOptionsChange({ ...options, filters })}
            >
              <ToolButton
                icon={<SlidersHorizontalIcon />}
                aria-label={
                  filterCount
                    ? `Filter, ${filterCount} aktif`
                    : "Filter, tidak ada yang aktif"
                }
                badge={filterCount || undefined}
              >
                Filter
              </ToolButton>
            </FilterPopover>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <ToolButton
                  icon={<LayoutIcon />}
                  aria-label={`Format jawaban: ${format.label}`}
                >
                  {format.label}
                </ToolButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-75" side="top">
                <DropdownMenuRadioGroup
                  value={options.format}
                  onValueChange={(v) =>
                    isFormat(v) && onOptionsChange({ ...options, format: v })
                  }
                >
                  {FORMATS.map((f) => {
                    const Icon = FORMAT_ICON[f.value];
                    return (
                      <DropdownMenuRadioItem
                        key={f.value}
                        value={f.value}
                        className={f.description ? "items-start" : undefined}
                      >
                        <Icon
                          className={f.description ? "mt-0.5" : undefined}
                        />
                        <span className="flex min-w-0 flex-col">
                          <span>{f.label}</span>
                          {f.description && (
                            <span className="text-tag font-normal text-ink-10">
                              {f.description}
                            </span>
                          )}
                        </span>
                        {f.info && (
                          <DropdownMenuShortcut>{f.info}</DropdownMenuShortcut>
                        )}
                      </DropdownMenuRadioItem>
                    );
                  })}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <span className="hidden text-tag text-ink-10 pointer-fine:inline">
              Enter untuk kirim
            </span>
            <button
              type="submit"
              disabled={!ready}
              aria-label="Kirim"
              className={cn(
                "focus-ring relative grid size-8 place-content-center rounded-md transition-[background-color,color,scale] duration-150 ease-snappy after:absolute after:-inset-1.5 motion-safe:active:scale-[0.94]",
                ready
                  ? "bg-primary-bg text-primary-fg shadow-primary hover:bg-primary-hover"
                  : "bg-well text-ink-9",
              )}
            >
              <ArrowUpIcon className="size-4" />
            </button>
          </div>
        </div>
      </form>
      {text.trim() && (
        <p className="px-1 text-tag text-ink-10">{ESTIMATE[options.depth]}</p>
      )}
    </div>
  );
});

/** DESIGN.md "Tool composer": 28px, control-raised, 14px icon, value 13/500, caret; well while open. */
const ToolButton = forwardRef<
  HTMLButtonElement,
  ComponentProps<"button"> & { icon: ReactNode; badge?: number }
>(function ToolButton({ icon, badge, children, className, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        "focus-ring relative inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-control-raised px-2 text-meta font-medium whitespace-nowrap text-ink-12 shadow-raised select-none",
        "transition-[background-color,scale] duration-150 ease-snappy hover:bg-control-hover motion-safe:active:scale-[0.96] data-[state=open]:bg-well data-[state=open]:shadow-none",
        "after:absolute after:-inset-y-2 after:inset-x-0 pointer-fine:after:hidden",
        "[&>svg]:size-3.5 [&>svg]:text-ink-10",
        className,
      )}
      {...props}
    >
      {icon}
      {children}
      {badge !== undefined && (
        <span className="grid h-4 min-w-4 place-content-center rounded-full bg-primary-bg px-1 text-[11px] leading-none text-primary-fg tabular-nums">
          {badge}
        </span>
      )}
      <CaretDownIcon className="size-3 text-ink-9" />
    </button>
  );
});
