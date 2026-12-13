"use client";

import { SaveToCollection } from "@/components/koleksi/save-to-collection";

/**
 * "Simpan" on Jelajah (secondary): the same Simpan ke koleksi control as Beranda and
 * Koleksi, so a paper saved here shows up there at once.
 */
export function SaveMenu({
  catalogId,
  className,
}: {
  catalogId: number;
  className?: string;
}) {
  return (
    <SaveToCollection
      catalogIds={[catalogId]}
      variant="secondary"
      size="default"
      align="start"
      className={className}
    />
  );
}
