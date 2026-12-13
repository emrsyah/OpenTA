"use client";

import { useEffect, useState } from "react";
import {
  DotsThreeIcon,
  KeyIcon,
  PencilSimpleIcon,
  PlugsConnectedIcon,
  PlusIcon,
  SignInIcon,
  TrashIcon,
  XCircleIcon,
} from "@/components/icons";
import { savedAgo } from "@/components/review/labels";
import { TopBar } from "@/components/shell/top-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { signInGoogle } from "@/lib/auth/client";
import type { KeyRow, UsageRow } from "@/lib/mcp/store";
import { TOOLS } from "@/lib/mcp/tools";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";
import { ExampleCard, InstallCard } from "./install";
import {
  ConfirmKeyDialog,
  CreateKeyDialog,
  RenameKeyDialog,
} from "./key-dialogs";
import { ToolsCard, UsageCard } from "./side-cards";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Gagal. Coba lagi.");
  return body as T;
}

const createdDate = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    // Fixed zone so the server render and the browser agree on the day.
    timeZone: "Asia/Jakarta",
  });

export function McpPage({
  signedIn,
  serverUrl,
  initialKeys = [],
  usage = { today: new Date().toISOString().slice(0, 10), rows: [] },
}: {
  signedIn: boolean;
  serverUrl: string;
  initialKeys?: KeyRow[];
  usage?: { today: string; rows: UsageRow[] };
}) {
  const [keys, setKeys] = useState(initialKeys);
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<KeyRow | null>(null);
  const [revoking, setRevoking] = useState<KeyRow | null>(null);
  const [deleting, setDeleting] = useState<KeyRow | null>(null);
  // Relative times are written on the client only, so server and client agree.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);

  const replace = (key: KeyRow) =>
    setKeys((ks) => ks.map((k) => (k.id === key.id ? key : k)));
  const sortKeys = (ks: KeyRow[]) =>
    [...ks].sort(
      (a, b) =>
        Number(!!a.revokedAt) - Number(!!b.revokedAt) ||
        b.createdAt.localeCompare(a.createdAt),
    );

  async function create(appLabel: string) {
    const r = await api<{ key: KeyRow; plain: string }>("/api/mcp/keys", {
      method: "POST",
      body: JSON.stringify({ appLabel }),
    });
    setKeys((ks) => sortKeys([r.key, ...ks]));
    return r;
  }
  async function patch(id: number, body: object) {
    const r = await api<{ key: KeyRow }>(`/api/mcp/keys/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
    return r.key;
  }

  const active = keys.filter((k) => !k.revokedAt);

  return (
    <>
      <TopBar
        actions={
          signedIn &&
          keys.length > 0 && (
            <Button onClick={() => setCreating(true)}>
              <PlusIcon />
              Kunci baru
            </Button>
          )
        }
      >
        <h1 className="truncate text-body font-medium text-ink-12">
          Integrasi MCP
        </h1>
      </TopBar>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-290 flex-col gap-6 px-5 pt-2 pb-12 md:px-6">
          <header className="flex flex-col gap-1.5">
            <h2 className="text-page font-medium text-balance text-ink-12">
              Pakai katalog TA dari aplikasimu sendiri
            </h2>
            <p className="max-w-160 text-body text-pretty text-ink-11">
              Hubungkan Claude, Cursor, atau aplikasi lain yang mendukung MCP.
              Aplikasimu bisa mencari skripsi, membuka detail TA, mencari dosen
              pembimbing, dan melihat statistik topik di katalog Telkom
              University.
            </p>
          </header>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="flex min-w-0 flex-col gap-6">
              <Card className="gap-3">
                <CardHeader>
                  <CardTitle className="text-row">Alamat server</CardTitle>
                  <CardDescription>
                    Streamable HTTP · kunci dikirim di header Authorization
                  </CardDescription>
                </CardHeader>
                <div className="flex items-center gap-2 rounded-md bg-well py-1.5 pr-1.5 pl-3">
                  <code className="min-w-0 flex-1 truncate text-body text-ink-12">
                    {serverUrl}
                  </code>
                  <CopyButton
                    value={serverUrl}
                    label="Salin alamat"
                    size="icon-sm"
                  />
                </div>
              </Card>

              <Card className="gap-3">
                <CardHeader>
                  <CardTitle className="text-row">Kunci per aplikasi</CardTitle>
                  <CardDescription>
                    Cabut satu kunci tanpa mengganggu aplikasi lain.
                  </CardDescription>
                  {keys.length > 0 && (
                    <CardAction className="text-meta text-ink-10 tabular-nums">
                      {active.length} aktif
                    </CardAction>
                  )}
                </CardHeader>
                {!signedIn ? (
                  <EmptyState
                    icon={<SignInIcon />}
                    title="Masuk dulu untuk membuat kunci"
                    description="Kunci terikat ke akunmu, jadi hanya kamu yang bisa melihat dan mencabutnya."
                    action={
                      <Button
                        variant="secondary"
                        onClick={() => signInGoogle()}
                      >
                        Masuk dengan Google
                      </Button>
                    }
                  />
                ) : keys.length === 0 ? (
                  <EmptyState
                    icon={<KeyIcon />}
                    title="Belum ada kunci"
                    description="Buat satu kunci untuk tiap aplikasi yang ingin kamu hubungkan."
                    action={
                      <Button onClick={() => setCreating(true)}>
                        <PlusIcon />
                        Buat kunci
                      </Button>
                    }
                  />
                ) : (
                  <ul className="-mx-5 border-t-[0.5px] border-line">
                    {keys.map((k) => (
                      <KeyItem
                        key={k.id}
                        k={k}
                        now={now}
                        onRename={() => setRenaming(k)}
                        onRevoke={() => setRevoking(k)}
                        onDelete={() => setDeleting(k)}
                      />
                    ))}
                  </ul>
                )}
              </Card>

              <InstallCard serverUrl={serverUrl} />
              <ExampleCard />
            </div>

            <aside className="flex min-w-0 flex-col gap-6">
              <ToolsCard
                keys={keys}
                onToggle={async (id, tools) =>
                  replace(await patch(id, { tools }))
                }
              />
              {signedIn && keys.length > 0 && (
                <UsageCard keys={keys} usage={usage} />
              )}
            </aside>
          </div>
        </div>
      </div>

      <CreateKeyDialog
        open={creating}
        onOpenChange={setCreating}
        onCreate={create}
      />
      <RenameKeyDialog
        keyRow={renaming}
        onOpenChange={(o) => !o && setRenaming(null)}
        onRename={async (id, appLabel) =>
          replace(await patch(id, { appLabel }))
        }
      />
      <ConfirmKeyDialog
        mode="revoke"
        keyRow={revoking}
        onOpenChange={(o) => !o && setRevoking(null)}
        onConfirm={async (id) => {
          const key = await patch(id, { revoke: true });
          setKeys((ks) => sortKeys(ks.map((k) => (k.id === id ? key : k))));
        }}
      />
      <ConfirmKeyDialog
        mode="delete"
        keyRow={deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        onConfirm={async (id) => {
          await api(`/api/mcp/keys/${id}`, { method: "DELETE" });
          setKeys((ks) => ks.filter((k) => k.id !== id));
        }}
      />
    </>
  );
}

function KeyItem({
  k,
  now,
  onRename,
  onRevoke,
  onDelete,
}: {
  k: KeyRow;
  now: number | null;
  onRename: () => void;
  onRevoke: () => void;
  onDelete: () => void;
}) {
  const revoked = !!k.revokedAt;
  const used = k.lastUsedAt
    ? `Dipakai ${now ? savedAgo(k.lastUsedAt, now) : ""}`
    : "Belum pernah dipakai";
  return (
    <li className="flex items-start gap-3 border-b-[0.5px] border-line px-5 py-3.5 last:border-b-0">
      <span
        className={cn(
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-well",
          revoked ? "text-ink-9" : "text-ink-10",
        )}
      >
        {revoked ? (
          <XCircleIcon className="size-4" />
        ) : (
          <PlugsConnectedIcon className="size-4" />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "truncate text-row font-medium",
              revoked ? "text-ink-10" : "text-ink-12",
            )}
          >
            {k.appLabel}
          </span>
          {revoked && <Badge variant="neutral">Dicabut</Badge>}
        </div>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-meta text-ink-10 md:gap-x-2 max-md:[&>[aria-hidden]]:hidden">
          <code className={revoked ? "text-ink-10" : "text-ink-11"}>
            {k.keyPrefix}…
          </code>
          <span aria-hidden>·</span>
          <span>Dibuat {createdDate(k.createdAt)}</span>
          <span aria-hidden>·</span>
          <span>
            {revoked && k.revokedAt
              ? `Dicabut ${createdDate(k.revokedAt)}`
              : used}
          </span>
          {!revoked && (
            <>
              <span aria-hidden>·</span>
              <span className="tabular-nums">
                {k.tools.length === TOOLS.length
                  ? "Semua tool"
                  : `${k.tools.length} dari ${TOOLS.length} tool`}
              </span>
            </>
          )}
        </p>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className="-mr-1.5 text-ink-10 pointer-coarse:size-11"
            aria-label={`Aksi untuk ${k.appLabel}`}
          >
            <DotsThreeIcon className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          {revoked ? (
            <DropdownMenuItem variant="destructive" onSelect={onDelete}>
              <TrashIcon />
              Hapus kunci
            </DropdownMenuItem>
          ) : (
            <>
              <DropdownMenuItem onSelect={onRename}>
                <PencilSimpleIcon />
                Ganti nama
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={onRevoke}>
                <XCircleIcon />
                Cabut kunci
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}
