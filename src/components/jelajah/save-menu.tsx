"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  BookmarkSimpleIcon,
  CaretDownIcon,
  CircleNotchIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCollections } from "@/hooks/use-collections";
import { useSaveStatus } from "@/hooks/use-save-status";
import { authClient, signInGoogle } from "@/lib/auth/client";
import { cn } from "@/lib/utils";

function askToSignIn() {
  toast.error("Masuk dulu untuk menyimpan TA", {
    id: "auth-required",
    action: {
      label: "Masuk dengan Google",
      onClick: () => {
        toast.dismiss("auth-required");
        signInGoogle();
      },
    },
  });
}

/**
 * "Simpan" (secondary): a menu of "Tanpa koleksi" + the user's collections, each a
 * checkbox (a paper can sit in several). Uses the saved-papers API; the status is
 * fetched only for the paper on screen, never per list row.
 */
export function SaveMenu({
  catalogId,
  className,
}: {
  catalogId: number;
  className?: string;
}) {
  const { data: session, isPending } = authClient.useSession();
  const signedIn = !isPending && !!session?.user;
  const status = useSaveStatus(catalogId);
  const { collections } = useCollections();
  const [busy, setBusy] = useState<string | null>(null);

  const entries = status.savedPaperIds;
  const saved = entries.length > 0;
  const entryFor = (collectionId: number | null) =>
    entries.find((e) => e.collectionId === collectionId);

  const toggle = async (collectionId: number | null, name: string) => {
    const key = String(collectionId);
    setBusy(key);
    const existing = entryFor(collectionId);
    try {
      const res = existing
        ? await fetch(`/api/saved-papers/${existing.id}`, { method: "DELETE" })
        : await fetch("/api/saved-papers", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ catalogId, collectionId }),
          });
      if (!res.ok) throw new Error(String(res.status));
      await status.mutate();
      toast.success(existing ? `Dihapus dari ${name}` : `Disimpan ke ${name}`, {
        id: "save-paper",
      });
    } catch {
      toast.error("Gagal menyimpan. Coba lagi.", { id: "save-paper" });
    } finally {
      setBusy(null);
    }
  };

  if (!signedIn) {
    return (
      <Button
        variant="secondary"
        className={className}
        onClick={isPending ? undefined : askToSignIn}
        aria-disabled={isPending}
      >
        <BookmarkSimpleIcon />
        Simpan
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" className={className}>
          <BookmarkSimpleIcon
            weight={saved ? "fill" : "bold"}
            className={cn(saved && "text-ink-12")}
          />
          {saved ? "Tersimpan" : "Simpan"}
          <CaretDownIcon className="size-3 text-ink-10" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel>Simpan ke</DropdownMenuLabel>
        <SaveItem
          label="Tanpa koleksi"
          checked={!!entryFor(null)}
          busy={busy === "null"}
          onToggle={() => toggle(null, "Tanpa koleksi")}
        />
        {collections.length > 0 && <DropdownMenuSeparator />}
        {collections.map((c) => (
          <SaveItem
            key={c.id}
            label={c.name}
            checked={!!entryFor(c.id)}
            busy={busy === String(c.id)}
            onToggle={() => toggle(c.id, c.name)}
          />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SaveItem({
  label,
  checked,
  busy,
  onToggle,
}: {
  label: string;
  checked: boolean;
  busy: boolean;
  onToggle: () => void;
}) {
  return (
    <DropdownMenuCheckboxItem
      checked={checked}
      disabled={busy}
      onSelect={(e) => {
        e.preventDefault();
        onToggle();
      }}
    >
      <span className="truncate">{label}</span>
      {busy && (
        <CircleNotchIcon className="ml-auto size-3.5 animate-spin text-ink-10 motion-reduce:animate-none" />
      )}
    </DropdownMenuCheckboxItem>
  );
}
