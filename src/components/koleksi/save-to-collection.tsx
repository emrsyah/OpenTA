"use client";

import { useState } from "react";
import { toast } from "sonner";
import { BookmarkSimpleIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { koleksi, useSavedIndex } from "@/hooks/use-koleksi";
import { signInGoogle } from "@/lib/auth/client";
import { cn } from "@/lib/utils";
import { CollectionNameDialog } from "./collection-name-dialog";

export function failed(what: string) {
  toast.error(`${what} gagal. Coba lagi.`);
}

function askToSignIn() {
  toast.error("Masuk dulu untuk menyimpan", {
    action: { label: "Masuk dengan Google", onClick: () => signInGoogle() },
  });
}

/**
 * "Simpan ke koleksi": one control for one paper or many ("Simpan semua").
 * The menu lists every collection as a checkbox (multi-choice, DESIGN.md "Menu"); a mixed
 * selection shows the indeterminate box. Every change is optimistic and rolls back with a
 * toast if the server refuses. "Koleksi baru…" names one and saves into it.
 */
export function SaveToCollection({
  catalogIds,
  variant = "ghost",
  size = "xs",
  label,
  savedLabel = "Tersimpan",
  align = "end",
  className,
  onLoginRequired = askToSignIn,
}: {
  catalogIds: number[];
  variant?: "ghost" | "secondary";
  size?: "xs" | "sm" | "2xs" | "default";
  /** Defaults to "Simpan" (one paper) / "Simpan semua" (many). */
  label?: string;
  savedLabel?: string;
  align?: "start" | "end";
  className?: string;
  onLoginRequired?: () => void;
}) {
  const { data, signedIn, authPending } = useSavedIndex();
  const [naming, setNaming] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const saved = data?.saved ?? {};
  const savedCount = catalogIds.filter((id) => id in saved).length;
  const allSaved = catalogIds.length > 0 && savedCount === catalogIds.length;
  const many = catalogIds.length > 1;
  const text = allSaved
    ? savedLabel
    : (label ?? (many ? "Simpan semua" : "Simpan"));

  const run = (p: Promise<unknown>, what: string) =>
    p.catch(() => failed(what));

  const toggle = (collectionId: number, inAll: boolean) =>
    run(
      inAll
        ? koleksi.remove(catalogIds, collectionId)
        : koleksi.save(catalogIds, collectionId),
      inAll ? "Mengeluarkan dari koleksi" : "Menyimpan",
    );

  if (!signedIn) {
    return (
      <Button
        variant={variant}
        size={size}
        className={className}
        disabled={authPending || !catalogIds.length}
        onClick={onLoginRequired}
      >
        <BookmarkSimpleIcon />
        {label ?? (many ? "Simpan semua" : "Simpan")}
      </Button>
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant={variant}
            size={size}
            className={className}
            disabled={!catalogIds.length}
            aria-label={many ? undefined : `${text}: pilih koleksi`}
          >
            <BookmarkSimpleIcon
              weight={allSaved ? "fill" : "bold"}
              className={cn(allSaved && "text-ink-12")}
            />
            {text}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align={align} className="w-64">
          <DropdownMenuLabel>
            {many ? `Simpan ${catalogIds.length} paper ke` : "Simpan ke"}
          </DropdownMenuLabel>
          {!allSaved && (
            <DropdownMenuItem
              onSelect={() => run(koleksi.save(catalogIds, null), "Menyimpan")}
            >
              <BookmarkSimpleIcon />
              {many ? "Simpan semua tanpa koleksi" : "Simpan tanpa koleksi"}
            </DropdownMenuItem>
          )}
          {data === undefined ? (
            <p className="px-2.5 py-2 text-meta text-ink-10">Memuat koleksi…</p>
          ) : (
            data.collections.map((k) => {
              const inCount = catalogIds.filter((id) =>
                saved[id]?.includes(k.id),
              ).length;
              const inAll = inCount === catalogIds.length;
              return (
                <DropdownMenuCheckboxItem
                  key={k.id}
                  checked={inAll ? true : inCount > 0 ? "indeterminate" : false}
                  // Stay open: several collections in a row.
                  onSelect={(e) => {
                    e.preventDefault();
                    toggle(k.id, inAll);
                  }}
                >
                  <span className="min-w-0 flex-1 truncate">{k.name}</span>
                  <span className="text-tag text-ink-10 tabular-nums">
                    {k.count}
                  </span>
                </DropdownMenuCheckboxItem>
              );
            })
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setNaming(true)}>
            <PlusIcon />
            Koleksi baru…
          </DropdownMenuItem>
          {savedCount > 0 && (
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => setConfirming(true)}
            >
              <TrashIcon />
              Hapus dari tersimpan
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <CollectionNameDialog
        open={naming}
        onOpenChange={setNaming}
        title="Koleksi baru"
        description={
          many
            ? `${catalogIds.length} paper langsung masuk ke koleksi ini.`
            : "Paper ini langsung masuk ke koleksi ini."
        }
        confirmLabel="Buat dan simpan"
        onSubmit={async (name) => {
          const k = await koleksi.create(name);
          await run(koleksi.save(catalogIds, k.id), "Menyimpan");
        }}
      />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={
          many
            ? `Hapus ${savedCount} paper dari tersimpan?`
            : "Hapus paper ini dari tersimpan?"
        }
        description="Paper keluar dari semua koleksimu, dan catatannya ikut terhapus. Paper di katalog tidak berubah."
        confirmLabel="Hapus"
        onConfirm={() =>
          run(
            koleksi.remove(
              catalogIds.filter((id) => id in saved),
              null,
            ),
            "Menghapus",
          )
        }
      />
    </>
  );
}
