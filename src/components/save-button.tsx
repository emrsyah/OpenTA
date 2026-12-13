"use client";

import { SaveToCollection } from "@/components/koleksi/save-to-collection";

/**
 * Legacy entry point (catalog cards, old chat sources): the shared "Simpan ke koleksi"
 * control under its old props. New code imports SaveToCollection directly.
 */
export function SaveButton({
  catalogId,
  variant = "icon",
  size = "md",
  className,
  onLoginRequired,
}: {
  catalogId: number;
  variant?: "icon" | "badge" | "button";
  size?: "sm" | "md";
  className?: string;
  paperTitle?: string;
  onLoginRequired?: () => void;
}) {
  return (
    <SaveToCollection
      catalogIds={[catalogId]}
      variant={variant === "button" ? "secondary" : "ghost"}
      size={variant === "button" && size === "md" ? "sm" : "xs"}
      className={className}
      onLoginRequired={onLoginRequired}
    />
  );
}
