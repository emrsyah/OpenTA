// ───────────────────────────────────────────────────────────────────────────────
// Chat Provider: Decouples state management from UI
// ───────────────────────────────────────────────────────────────────────────────

"use client";

import { createContext, use, useEffect, useRef, useState } from "react";
import { useConversations } from "@/hooks/use-conversations";
import type { ChatMessage } from "@/hooks/use-streaming-chat";
import { useStreamingChat } from "@/hooks/use-streaming-chat";
import type { CatalogType, ChatFilters } from "./chat-filter-types";

// ─── Types ─────────────────────────────────────────────────────────────────────

export type SourceType = "all" | "s1" | "s2" | "s3" | "book";

// ─── Context Interface ─────────────────────────────────────────────────────────

export interface ChatState {
  conversationId: string;
  model: string;
  webSearchEnabled: boolean;
  sourceTypes: SourceType[];
  messages: ChatMessage[];
  status: "ready" | "streaming" | "error" | "submitted";
  isLoadingHistory: boolean;
  filters: ChatFilters;
}

export interface ChatActions {
  setWebSearchEnabled: (enabled: boolean) => void;
  setModel: (model: string) => void;
  setSourceTypes: (types: SourceType[]) => void;
  setFilters: (
    filters: ChatFilters | ((prev: ChatFilters) => ChatFilters),
  ) => void;
  clearFilters: () => void;
  sendMessage: (text: string, files?: any[]) => void;
}

export interface ChatMeta {
  initialSentRef: React.MutableRefObject<boolean>;
}

export interface ChatContextValue {
  state: ChatState;
  actions: ChatActions;
  meta: ChatMeta;
}

const ChatContext = createContext<ChatContextValue | null>(null);

// ─── Provider Component ───────────────────────────────────────────────────────

export interface ChatProviderProps {
  children: React.ReactNode;
  conversationId: string;
  api?: string;
  initialWebSearch?: boolean;
  initialQuery?: string;
  initialSourceTypes?: SourceType[];
  initialFilters?: ChatFilters;
}

export function ChatProvider({
  children,
  conversationId,
  api = "/api/chat",
  initialWebSearch = false,
  initialQuery,
  initialSourceTypes,
  initialFilters,
}: ChatProviderProps) {
  const { addOptimisticConversation, updateConversationTitle, refresh } =
    useConversations();
  const initialSentRef = useRef(false);

  // Optimistic update: add conversation to sidebar immediately on mount
  // This shows a skeleton while waiting for the real data
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once per conversation; the store action is stable
  useEffect(() => {
    if (conversationId && initialQuery) {
      addOptimisticConversation(conversationId);
    }
  }, [conversationId, initialQuery]);

  // State
  const [model, setModel] = useState("gpt-4o");
  const [webSearchEnabled, setWebSearchEnabled] = useState(initialWebSearch);
  const [sourceTypes, setSourceTypes] = useState<SourceType[]>(
    initialSourceTypes ?? ["all"],
  );
  const [filters, setFilters] = useState<ChatFilters>(initialFilters ?? {});

  // Hook integration
  const { messages, status, sendMessage, isLoadingHistory } = useStreamingChat({
    api,
    conversationId,
    filters,
    onConversationCreated: () => {
      refresh();
    },
    onTitleGenerated: (id, title) => {
      updateConversationTitle(id, title);
    },
  });

  // Actions
  const sendMessageWithFiles = (text: string, files?: any[]) => {
    const messageText = text || (files?.length ? "Sent with attachments" : "");
    if (!messageText) return;

    sendMessage(messageText, {
      body: { conversationId, model, webSearch: webSearchEnabled, filters },
    });
  };

  const clearFilters = () => setFilters({});

  // Handle initial query from prop (passed from Server Component)
  // biome-ignore lint/correctness/useExhaustiveDependencies: send the initial query exactly once (ref-guarded); adding deps would resend it
  useEffect(() => {
    if (initialSentRef.current || !initialQuery) return;

    console.log("[ChatProvider] Sending initial query:", {
      conversationId,
      initialQuery,
      model,
      webSearchEnabled,
    });

    initialSentRef.current = true;
    sendMessageWithFiles(initialQuery);
  }, [conversationId, initialQuery]);

  const state: ChatState = {
    conversationId,
    model,
    webSearchEnabled,
    sourceTypes,
    messages,
    status,
    isLoadingHistory,
    filters,
  };

  const actions: ChatActions = {
    setWebSearchEnabled,
    setModel,
    setSourceTypes,
    setFilters,
    clearFilters,
    sendMessage: sendMessageWithFiles,
  };

  const meta: ChatMeta = {
    initialSentRef,
  };

  return <ChatContext value={{ state, actions, meta }}>{children}</ChatContext>;
}

// ─── Hook to Access Context ───────────────────────────────────────────────────

export function useChatContext(): ChatContextValue {
  const context = use(ChatContext);
  if (!context) {
    throw new Error("useChatContext must be used within ChatProvider");
  }
  return context;
}
