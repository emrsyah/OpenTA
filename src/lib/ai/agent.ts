/**
 * The chat answer stream. Two paths share one event protocol (consumed by
 * src/hooks/use-streaming-chat.ts):
 *
 * - Report (Mendalam, or Format "Laporan + chart"): a fixed pipeline whose numbers come
 *   from SQL and whose prose is written from them (src/lib/research/report/pipeline.ts).
 * - Quick (Cepat, or a follow-up the planner routes to chat): a tool-calling agent that
 *   searches and answers in one loop.
 *
 * After either: citation audit, `done`, persistence, and a title for a new conversation.
 * Events are newline-delimited JSON; see ./stream.ts.
 */

import { generateText, type ModelMessage, stepCountIs, streamText } from "ai";
import { getLatestReport } from "@/lib/db/conversations";
import {
  DEPTH_BUDGET,
  FORMAT_INSTRUCTION,
} from "@/lib/research/answer-options";
import { runReportPipeline } from "@/lib/research/report/pipeline";
import { parseReport, type Report } from "@/lib/research/report/schema";
import { auditCitations } from "./citation-audit";
import { getModel } from "./model";
import { SYSTEM_PROMPT } from "./prompts/system";
import { getSessionMemory } from "./session-memory";
import { formatFinish, formatSSE } from "./stream";
import { createResearchTools, type PaperNumbering } from "./tools";
import type { CitedPaper, StreamChatOptions } from "./types";

type Send = (event: Record<string, unknown>) => void;

interface Answer {
  text: string;
  sources: CitedPaper[];
  searchQuery: string | null;
  toolCalls: number;
  report: Report | null;
}

function truncate(s: string, maxLen = 200): string {
  return s.length <= maxLen ? s : `${s.slice(0, maxLen)}…`;
}

function safeJsonParse(raw: unknown): Record<string, unknown> | null {
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  if (typeof raw === "object" && raw !== null) {
    return raw as Record<string, unknown>;
  }
  return null;
}

// ── Report path ──────────────────────────────────────────────────────

function sourcesFromReport(report: Report): CitedPaper[] {
  return report.papers.map((p) => ({
    id: `catalog_${p.id}`,
    title: p.title,
    authors: p.authors,
    abstract: p.abstract ?? "",
    year: p.year ?? 0,
    citation_number: p.n,
  }));
}

async function answerWithReport(
  opts: StreamChatOptions,
  send: Send,
): Promise<Answer | null> {
  const depth = opts.depth ?? "cepat";
  const format = opts.format ?? "otomatis";
  const history = opts.messages.slice(0, -1).filter((m) => m.content);
  const result = await runReportPipeline({
    previous: await previousReport(opts),
    question: opts.question,
    history,
    scope: opts.scope ?? {},
    depth,
    format,
    signal: opts.signal,
    student: opts.student,
    emit: (event) =>
      send(
        event.type === "answer_token" ? { ...event, source: "main" } : event,
      ),
  });
  if (result.kind === "chat") return null;
  return {
    text: result.answer,
    sources: sourcesFromReport(result.report),
    searchQuery: result.report.run.queries[0] ?? null,
    toolCalls: 0,
    report: result.report,
  };
}

/** The conversation's latest report, for a follow-up over its papers; null on any failure. */
async function previousReport(opts: StreamChatOptions): Promise<Report | null> {
  if (!opts.conversationId || opts.isIncognito || opts.messages.length < 2)
    return null;
  try {
    return parseReport(await getLatestReport(opts.conversationId));
  } catch (error) {
    console.warn("[report] could not load the earlier report:", error);
    return null;
  }
}

// ── Quick path: tool-calling agent ───────────────────────────────────

const TOOL_TITLE: Record<string, string> = {
  create_plan: "Planning",
  search_papers: "Searching Papers",
  get_paper_details: "Reading Paper Details",
};

const TOOL_STATUS: Record<string, { step: string; message: string }> = {
  create_plan: { step: "planning", message: "Planning research steps…" },
  search_papers: {
    step: "searching",
    message: "Searching the academic catalog…",
  },
  get_paper_details: { step: "reading", message: "Reading paper details…" },
};

