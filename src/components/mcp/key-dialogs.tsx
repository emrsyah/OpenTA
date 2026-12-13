"use client";

import { useEffect, useId, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldHint,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { KeyRow } from "@/lib/mcp/store";
import { CopyButton } from "./copy-button";

const SUGGESTIONS = ["Claude Desktop", "Claude Code", "Cursor"];

/** The key in a well, mono via <code>, with its own copy button. */
export function SecretBlock({ value }: { value: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md bg-well py-1.5 pr-1.5 pl-3">
      <code className="min-w-0 flex-1 text-meta break-all text-ink-12">
        {value}
      </code>
      <CopyButton value={value} label="Salin kunci" size="icon-sm" />
    </div>
  );
}

/**
 * Two steps in one dialog: name the app, then show the key once. Closing after the key
 * is shown drops it from memory; it cannot be read again.
 */
export function CreateKeyDialog({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Resolves with the plain key, or rejects with a message to show. */
  onCreate: (appLabel: string) => Promise<{ key: KeyRow; plain: string }>;
}) {
  const id = useId();
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ app: string; plain: string } | null>(
    null,
  );

  useEffect(() => {
    if (!open) {
      setLabel("");
      setError(null);
      setBusy(false);
      setCreated(null);
    }
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const name = label.replace(/\s+/g, " ").trim();
    if (!name) {
      setError("Isi nama aplikasinya dulu.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await onCreate(name);
      setCreated({ app: r.key.appLabel, plain: r.plain });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunci gagal dibuat.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Once the key is shown, only "Selesai" closes: a stray Esc or tap outside
          would lose a key that can never be shown again. */}
      <DialogContent
        showCloseButton={!created}
        onEscapeKeyDown={(e) => created && e.preventDefault()}
        onInteractOutside={(e) => created && e.preventDefault()}
      >
        {created ? (
          <>
            <DialogHeader>
              <DialogTitle>Kunci untuk {created.app}</DialogTitle>
              <DialogDescription>
                Tempel kunci ini di pengaturan MCP aplikasimu.
              </DialogDescription>
            </DialogHeader>
            <DialogBody>
              <SecretBlock value={created.plain} />
              <Alert variant="warning">
                <AlertTitle>Salin sekarang</AlertTitle>
                <AlertDescription>
                  Kunci ini hanya ditampilkan sekali. Kalau hilang, cabut lalu
                  buat kunci baru.
                </AlertDescription>
              </Alert>
            </DialogBody>
            <DialogFooter className="justify-end">
              <Button onClick={() => onOpenChange(false)}>Selesai</Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={submit} className="contents">
            <DialogHeader>
              <DialogTitle>Kunci baru</DialogTitle>
              <DialogDescription>
                Satu kunci untuk satu aplikasi, supaya bisa dicabut
                sendiri-sendiri.
              </DialogDescription>
            </DialogHeader>
            <DialogBody>
              <Field>
                <FieldLabel htmlFor={id}>Nama aplikasi</FieldLabel>
                <Input
                  id={id}
                  value={label}
                  maxLength={40}
                  autoFocus
                  autoComplete="off"
                  placeholder="Mis. Claude Desktop"
                  aria-invalid={!!error}
                  onChange={(e) => {
                    setLabel(e.target.value);
                    if (error) setError(null);
                  }}
                />
                {error ? (
                  <FieldError>{error}</FieldError>
                ) : (
                  <FieldHint>
                    Hanya untuk membedakan kunci di halaman ini.
                  </FieldHint>
                )}
              </Field>
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <Button
                    key={s}
                    type="button"
                    variant="secondary"
                    size="xs"
                    className="pointer-coarse:h-11"
                    onClick={() => {
                      setLabel(s);
                      setError(null);
                    }}
                  >
                    {s}
                  </Button>
                ))}
              </div>
            </DialogBody>
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => onOpenChange(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? (
                  <>
                    <Spinner />
                    Membuat…
                  </>
                ) : (
                  "Buat kunci"
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function RenameKeyDialog({
  keyRow,
  onOpenChange,
  onRename,
}: {
  keyRow: KeyRow | null;
  onOpenChange: (open: boolean) => void;
  onRename: (id: number, appLabel: string) => Promise<void>;
}) {
  const id = useId();
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setLabel(keyRow?.appLabel ?? "");
    setError(null);
    setBusy(false);
  }, [keyRow]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!keyRow) return;
    const name = label.replace(/\s+/g, " ").trim();
    if (!name) {
      setError("Isi nama aplikasinya dulu.");
      return;
    }
    setBusy(true);
    try {
      await onRename(keyRow.id, name);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nama gagal disimpan.");
      setBusy(false);
    }
  }

  return (
    <Dialog open={!!keyRow} onOpenChange={onOpenChange}>
      <DialogContent size="confirm">
        <form onSubmit={submit} className="contents">
          <DialogHeader>
            <DialogTitle>Ganti nama</DialogTitle>
            <DialogDescription>Kuncinya tetap sama.</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <Field>
              <FieldLabel htmlFor={id}>Nama aplikasi</FieldLabel>
              <Input
                id={id}
                value={label}
                maxLength={40}
                autoFocus
                autoComplete="off"
                aria-invalid={!!error}
                onChange={(e) => {
                  setLabel(e.target.value);
                  if (error) setError(null);
                }}
              />
              {error && <FieldError>{error}</FieldError>}
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? (
                <>
                  <Spinner />
                  Menyimpan…
                </>
              ) : (
                "Simpan"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Revoke or delete: the only places a solid danger button appears. */
export function ConfirmKeyDialog({
  mode,
  keyRow,
  onOpenChange,
  onConfirm,
}: {
  mode: "revoke" | "delete";
  keyRow: KeyRow | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (id: number) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Keep the last key on screen while the dialog animates out (keyRow is null by then),
  // and start clean for each new key.
  const [shown, setShown] = useState(keyRow);
  const [wasOpen, setWasOpen] = useState(!!keyRow);
  if (!!keyRow !== wasOpen) {
    setWasOpen(!!keyRow);
    if (keyRow) {
      // Each opening starts clean, even for the same key after a failure.
      setShown(keyRow);
      setBusy(false);
      setError(null);
    }
  }

  const revoke = mode === "revoke";
  return (
    <AlertDialog open={!!keyRow} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {revoke ? "Cabut kunci" : "Hapus kunci"} {shown?.appLabel}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {revoke
              ? "Aplikasi yang memakai kunci ini langsung tidak bisa mengakses OpenTA. Riwayat pemakaiannya tetap ada. Tindakan ini tidak bisa dibatalkan."
              : "Kunci dan riwayat pemakaiannya hilang dari grafik. Tindakan ini tidak bisa dibatalkan."}
          </AlertDialogDescription>
          {error && <p className="text-meta text-danger-ink">{error}</p>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy}
            onClick={async (e) => {
              e.preventDefault();
              if (!keyRow) return;
              setBusy(true);
              setError(null);
              try {
                await onConfirm(keyRow.id);
                onOpenChange(false);
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : "Gagal. Coba lagi.",
                );
                setBusy(false);
              }
            }}
          >
            {busy ? (
              <>
                <Spinner />
                {revoke ? "Mencabut…" : "Menghapus…"}
              </>
            ) : revoke ? (
              "Cabut kunci"
            ) : (
              "Hapus kunci"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
