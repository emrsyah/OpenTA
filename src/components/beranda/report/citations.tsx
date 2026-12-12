"use client";

import {
  Children,
  cloneElement,
  isValidElement,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { ArrowSquareOutIcon } from "@/components/icons";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

/** What a chip needs to know about a cited paper. */
export interface CitedRef {
  n: number;
  title: string;
  authors: string[];
  year: number | null;
  kind?: string;
  abstract: string | null;
  accessLink?: string | null;
  // Reference panel details; present on report papers (and supervisors on newer sources).
  supervisors?: string[];
  methods?: string[];
  data?: string | null;
  metric?: { display: string; quote: string } | null;
}

const CITATION_RE = /\[(\d+(?:\s*,\s*\d+)*)\]/g;

/** Citation numbers used in an answer's text that resolve to a paper, in order of first use. */
export function citedNumbers(
  text: string,
  papers: Map<number, CitedRef>,
): number[] {
  const seen = new Set<number>();
  for (const m of text.matchAll(CITATION_RE))
    for (const s of m[1].split(",")) {
      const n = Number(s.trim());
      if (papers.has(n)) seen.add(n);
    }
  return [...seen];
}

/** "Pratama, R. A." from a catalog name ("Rizky Aditya Pratama"). */
function apaName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return name.trim();
  const family = parts.at(-1) ?? "";
  const cap = (s: string) =>
    s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  const initials = parts
    .slice(0, -1)
    .map((p) => `${p.charAt(0).toUpperCase()}.`)
    .join(" ");
  return `${cap(family)}, ${initials}`;
}

/** APA 7 for a thesis in the Telkom University repository. */
export function apaCitation(p: CitedRef): string {
  const authors = p.authors.map(apaName);
  const who =
    authors.length > 1
      ? `${authors.slice(0, -1).join(", ")}, & ${authors.at(-1)}`
      : (authors[0] ?? "Tanpa nama");
  const kind = p.kind ? ` [${p.kind}, Telkom University]` : "";
  const link = p.accessLink ? ` ${p.accessLink}` : "";
  return `${who} (${p.year ?? "t.t."}). ${p.title.trim()}${kind}.${link}`;
}

/** "Pratama 2023": the first author's family name (catalog names are "Given Family") + year. */
export function citeLabel(p: CitedRef): string {
  const first = (p.authors[0] ?? "").trim();
  const family = first.includes(",")
    ? first.split(",")[0].trim()
    : (first.split(/\s+/).at(-1) ?? "");
  const name = family
    ? family.charAt(0).toUpperCase() + family.slice(1).toLowerCase()
    : "Tanpa nama";
  return p.year ? `${name} ${p.year}` : name;
}

const HOVER_OPEN_MS = 250;
const HOVER_CLOSE_MS = 150;

/**
 * Opens on mouse hover (after a short delay, staying open while the pointer is over the
 * card); a mouse click does nothing. Touch and keyboard cannot hover, so tap and
 * Enter/Space open it instead (it then stays until dismissed).
 */
function useHoverPopover() {
  const [state, setState] = useState<"closed" | "hover" | "pinned">("closed");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastPointer = useRef<string | null>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const enter = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(timer.current);
    if (state === "closed")
      timer.current = setTimeout(() => setState("hover"), HOVER_OPEN_MS);
  };
  const leave = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => setState((s) => (s === "hover" ? "closed" : s)),
      HOVER_CLOSE_MS,
    );
  };
  return {
    state,
    root: {
      open: state !== "closed",
      onOpenChange: (open: boolean) => {
        clearTimeout(timer.current);
        setState(open ? "pinned" : "closed");
      },
    },
    trigger: {
      onPointerEnter: enter,
      onPointerLeave: leave,
      onPointerDown: (e: React.PointerEvent) => {
        lastPointer.current = e.pointerType;
      },
      onClick: (e: React.MouseEvent) => {
        // With a mouse, hover is the only way in: a click does nothing. Tap (touch) and
        // Enter/Space (keyboard, no pointerdown) still toggle it, since they cannot hover.
        const pointer = lastPointer.current;
        lastPointer.current = null;
        if (pointer === "mouse") e.preventDefault();
      },
    },
    content: { onPointerEnter: enter, onPointerLeave: leave },
  };
}

/** DESIGN.md "Chip sitasi": 20px, radius 4, well, 12/500 ink-11; open = control-selected. */
export function CitationChip({ paper }: { paper: CitedRef }) {
  const hover = useHoverPopover();
  return (
    <Popover {...hover.root}>
      <PopoverTrigger
        {...hover.trigger}
        className="focus-ring relative mx-0.5 inline-flex h-5 translate-y-[-1px] items-center rounded-sm bg-well px-1.5 align-middle text-tag font-medium whitespace-nowrap text-ink-11 transition-[background-color,color] duration-150 ease-snappy after:absolute after:-inset-x-1 after:-inset-y-3 hover:text-ink-12 data-[state=open]:bg-control-selected data-[state=open]:text-ink-12 data-[state=open]:shadow-raised pointer-fine:after:hidden"
        aria-label={`Sumber ${paper.n}: ${paper.title}`}
      >
        {citeLabel(paper)}
      </PopoverTrigger>
      <PopoverContent
        {...hover.content}
        className="w-110"
        side="top"
        // Hovering must not pull focus out of the text; click and keyboard still move it in.
        onOpenAutoFocus={(e) => hover.state === "hover" && e.preventDefault()}
      >
        <p className="text-row font-medium text-ink-12">{paper.title}</p>
        <p className="text-meta text-ink-10">
          {[paper.authors.join(", "), paper.year, paper.kind]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {paper.abstract && (
          <p className="line-clamp-5 border-l-2 border-line pl-3 text-meta text-ink-11">
            {paper.abstract}
          </p>
        )}
        {paper.accessLink && (
          <a
            href={paper.accessLink}
            target="_blank"
            rel="noreferrer"
            className="focus-ring inline-flex items-center gap-1 self-start rounded-sm text-meta text-brand-ink underline decoration-1 underline-offset-2 hover:decoration-2"
          >
            Buka di repositori
            <ArrowSquareOutIcon className="size-3" />
          </a>
        )}
      </PopoverContent>
    </Popover>
  );
}

function citeString(text: string, papers: Map<number, CitedRef>): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(CITATION_RE)) {
    const refs = m[1]
      .split(",")
      .map((s) => papers.get(Number(s.trim())))
      .filter((p): p is CitedRef => !!p);
    // Drop the space before a chip so it sits at the end of the sentence.
    out.push(text.slice(last, m.index).replace(/\s+$/, refs.length ? " " : ""));
    // A number with no paper behind it is dropped, never shown as a raw "[19]"; the
    // server's citation audit records it.
    for (const p of refs)
      out.push(<CitationChip key={`${m.index}-${p.n}`} paper={p} />);
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return out;
}

/** Replace [N] markers in rendered Markdown children with chips (recurses into inline marks). */
export function withCitations(
  children: ReactNode,
  papers: Map<number, CitedRef>,
): ReactNode {
  return Children.map(children, (child) => {
    if (typeof child === "string") return citeString(child, papers);
    if (
      isValidElement<{ children?: ReactNode }>(child) &&
      child.props.children
    ) {
      return cloneElement(
        child,
        undefined,
        withCitations(child.props.children, papers),
      );
    }
    return child;
  });
}
