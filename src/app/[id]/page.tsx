// ───────────────────────────────────────────────────────────────────────────────
// Chat Page: Thin composition layer using compound components
// ───────────────────────────────────────────────────────────────────────────────

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  ChatConversationArea,
  type ChatFilters,
  ChatFrame,
  ChatInputArea,
  ChatProvider,
  type SourceType,
} from "@/components/chat";
import { TopBar } from "@/components/shell/top-bar";
import { getConversationById } from "@/lib/db/conversations";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}): Promise<Metadata> {
  const { q } = await searchParams;

  const title = q || "Percakapan";

  return {
    title: { absolute: `${title} · OpenTA` },
    description: "Jawaban bersitasi dari katalog TA Telkom University",
  };
}

export default async function ChatPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    q?: string;
    sources?: string;
    filters?: string;
    mode?: "default" | "ai";
  }>;
}) {
  const { id } = await params;
  const { q, sources, filters, mode } = await searchParams;

  // Parse filters from URL if present
  let initialFilters: ChatFilters | undefined;
  if (filters) {
    try {
      initialFilters = JSON.parse(filters) as ChatFilters;
    } catch {
      // Invalid JSON, ignore filters
      initialFilters = undefined;
    }
  }

  // Validate conversation exists
  // Note: New conversations with an initial query (q) are allowed
  // The conversation is created in the database when the first message is processed
  const conversation = await getConversationById(id);

  // If conversation doesn't exist and there's no initial query,
  // this is an invalid conversation ID (e.g., user typed random URL)
  if (!conversation && !q) {
    redirect("/?error=conversation_not_found");
  }

  // Parse source types from URL parameter
  const initialSourceTypes: SourceType[] = sources
    ? (sources.split(",") as SourceType[])
    : ["all"];
  const chatApi = mode === "ai" ? "/api/chat/ai" : "/api/chat";

  const title = conversation?.title || q;

  return (
    <>
      <TopBar className="relative">
        {title && (
          <h1 className="truncate text-body font-medium text-ink-12">
            {title}
          </h1>
        )}
      </TopBar>
      <div className="min-h-0 flex-1 px-4">
        <ChatProvider
          api={chatApi}
          conversationId={id}
          initialWebSearch={false}
          initialQuery={q}
          initialSourceTypes={initialSourceTypes}
          initialFilters={initialFilters}
        >
          <ChatFrame>
            <ChatConversationArea />
            <ChatInputArea />
          </ChatFrame>
        </ChatProvider>
      </div>
    </>
  );
}
