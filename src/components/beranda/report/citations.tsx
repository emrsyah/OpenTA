"use client";

import { Children, cloneElement, isValidElement, type ReactNode } from "react";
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

/** DESIGN.md "Chip sitasi": 20px, radius 4, well, 12/500 ink-11; open = control-selected. */
export function CitationChip({ paper }: { paper: CitedRef }) {
  return (
    <Popover>
      <PopoverTrigger
        className="focus-ring relative mx-0.5 inline-flex h-5 translate-y-[-1px] items-center rounded-sm bg-well px-1.5 align-middle text-tag font-medium whitespace-nowrap text-ink-11 transition-[background-color,color] duration-150 ease-snappy after:absolute after:-inset-x-1 after:-inset-y-3 hover:text-ink-12 data-[state=open]:bg-control-selected data-[state=open]:text-ink-12 data-[state=open]:shadow-raised pointer-fine:after:hidden"
        aria-label={`Sumber ${paper.n}: ${paper.title}`}
      >
        {citeLabel(paper)}
      </PopoverTrigger>
      <PopoverContent className="w-110" side="top">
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

const CITATION = /\[(\d+(?:\s*,\s*\d+)*)\]/g;

function citeString(text: string, papers: Map<number, CitedRef>): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(CITATION)) {
    const refs = m[1]
      .split(",")
      .map((s) => papers.get(Number(s.trim())))
      .filter((p): p is CitedRef => !!p);
    if (!refs.length) continue; // unknown numbers stay as written; the audit flags them
    // Drop the space before a chip so it sits at the end of the sentence.
    out.push(text.slice(last, m.index).replace(/\s+$/, " "));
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
  if (!papers.size) return children;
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
