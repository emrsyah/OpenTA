"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { MagnifyingGlassIcon, XIcon } from "@/components/icons";
import { ProgramCombobox } from "@/components/profile/profile-controls";
import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { TAP } from "./bits";
import { dosenUrl } from "./url";

export interface ProgramOption {
  value: string;
  label: string;
}

/**
 * Topic field + programme filter. Submitting navigates (the query lives in the URL);
 * the results below are a Suspense boundary keyed by it, so they show a skeleton.
 */
export function DosenSearchBar({
  q,
  topic,
  prodi,
  programs,
}: {
  q: string;
  topic: { id: string; label: string } | null;
  prodi: string | null;
  programs: ProgramOption[];
}) {
  const router = useRouter();
  const [text, setText] = useState(q);
  const [pending, start] = useTransition();

  const go = (next: Parameters<typeof dosenUrl>[0]) =>
    start(() => router.push(dosenUrl(next)));
  const pick = (value: string | null) =>
    go({ q: text || null, topik: text ? null : topic?.id, prodi: value });

  return (
    <form
      aria-label="Cari dosen"
      className="flex flex-col gap-2 sm:flex-row"
      onSubmit={(e) => {
        e.preventDefault();
        go({ q: text || null, topik: text ? null : topic?.id, prodi });
      }}
    >
      <InputGroup className={cn("min-w-0 flex-1", TAP)}>
        <InputGroupAddon>
          <MagnifyingGlassIcon />
        </InputGroupAddon>
        {topic && !text && (
          <span className="ml-1 inline-flex h-6 max-w-[60%] shrink-0 items-center gap-1 rounded-sm bg-control-raised pr-1 pl-2 text-meta font-medium text-ink-12 shadow-raised">
            <span className="truncate">{topic.label}</span>
            <button
              type="button"
              aria-label="Hapus topik"
              onClick={() => go({ prodi })}
              className="focus-ring relative grid size-4 shrink-0 place-content-center rounded-full text-ink-10 transition-colors duration-150 ease-snappy after:absolute after:-inset-2 hover:text-ink-12 max-md:after:-inset-3.5"
            >
              <XIcon className="size-2.5" />
            </button>
          </span>
        )}
        <InputGroupInput
          name="q"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            topic
              ? "Atau tulis topik lain…"
              : "Topik TA-mu, mis. deteksi hoaks berita"
          }
          aria-label="Topik TA"
          maxLength={200}
          enterKeyHint="search"
          autoComplete="off"
        />
        {text && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              variant="ghost"
              size="icon-2xs"
              aria-label="Kosongkan"
              onClick={() => setText("")}
              className="rounded-full max-md:size-11"
            >
              <XIcon />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
      <div className="flex gap-2">
        <ProgramCombobox
          value={prodi}
          label={programs.find((p) => p.value === prodi)?.label}
          allLabel="Semua prodi"
          onChange={(p) => pick(p.value)}
          onClear={() => pick(null)}
          className={cn("min-w-0 flex-1 sm:w-56 sm:flex-none", TAP)}
        />
        <Button type="submit" className={TAP} disabled={pending}>
          {pending ? (
            <>
              <Spinner />
              Mencari…
            </>
          ) : (
            "Cari"
          )}
        </Button>
      </div>
    </form>
  );
}
