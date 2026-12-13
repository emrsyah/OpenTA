"use client";

import { useState } from "react";
import { toast } from "sonner";
import { apaCitation } from "@/components/beranda/report/citations";
import { CheckIcon, CopyIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import {
  bibtexCitation,
  type CiteInput,
  ieeeCitation,
} from "@/lib/research/cite";
import { cn } from "@/lib/utils";

type Style = "apa" | "ieee" | "bibtex";

function citation(style: Style, p: CiteInput): string {
  if (style === "ieee") return ieeeCitation(p);
  if (style === "bibtex") return bibtexCitation(p);
  return apaCitation({ ...p, n: 0, abstract: null });
}

/** DESIGN.md Detail TA, right column: "Kutip" with APA/IEEE/BibTeX and one copy action. */
export function CiteCard({ paper }: { paper: CiteInput }) {
  const [style, setStyle] = useState<Style>("apa");
  const [copied, setCopied] = useState(false);
  const text = citation(style, paper);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Gagal menyalin. Pilih teksnya lalu salin manual.");
    }
  };

  return (
    <section className="flex flex-col gap-3 rounded-lg bg-raised p-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-body font-medium text-ink-12">Kutip</h2>
        <Button
          variant="ghost"
          size="xs"
          onClick={copy}
          aria-label={`Salin sitasi ${style.toUpperCase()}`}
          className="max-md:h-11"
        >
          {copied ? <CheckIcon className="text-success-ink" /> : <CopyIcon />}
          {copied ? "Tersalin" : "Salin"}
        </Button>
      </div>
      <Segmented
        value={style}
        onValueChange={(v) => {
          setStyle(v as Style);
          setCopied(false);
        }}
        aria-label="Gaya sitasi"
      >
        <SegmentedItem value="apa">APA</SegmentedItem>
        <SegmentedItem value="ieee">IEEE</SegmentedItem>
        <SegmentedItem value="bibtex">BibTeX</SegmentedItem>
      </Segmented>
      <p
        className={cn(
          "rounded-md bg-well px-3 py-2.5 text-meta break-words text-ink-11 select-all",
          style === "bibtex" && "text-tag whitespace-pre-wrap",
        )}
      >
        {text}
      </p>
    </section>
  );
}
