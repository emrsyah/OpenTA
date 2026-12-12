"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Composer } from "@/components/beranda/composer";
import type { ChatFilters } from "@/components/chat/chat-filter-types";
import { NotePencilIcon } from "@/components/icons";
import { TopBar } from "@/components/shell/top-bar";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { useConversations } from "@/hooks/use-conversations";
import {
  type StoredTurn,
  turnFromStored,
  useResearchThread,
} from "@/hooks/use-research-thread";
import {
  type AskOptions,
  DEFAULT_ASK,
  isDepth,
  isFormat,
} from "@/lib/research/answer-options";
import { Answer } from "./answer";

function optionsFrom(filters: ChatFilters | undefined): AskOptions {
  return {
    depth: isDepth(filters?.depth) ? filters.depth : DEFAULT_ASK.depth,
    format: isFormat(filters?.format) ? filters.format : DEFAULT_ASK.format,
    filters: filters?.scope ?? DEFAULT_ASK.filters,
  };
}

const toFilters = (o: AskOptions): ChatFilters => ({
  scope: o.filters,
  depth: o.depth,
  format: o.format,
});

/** A conversation on Beranda: the questions, their reports, and the dock composer. */
export function ResearchThread({
  conversationId,
  initialTitle,
  storedTurns,
  initialQuery,
  initialFilters,
}: {
  conversationId: string;
  initialTitle: string | null;
  storedTurns: StoredTurn[];
  initialQuery?: string;
  initialFilters?: ChatFilters;
}) {
  const [title, setTitle] = useState(
    initialTitle ?? initialQuery ?? "Percakapan",
  );
  const [text, setText] = useState("");
  // Parsed once: useState ignores later values, but the map would still run every render.
  const [initialTurns] = useState(() => storedTurns.map(turnFromStored));
  // After a reload, keep the mode and format of the last question.
  const [options, setOptions] = useState<AskOptions>(() =>
    optionsFrom(initialFilters ?? initialTurns.at(-1)?.filters),
  );
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastQuestionRef = useRef<HTMLDivElement>(null);
  const { addOptimisticConversation, updateConversationTitle, refresh } =
    useConversations();

  const { turns, busy, ask, retry, stop } = useResearchThread({
    conversationId,
    initialTurns,
    onTitle: (t) => {
      setTitle(t);
      document.title = `${t} · OpenTA`;
      updateConversationTitle(conversationId, t);
    },
    onFirstAnswer: () => void refresh(),
  });

  // Send the question from the Beranda composer once, then drop it from the URL so a reload
  // shows the stored conversation instead of asking again.
  const sentRef = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once on mount (ref-guarded)
  useEffect(() => {
    if (sentRef.current || !initialQuery || storedTurns.length) return;
    sentRef.current = true;
    addOptimisticConversation(conversationId);
    ask(initialQuery, toFilters(optionsFrom(initialFilters)));
    window.history.replaceState(null, "", `/${conversationId}`);
  }, []);

  // A new question scrolls into view at the top; the answer then grows below it.
  const count = turns.length;
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when a turn is added
  useEffect(() => {
    if (count > storedTurns.length || count === 1) {
      lastQuestionRef.current?.scrollIntoView({
        block: "start",
        behavior: "smooth",
      });
    }
  }, [count]);

  const submit = () => {
    if (!text.trim() || busy) return;
    ask(text, toFilters(options));
    setText("");
  };

  const onAsk = useCallback(
    (question: string, format?: "bab2") =>
      ask(question, toFilters(format ? { ...options, format } : options)),
    [ask, options],
  );

  const onFill = useCallback((value: string) => {
    setText(value);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  }, []);

  return (
    <>
      <TopBar
        actions={
          <Button variant="secondary" asChild>
            <Link href="/">
              <NotePencilIcon />
              <span className="max-sm:sr-only">Percakapan baru</span>
            </Link>
          </Button>
        }
      >
        <Breadcrumb
          items={[{ label: "Beranda", href: "/" }, { label: title }]}
        />
      </TopBar>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mx-auto flex w-full max-w-190 flex-1 flex-col gap-10 px-5 pt-4 pb-10 md:px-0">
          {turns.map((turn, i) => {
            const isLast = i === turns.length - 1;
            // The answer this one builds on, for citations it carries over without searching.
            const earlier = turns
              .slice(0, i)
              .findLast((t) => t.report || t.sources.length);
            return (
              <article
                key={turn.id}
                className="flex scroll-mt-20 flex-col gap-6"
                ref={isLast ? lastQuestionRef : undefined}
              >
                <div className="max-w-117 self-end rounded-xl bg-well px-3.5 py-2.5 text-read whitespace-pre-wrap text-ink-12">
                  {turn.question}
                </div>
                <Answer
                  turn={turn}
                  earlier={earlier}
                  isLast={isLast}
                  onRetry={retry}
                  onAsk={onAsk}
                  onFill={onFill}
                />
              </article>
            );
          })}
        </div>

        <div className="sticky bottom-0 z-10 bg-panel px-5 pt-2 pb-4 md:px-0">
          <div className="mx-auto w-full max-w-190">
            <Composer
              ref={inputRef}
              variant="dock"
              text={text}
              onTextChange={setText}
              options={options}
              onOptionsChange={setOptions}
              onSubmit={submit}
              busy={busy}
              onStop={stop}
              placeholder="Tanya lanjutan…"
            />
          </div>
        </div>
      </div>
    </>
  );
}