async function answerWithTools(
  opts: StreamChatOptions,
  send: Send,
): Promise<Answer> {
  const depth = opts.depth ?? "cepat";
  const budget = DEPTH_BUDGET[depth];
  const formatInstruction = FORMAT_INSTRUCTION[opts.format ?? "otomatis"];

  const modelMessages: ModelMessage[] = opts.messages
    .filter((m) => m.content)
    .map((m) => ({ role: m.role, content: m.content }));

  const hints: string[] = [];
  if (opts.language && !opts.language.startsWith("en")) {
    hints.push(`[respond in language: ${opts.language}]`);
  }
  if (opts.catalogType)
    hints.push(`[filter catalog_type: ${opts.catalogType}]`);
  if (opts.yearFrom) hints.push(`[filter year_from: ${opts.yearFrom}]`);
  if (opts.yearTo) hints.push(`[filter year_to: ${opts.yearTo}]`);
  if (opts.author) hints.push(`[filter author: ${opts.author}]`);
  const userText = hints.length
    ? `${opts.question}\n\n${hints.join(" ")}`
    : opts.question;
  if (modelMessages.at(-1)?.role === "user") {
    modelMessages[modelMessages.length - 1] = {
      role: "user",
      content: userText,
    };
  } else {
    modelMessages.push({ role: "user", content: userText });
  }

  const numbering: PaperNumbering = new Map();
  const student = await opts.student;
  const result = streamText({
    model: getModel(),
    abortSignal: opts.signal,
    system: [
      SYSTEM_PROMPT,
      depth === "cepat"
        ? "Depth: quick. Run one search (two at most) and answer from those papers."
        : null,
      opts.scope && Object.keys(opts.scope).length
        ? "The user set search filters; they are applied automatically to every search_papers call."
        : null,
      formatInstruction,
      student ?? null,
    ]
      .filter(Boolean)
      .join("\n\n"),
    messages: modelMessages,
    tools: createResearchTools(opts.scope, budget.perSearch, numbering),
    stopWhen: stepCountIs(budget.steps),
  });

  let text = "";
  let searchQuery: string | null = null;
  let answerStarted = false;
  let stepCounter = 0;
  const papers = new Map<string, CitedPaper>();

  for await (const part of result.fullStream) {
    if (part.type === "tool-call") {
      stepCounter++;
      const stepId = `step_${stepCounter}`;
      const status = TOOL_STATUS[part.toolName];
      if (status) send({ type: "status", ...status });
      send({
        type: "tool_call_start",
        source: "main",
        tool: part.toolName,
        tool_call_id: part.toolCallId,
        step_id: stepId,
        is_subagent: false,
      });
      send({
        type: "step_start",
        step_id: stepId,
        title: TOOL_TITLE[part.toolName] ?? part.toolName,
        description: "",
      });
      send({
        type: "tool_call_args",
        source: "main",
        tool_call_id: part.toolCallId,
        tool: part.toolName,
        args_chunk: JSON.stringify(part.input),
      });
    } else if (part.type === "tool-result") {
      stepCounter++;
      const stepId = `step_${stepCounter}`;
      const parsed = safeJsonParse(part.output);
      const base = {
        type: "tool_call_done",
        source: "main",
        tool_call_id: part.toolCallId,
        tool: part.toolName,
      };

      if (part.toolName === "create_plan") {
        const steps = Array.isArray(parsed?.steps)
          ? parsed.steps.map(String)
          : [];
        if (steps.length) send({ type: "plan", steps });
        send({
          ...base,
          success: true,
          summary: `Created ${steps.length} steps`,
        });
      } else if (part.toolName === "search_papers") {
        const list: Array<Record<string, unknown>> = Array.isArray(
          parsed?.papers,
        )
          ? parsed.papers
          : [];
        const status = String(parsed?.status ?? "unknown");
        const query = String(
          (part.input as Record<string, unknown>)?.query ?? "",
        );
        searchQuery ??= query || null;
        for (const p of list) {
          const id = String(p.id ?? "");
          if (!id || papers.has(id)) continue;
          papers.set(id, {
            id,
            title: String(p.title ?? ""),
            authors: Array.isArray(p.authors) ? p.authors.map(String) : [],
            abstract: String(p.abstract ?? ""),
            year: Number(p.year) || 0,
            citation_number: Number(p.paper_number),
            supervisors: Array.isArray(p.supervisors)
              ? p.supervisors.map(String)
              : undefined,
          });
        }
        send({
          type: "search_result",
          source: "main",
          tool_call_id: part.toolCallId,
          query,
          status,
          paper_count: list.length,
          papers: list.map((p) => ({
            number: Number(p.paper_number),
            title: String(p.title ?? ""),
            authors: Array.isArray(p.authors) ? p.authors : [],
            year: Number(p.year) || 0,
            relevance: Number(p.relevance_score) || 0,
          })),
        });
        send({
          ...base,
          success: status === "success",
          summary:
            status === "success"
              ? `Found ${list.length} papers`
              : String(parsed?.message ?? "No results"),
        });
      } else if (part.toolName === "get_paper_details") {
        send({
          ...base,
          success: true,
          summary: `Retrieved details for ${Number(parsed?.count) || 0} paper(s)`,
        });
      } else {
        send({
          ...base,
          success: true,
          summary: truncate(String(part.output)),
        });
      }
      send({ type: "step_done", step_id: stepId });
    } else if (part.type === "text-delta") {
      if (!answerStarted) {
        answerStarted = true;
        send({
          type: "status",
          step: "synthesizing",
          message: "Writing answer…",
        });
        send({ type: "answer_start" });
      }
      text += part.text;
      send({ type: "answer_token", content: part.text, source: "main" });
    } else if (part.type === "error") {
      throw part.error;
    }
  }

  return {
    text,
    sources: [...papers.values()].sort(
      (a, b) => a.citation_number - b.citation_number,
    ),
    searchQuery,
    toolCalls: stepCounter,
    report: null,
  };
}

