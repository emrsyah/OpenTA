"use client";

import { Answer } from "@/components/beranda/report/answer";
import type { Turn } from "@/hooks/use-research-thread";

export function ReportPreview({ turn }: { turn: Turn }) {
  return (
    <div className="mx-auto flex w-full max-w-190 flex-col gap-6 px-5 pt-4 pb-16 md:px-0">
      <div className="max-w-117 self-end rounded-xl bg-well px-3.5 py-2.5 text-read text-ink-12">
        {turn.question}
      </div>
      <Answer
        turn={turn}
        isLast
        onRetry={() => {}}
        onAsk={(q) => console.log("[preview] ask", q)}
        onFill={(q) => console.log("[preview] fill", q)}
        onOpenReferences={(id) => console.log("[preview] references", id)}
      />
    </div>
  );
}
