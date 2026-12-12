import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ResearchThread } from "@/components/beranda/report/thread";
import type { ChatFilters } from "@/components/chat/chat-filter-types";
import type { ThreadSource } from "@/hooks/use-research-thread";
import { auth } from "@/lib/auth";
import {
  getMessagesByConversationId,
  getOwnedConversation,
} from "@/lib/db/conversations";

type Params = Promise<{ id: string }>;
type Search = Promise<{ q?: string; filters?: string }>;

/** Shared by the metadata and the page within one request. */
const load = cache(async (id: string) => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { session: null, conversation: null };
  return {
    session,
    conversation: await getOwnedConversation(id, session.user.id),
  };
});

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Search;
}): Promise<Metadata> {
  const [{ id }, { q }] = await Promise.all([params, searchParams]);
  const { conversation } = await load(id);
  const title = conversation?.title || q || "Percakapan";
  return {
    title: { absolute: `${title} · OpenTA` },
    description: "Jawaban bersitasi dari katalog TA Telkom University",
  };
}

/**
 * A Beranda conversation. Stored turns are read here, on the server, with the owner check,
 * so the page arrives filled (no client fetch). `?q` is a question sent from Beranda that
 * has not been answered yet; the client sends it once and removes it from the URL.
 */
export default async function ConversationPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Search;
}) {
  const [{ id }, { q, filters }] = await Promise.all([params, searchParams]);
  const { session, conversation } = await load(id);
  if (!session) redirect("/");

  const stored = conversation ? await getMessagesByConversationId(id) : [];
  // Someone else's id, or an unknown one without a question: nothing to show.
  if (!stored.length && !q) redirect("/?error=conversation_not_found");

  let initialFilters: ChatFilters | undefined;
  if (filters) {
    try {
      initialFilters = JSON.parse(filters) as ChatFilters;
    } catch {
      initialFilters = undefined;
    }
  }

  return (
    <ResearchThread
      key={id}
      conversationId={id}
      initialTitle={conversation?.title ?? null}
      storedTurns={stored.map((m) => ({
        question: m.question,
        answer: m.answer,
        sources: (m.sources as ThreadSource[] | null) ?? null,
        report: m.report,
      }))}
      initialQuery={stored.length ? undefined : q}
      initialFilters={initialFilters}
    />
  );
}
