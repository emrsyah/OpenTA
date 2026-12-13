import { notFound } from "next/navigation";
import { TopBar } from "@/components/shell/top-bar";
import type { Turn } from "@/hooks/use-research-thread";
import { runReportPipeline } from "@/lib/research/report/pipeline";
import type { ResearchStep } from "@/lib/research/report/schema";
import { ReportPreview } from "./preview";

export const maxDuration = 120;

/** Finished turns per question, so reloads while styling don't re-run the model. */
const globalCache = globalThis as unknown as {
  __reportPreview?: Map<string, Turn>;
};
globalCache.__reportPreview ??= new Map();
const cache = globalCache.__reportPreview;

/**
 * Dev only: runs the real report pipeline (catalog + model, nothing stored) for `?q=` and
 * renders the finished answer without signing in. For visual checks of the report blocks.
 */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const question =
    (await searchParams).q ??
    "Metode apa yang paling sering dipakai untuk deteksi hoaks berbahasa Indonesia, dan seberapa bagus hasilnya?";

  let turn = cache.get(question);
  if (!turn) {
    const started = Date.now();
    const steps: ResearchStep[] = [];
    const result = await runReportPipeline({
      question,
      history: [],
      scope: { kinds: ["skripsi", "tesis"] },
      depth: "mendalam",
      format: "otomatis",
      emit: (e) => {
        if (e.type !== "research_step") return;
        const i = steps.findIndex((s) => s.id === e.step.id);
        if (i === -1) steps.push(e.step);
        else steps[i] = e.step;
      },
    });
    if (result.kind === "chat")
      return <p className="p-6">Planner chose chat mode.</p>;
    const durationMs = Date.now() - started;
    turn = {
      id: "preview",
      question,
      filters: {},
      status: "done",
      text: result.answer,
      sources: [],
      report: { ...result.report, run: { ...result.report.run, durationMs } },
      steps,
      error: null,
      durationMs,
      startedAt: started,
    };
    cache.set(question, turn);
  }

  return (
    <>
      <TopBar />
      <ReportPreview turn={turn} />
    </>
  );
}
