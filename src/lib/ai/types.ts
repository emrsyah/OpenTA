/**
 * Shared types for the AI agent layer.
 * These types mirror the SSE event contract consumed by use-streaming-chat.ts.
 */
import type { AnswerDepth, AnswerFormat } from "@/lib/research/answer-options";
import type { SearchFilters } from "@/lib/research/types";

// ── Paper result from the retriever ──────────────────────────────────

export interface PaperResult {
  id: string;
  title: string;
  authors: string[];
  abstract: string;
  year: number;
  keywords: string[];
  relevanceScore: number;
  /** Supervisors from the catalog's editor field; empty when the catalog has none. */
  supervisors?: string[];
}

// ── Source as stored in DB messages.sources ──────────────────────────

export interface CitedPaper {
  id: string;
  title: string;
  authors: string[];
  abstract: string;
  year: number;
  citation_number: number;
  /** Present on sources stored after the reference panel shipped. */
  supervisors?: string[];
}

// ── Search options ───────────────────────────────────────────────────

export interface SearchOptions {
  limit?: number;
  catalogType?: string;
  yearFrom?: number;
  yearTo?: number;
  /** Filters the user set; merged in on every call (they win over the model's). */
  scope?: SearchFilters;
}

// ── Conversation history turn (from DB or Redis) ─────────────────────

export interface ConversationTurn {
  role: "user" | "assistant";
  question?: string;
  answer?: string;
  content?: string;
  sources?: CitedPaper[];
  searchQuery?: string;
  /** Research report (report/schema.ts), stored as is in messages.report. */
  report?: unknown;
  timestamp?: string;
}

// ── Stream chat options (input to the agent) ─────────────────────────

export interface StreamChatOptions {
  question: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  conversationId?: string;
  userId?: string;
  language?: string;
  catalogType?: string;
  yearFrom?: number;
  yearTo?: number;
  author?: string;
  isIncognito?: boolean;
  isFirstMessage?: boolean;
  /** Beranda composer: filters enforced on every search, not left to the model. */
  scope?: SearchFilters;
  depth?: AnswerDepth;
  format?: AnswerFormat;
  /** The request's signal: a closed tab stops the model calls and searches. */
  signal?: AbortSignal;
  /** The student's profile as one line for the answer prompts (profile/suggestions.ts). */
  student?: Promise<string | null>;
}

// ── Chat filters (from frontend) ─────────────────────────────────────

export interface ChatFilters {
  catalogType?: string;
  yearFrom?: number;
  yearTo?: number;
  author?: string;
  hasElectronicAccess?: boolean;
  /** Beranda composer (answer-options.ts). */
  scope?: SearchFilters;
  depth?: AnswerDepth;
  format?: AnswerFormat;
}
