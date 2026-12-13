import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { conversations } from "@/db/schema/conversations";
import { streamAgentResponse } from "@/lib/ai/agent";
import { openGate } from "@/lib/ai/quota";
import type { ChatFilters } from "@/lib/ai/types";
import { withAiContext } from "@/lib/ai/usage";
import { auth } from "@/lib/auth";
import { studentContextFor } from "@/lib/profile/server";
import { cleanFilters, isDepth, isFormat } from "@/lib/research/answer-options";

// Allow long-running research agent streams.
export const maxDuration = 300;

function extractQuery(
  messages: Array<{
    content?: string;
    parts?: Array<{ type: string; text?: string }>;
  }>,
): string {
  const lastMessage = messages?.[messages.length - 1];
  if (!lastMessage) return "";

  if (typeof lastMessage.content === "string") {
    return lastMessage.content;
  }

  if (Array.isArray(lastMessage.parts)) {
    return lastMessage.parts
      .filter((part) => part.type === "text")
      .map((part) => part.text || "")
      .join("\n");
  }

  return "";
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session) {
      return NextResponse.json(
        { error: "Authentication required. Please sign in to send messages." },
        { status: 401 },
      );
    }

    const body = await req.json();
    const { messages, conversationId, filters } = body as {
      messages: Array<{
        id: string;
        role: "user" | "assistant";
        content: string;
        parts?: Array<{ type: string; text?: string }>;
      }>;
      conversationId?: string;
      filters?: ChatFilters;
    };

    const query = extractQuery(messages);

    if (!query) {
      return NextResponse.json(
        { error: "No question found in messages" },
        { status: 400 },
      );
    }

    // Before anything is stored: a refused question creates no conversation.
    const gate = await openGate(req, session.user.id, "tanya");
    if (!gate.ok) return gate.response;

    // The profile line loads alongside the ownership check (one round trip, not two).
    const studentJob = studentContextFor(session.user.id);

    // The id comes from the client: never append to someone else's conversation.
    if (conversationId) {
      const [owner] = await db
        .select({ userId: conversations.userId })
        .from(conversations)
        .where(eq(conversations.id, conversationId))
        .limit(1);
      if (owner && owner.userId !== session.user.id) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      // Create it now, not after the answer: a reload mid-answer then finds the conversation
      // instead of re-sending the question from the URL. The title is replaced when generated.
      if (!owner) {
        await db
          .insert(conversations)
          .values({
            id: conversationId,
            userId: session.user.id,
            title: query.length > 60 ? `${query.slice(0, 59)}…` : query,
          })
          .onConflictDoNothing();
      }
    }

    const language =
      req.headers.get("Accept-Language")?.split(",")[0] || "id-ID";
    const effectiveIsFirstMessage = conversationId
      ? messages.filter((m) => m.role === "user").length <= 1
      : true;

    // Stream the research agent response directly — no proxy to Python backend
    // The stream starts its work as it is created, so its model calls run in this context.
    const stream = await withAiContext(gate.ctx, () =>
      streamAgentResponse({
        question: query,
        messages: messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        conversationId,
        userId: session.user.id,
        language,
        catalogType: filters?.catalogType,
        yearFrom: filters?.yearFrom,
        yearTo: filters?.yearTo,
        author: filters?.author,
        isFirstMessage: effectiveIsFirstMessage,
        scope: filters?.scope ? cleanFilters(filters.scope) : undefined,
        depth: isDepth(filters?.depth) ? filters.depth : undefined,
        format: isFormat(filters?.format) ? filters.format : undefined,
        signal: req.signal,
        // Not awaited here: only the writing steps read it, so the stream starts without it.
        // studentContextFor never rejects.
        student: studentJob,
      }),
    );

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Internal Server Error",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500 },
    );
  }
}
