"use client";

import { memo, type ReactNode, useMemo } from "react";
import { Streamdown } from "streamdown";
import { type CitedRef, withCitations } from "./citations";

// ── Prose ────────────────────────────────────────────────────────────

type MdProps = { children?: ReactNode };

function proseComponents(papers: Map<number, CitedRef>) {
  const cite = (c: ReactNode) => withCitations(c, papers);
  return {
    h1: ({ children }: MdProps) => (
      <h2 className="mt-6 text-section font-medium text-ink-12">{children}</h2>
    ),
    h2: ({ children }: MdProps) => (
      <h3 className="mt-6 mb-2 text-card-title font-medium text-ink-12 first:mt-0">
        {children}
      </h3>
    ),
    h3: ({ children }: MdProps) => (
      <h4 className="mt-4 mb-1 text-row font-medium text-ink-12">{children}</h4>
    ),
    p: ({ children }: MdProps) => (
      <p className="my-3 text-read text-ink-11 first:mt-0 last:mb-0">
        {cite(children)}
      </p>
    ),
    li: ({ children }: MdProps) => (
      <li className="text-read text-ink-11">{cite(children)}</li>
    ),
    ul: ({ children }: MdProps) => (
      <ul className="my-3 flex list-disc flex-col gap-1 pl-5 marker:text-ink-9">
        {children}
      </ul>
    ),
    ol: ({ children }: MdProps) => (
      <ol className="my-3 flex list-decimal flex-col gap-1 pl-5 marker:text-ink-10">
        {children}
      </ol>
    ),
    strong: ({ children }: MdProps) => (
      <span className="font-medium text-ink-12">{children}</span>
    ),
    td: ({ children }: MdProps) => (
      <td className="border-b-[0.5px] border-line px-3 py-2 align-top text-meta text-ink-11">
        {cite(children)}
      </td>
    ),
    th: ({ children }: MdProps) => (
      <th className="border-b-[0.5px] border-line px-3 py-2 text-left text-meta font-medium text-ink-12">
        {children}
      </th>
    ),
  };
}

export const Prose = memo(function Prose({
  text,
  papers,
  streaming,
}: {
  text: string;
  papers: Map<number, CitedRef>;
  streaming: boolean;
}) {
  const components = useMemo(() => proseComponents(papers), [papers]);
  return (
    <Streamdown
      className="min-w-0 [&>*:first-child]:mt-0"
      components={components}
      isAnimating={streaming}
      controls={false}
    >
      {text}
    </Streamdown>
  );
});
