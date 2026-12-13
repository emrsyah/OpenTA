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
  ChartBarIcon,
  FileTextIcon,
  LayoutIcon,
  LightningIcon,
  ListChecksIcon,
  QuotesIcon,
  SlidersHorizontalIcon,
  StopIcon,
  TableIcon,
} from "@/components/icons";
import { QuotaNote } from "@/components/quota/quota";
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
  laporan: ChartBarIcon,
  tabel: TableIcon,
  bab2: FileTextIcon,
  sitasi: QuotesIcon,
};

const ESTIMATE: Record<AnswerDepth, string> = {
  cepat: "Membaca ±10 abstrak teratas · sekitar 10 detik",
  mendalam:
    "Menyaring sampai 120 paper dari beberapa pencarian, lalu menghitung · sekitar 20 detik",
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
    /** While an answer streams, the send button becomes a stop button. */
    onStop?: () => void;
    /** "dock": the thread's follow-up composer (tighter padding, one row). */
    variant?: "page" | "dock";
    placeholder?: string;
  }
>(function Composer(
  {
    text,
    onTextChange,
    options,
    onOptionsChange,
    onSubmit,
    busy,
    onStop,
    variant = "page",
    placeholder = "Contoh: metode apa yang paling sering dipakai untuk deteksi hoaks bahasa Indonesia, dan seberapa bagus hasilnya?",
  },
  ref,
) {
  const dock = variant === "dock";
  const stoppable = busy && !!onStop;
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
        className={cn(
          "flex flex-col rounded-xl bg-raised shadow-card transition-shadow duration-150 ease-snappy focus-within:shadow-[0_0_0_1px_var(--color-ink-9),var(--elev-card)]",
          dock ? "gap-2 pt-3 pr-3 pb-3 pl-3.5" : "gap-3 px-4 pt-4 pb-3",
        )}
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
          enterKeyHint="send"
          rows={dock ? 1 : 2}
          placeholder={placeholder}
          className={cn(
            "field-sizing-content w-full resize-none bg-transparent text-base text-ink-12 outline-none placeholder:text-ink-10 md:text-read",
            dock ? "max-h-40 min-h-7" : "max-h-60 min-h-16",
          )}
        />
        <div className="flex items-center gap-2">
          {/* One row: on a narrow phone the tools scroll sideways instead of wrapping. The
              padding keeps their focus rings and 44px hit areas inside the scroller. */}
          <div className="-mx-1 -my-2 flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto overscroll-x-contain px-1 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
                iconOnly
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
            <QuotaNote
              action="tanya"
              quiet
              compact
              className="text-tag max-md:hidden"
              fallback={
                <span className="hidden text-tag text-ink-10 md:pointer-fine:inline">
                  Enter untuk kirim
                </span>
              }
            />
            <button
              type={stoppable ? "button" : "submit"}
              disabled={!ready && !stoppable}
              onClick={stoppable ? onStop : undefined}
              aria-label={stoppable ? "Hentikan jawaban" : "Kirim"}
              className={cn(
                "focus-ring relative grid size-8 shrink-0 place-content-center rounded-md transition-[background-color,color,scale] duration-150 ease-snappy after:absolute after:-inset-1.5 motion-safe:active:scale-[0.94] max-md:size-10 max-md:after:-inset-0.5 max-md:[&>svg]:size-4.5",
                ready || stoppable
                  ? "bg-primary-bg text-primary-fg shadow-primary hover:bg-primary-hover"
                  : "bg-well text-ink-9",
              )}
            >
              {stoppable ? (
                <StopIcon weight="fill" className="size-3.5" />
              ) : (
                <ArrowUpIcon className="size-4" />
              )}
            </button>
          </div>
        </div>
      </form>
      <QuotaNote
        action="tanya"
        quiet
        compact
        className="px-1 text-tag md:hidden"
      />
      {text.trim() && (
        <p className="px-1 text-tag text-ink-10">{ESTIMATE[options.depth]}</p>
      )}
    </div>
  );
});

/** DESIGN.md "Tool composer": 28px, control-raised, 14px icon, value 13/500, caret; well while open. */
const ToolButton = forwardRef<
  HTMLButtonElement,
  ComponentProps<"button"> & {
    icon: ReactNode;
    badge?: number;
    /** Narrow phones show the icon instead of the label (it stays for screen readers). */
    iconOnly?: boolean;
  }
>(function ToolButton(
  { icon, badge, iconOnly, children, className, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        "focus-ring relative inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-control-raised px-2 text-meta font-medium whitespace-nowrap text-ink-12 shadow-raised select-none",
        "transition-[background-color,scale] duration-150 ease-snappy hover:bg-control-hover motion-safe:active:scale-[0.96] data-[state=open]:bg-well data-[state=open]:shadow-none",
        "after:absolute after:-inset-y-2 after:inset-x-0 pointer-fine:after:hidden",
        "[&>svg]:size-3.5 [&>svg]:text-ink-10",
        // Phones: a taller chip with its label at the 15px floor. On a narrow phone each
        // tool shows either its label or (iconOnly) its icon, and no caret, so all three
        // fit next to the send button without scrolling.
        "max-md:h-8 max-md:gap-1 max-md:px-2.5 max-md:text-[15px] max-md:after:-inset-y-1.5",
        !iconOnly && "max-sm:[&>svg:first-child]:hidden",
        className,
      )}
      {...props}
    >
      {icon}
      <span className={iconOnly ? "max-sm:sr-only" : undefined}>
        {children}
      </span>
      {badge !== undefined && (
        <span className="grid h-4 min-w-4 place-content-center rounded-full bg-primary-bg px-1 text-[11px] leading-none text-primary-fg tabular-nums">
          {badge}
        </span>
      )}
      <CaretDownIcon className="size-3 text-ink-9 max-sm:hidden" />
    </button>
  );
});
