"use client";

import { createContext, use } from "react";
import { type Analysis, normaliseMethod } from "@/lib/research/report/build";
import type { Report } from "@/lib/research/report/schema";
import type { CitedRef } from "../citations";

/** What every block of one generated page reads: its data and the page's shared state. */
export interface PageContext {
  report: Report;
  /** The same analysis the server checked the page against, rebuilt from report.dataset. */
  analysis: Analysis;
  papers: Map<number, CitedRef>;
  streaming: boolean;
  /** The first Text when the page also has data: drawn as the summary card. */
  summaryId: string | null;
  /** A method label highlighted across the page ("Sorot"), or null. */
  focus: string | null;
  setFocus: (label: string | null) => void;
  /** A year highlighted from the trend chart, or null. */
  year: number | null;
  setYear: (year: number | null) => void;
  /** The analysis of the highlighted year's papers only (null without a year). */
  yearAnalysis: Analysis | null;
  /** The paper a citation chip points at, or null. */
  paper: number | null;
  setPaper: (n: number | null) => void;
  /** Papers outside the highlighted method and year: shown faded. */
  dimmed: (n: number) => boolean;
  /** Paper numbers that use a method, by its label. */
  papersWith: (label: string) => ReadonlySet<number>;
  onAsk: (question: string) => void;
  onFill: (text: string) => void;
}

export const ReportPage = createContext<PageContext | null>(null);

export function usePage(): PageContext {
  const ctx = use(ReportPage);
  // The library only renders inside GeneratedPage, which always provides it.
  if (!ctx) throw new Error("report block rendered outside GeneratedPage");
  return ctx;
}

/** label → paper numbers using it; normalised like build.ts so "CNN" finds "Convolutional…". */
export function methodIndex(analysis: Analysis) {
  const byKey = new Map<string, Set<number>>();
  for (const p of analysis.papers) {
    for (const raw of analysis.input.attributes.get(p.id)?.methods ?? []) {
      const m = normaliseMethod(raw);
      if (!m) continue;
      const set = byKey.get(m.key) ?? new Set<number>();
      set.add(p.n);
      byKey.set(m.key, set);
    }
  }
  const empty: ReadonlySet<number> = new Set();
  return (label: string): ReadonlySet<number> => {
    const key = analysis.methodKey(label);
    return (key && byKey.get(key)) || empty;
  };
}