// ── Stream ───────────────────────────────────────────────────────────

export async function streamAgentResponse(
  opts: StreamChatOptions,
): Promise<ReadableStream> {
  const { question, conversationId, userId, isIncognito = false } = opts;
  const startTime = Date.now();
  const sessionMemory = isIncognito ? null : getSessionMemory();
  const encoder = new TextEncoder();

  return new ReadableStream({
    async start(controller) {
      let open = true;
      const send: Send = (event) => {
        if (open) controller.enqueue(encoder.encode(formatSSE(event)));
      };
      send({
        type: "agent_start",
        message: "Starting research agent…",
        question,
        timestamp: startTime,
      });

      try {
        // Every question goes through the report pipeline (Cepat with smaller limits); the
        // tool agent answers only what its planner calls chat: greetings, rephrasing.
        const answer =
          (await answerWithReport(opts, send)) ??
          (await answerWithTools(opts, send));

        if (answer.sources.length) {
          const audit = auditCitations(answer.text, answer.sources);
          send({
            type: "citation_audit",
            is_clean: audit.isClean,
            hallucinated_citation_numbers: audit.hallucinatedCitationNumbers,
          });
        }

        const durationMs = Date.now() - startTime;
        const report = answer.report
          ? { ...answer.report, run: { ...answer.report.run, durationMs } }
          : null;
        send({
          type: "done",
          content: answer.text,
          sources: answer.sources,
          duration_ms: durationMs,
          tool_calls_count: answer.toolCalls,
          report,
        });

        // Persist and title in parallel: neither blocks the other, and failures stay quiet.
        await Promise.all([
          sessionMemory && conversationId
            ? sessionMemory
                .addMessage(
                  conversationId,
                  {
                    role: "assistant",
                    question,
                    answer: answer.text,
                    sources: answer.sources.length ? answer.sources : undefined,
                    searchQuery: answer.searchQuery ?? undefined,
                    report: report ?? undefined,
                  },
                  { userId },
                )
                .catch((error) =>
                  console.warn("[AGENT] Failed to persist message:", error),
                )
            : null,
          !isIncognito && opts.isFirstMessage && conversationId && userId
            ? nameConversation(conversationId, question, answer.text, send)
            : null,
        ]);
      } catch (error) {
        if (opts.signal?.aborted) {
          // The reader is gone; nothing to tell it.
          open = false;
        } else {
          console.error("[AGENT] Stream error:", error);
          send({
            type: "error",
            content: error instanceof Error ? error.message : String(error),
          });
        }
      } finally {
        if (open) controller.enqueue(encoder.encode(formatFinish()));
        open = false;
        controller.close();
      }
    },
  });
}

// ── Title ────────────────────────────────────────────────────────────

async function nameConversation(
  conversationId: string,
  question: string,
  answer: string,
  send: Send,
) {
  const title = await generateTitle(question, answer);
  send({ type: "title", content: title });
  try {
    const { db } = await import("@/db");
    const { conversations } = await import("@/db/schema/conversations");
    const { eq } = await import("drizzle-orm");
    await db
      .update(conversations)
      .set({ title, updatedAt: new Date() })
      .where(eq(conversations.id, conversationId));
  } catch (error) {
    console.warn("[AGENT] Failed to update conversation title:", error);
  }
}

async function generateTitle(
  question: string,
  answer: string,
): Promise<string> {
  const fallback = () => {
    const q = question.trim();
    return q.length > 50 ? `${q.slice(0, 47)}…` : q;
  };
  try {
    const { text } = await generateText({
      model: getModel(),
      providerOptions: {
        openrouter: { reasoning: { effort: "none", exclude: true } },
      },
      prompt: [
        "Write a short title (max 50 characters) for this conversation, in the language of the question, sentence case.",
        "",
        `Question: ${question}`,
        `Answer summary: ${answer.slice(0, 200)}`,
        "",
        "Return ONLY the title, nothing else.",
      ].join("\n"),
      maxOutputTokens: 60,
      temperature: 0.3,
    });
    const title = text.trim().replace(/^["'#\s]+|["']$/g, "");
    if (!title) return fallback();
    return title.length > 50 ? `${title.slice(0, 47)}…` : title;
  } catch (error) {
    console.warn("[AGENT] generateTitle failed:", error);
    return fallback();
  }
}
