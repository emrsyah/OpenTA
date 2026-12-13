"use client";

import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { DesktopIcon, DeviceMobileIcon, SignOutIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { authClient } from "@/lib/auth/client";
import { deviceOf } from "@/lib/profile/device";

type SessionRow = {
  id: string;
  token: string;
  userAgent?: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

async function listSessions(): Promise<SessionRow[]> {
  const { data, error } = await authClient.listSessions();
  if (error) throw new Error(error.message ?? "listSessions");
  return (data ?? []) as SessionRow[];
}

const rtf = new Intl.RelativeTimeFormat("id", { numeric: "auto" });

/** "Aktif 3 jam lalu": the session's last refresh (better-auth updates it daily). */
function lastActive(at: Date | string): string {
  const diff = (new Date(at).getTime() - Date.now()) / 1000;
  const steps: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["minute", 60],
    ["hour", 3600],
    ["day", 86400],
  ];
  if (Math.abs(diff) < 60) return "Aktif baru saja";
  let unit: Intl.RelativeTimeFormatUnit = "minute";
  let size = 60;
  for (const [u, s] of steps) if (Math.abs(diff) >= s) [unit, size] = [u, s];
  return `Aktif ${rtf.format(Math.round(diff / size), unit)}`;
}

/**
 * Akun "Sesi": where the account is signed in, sign out of one or all other devices, and
 * sign out here. Nothing in this section deletes data.
 */
export function SessionsSection({ currentToken }: { currentToken?: string }) {
  const sessions = useSWR("auth-sessions", listSessions, {
    revalidateOnFocus: false,
  });
  const [busy, setBusy] = useState<string | null>(null);

  const list = [...(sessions.data ?? [])].sort((a, b) =>
    a.token === currentToken
      ? -1
      : b.token === currentToken
        ? 1
        : new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
  const others = list.filter((s) => s.token !== currentToken);

  const run = async (
    key: string,
    action: () => Promise<{ error: unknown }>,
  ) => {
    setBusy(key);
    try {
      const { error } = await action();
      if (error) throw error;
      await sessions.mutate();
    } catch {
      toast.error("Belum berhasil, coba lagi");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {sessions.error ? (
        <EmptyState
          title="Daftar perangkat belum bisa dimuat"
          description="Periksa koneksimu lalu coba lagi."
          action={
            <Button
              variant="secondary"
              size="xs"
              onClick={() => sessions.mutate()}
            >
              Coba lagi
            </Button>
          }
        />
      ) : (
        <ul className="flex flex-col rounded-lg bg-raised shadow-card">
          {sessions.isLoading
            ? [0, 1].map((i) => (
                <li
                  key={i}
                  className="flex min-h-14 items-center gap-3 border-line px-4 not-last:border-b-[0.5px]"
                >
                  <Skeleton className="size-4" />
                  <div className="flex flex-1 flex-col gap-1.5">
                    <Skeleton className="h-3.5 w-40" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </li>
              ))
            : list.map((s) => {
                const device = deviceOf(s.userAgent);
                const Icon = device.mobile ? DeviceMobileIcon : DesktopIcon;
                const here = s.token === currentToken;
                return (
                  <li
                    key={s.id}
                    className="flex min-h-14 items-center gap-3 border-line px-4 py-2.5 not-last:border-b-[0.5px]"
                  >
                    <Icon className="size-4 shrink-0 text-ink-10" />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-body font-medium text-ink-12">
                        {device.label}
                      </span>
                      <span className="text-meta text-ink-10">
                        {here ? "Perangkat ini" : lastActive(s.updatedAt)}
                      </span>
                    </div>
                    {!here && (
                      <Button
                        variant="ghost"
                        size="xs"
                        disabled={busy !== null}
                        className="pointer-coarse:h-11"
                        onClick={() =>
                          run(s.id, () =>
                            authClient.revokeSession({ token: s.token }),
                          )
                        }
                      >
                        {busy === s.id ? <Spinner /> : null}
                        Keluarkan
                      </Button>
                    )}
                  </li>
                );
              })}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {others.length > 1 && (
          <Button
            variant="secondary"
            size="sm"
            disabled={busy !== null}
            className="pointer-coarse:h-11"
            onClick={() =>
              run("others", () => authClient.revokeOtherSessions())
            }
          >
            {busy === "others" && <Spinner />}
            Keluar dari {others.length} perangkat lain
          </Button>
        )}
        <Button
          variant="secondary"
          size="sm"
          disabled={busy !== null}
          className="pointer-coarse:h-11"
          onClick={async () => {
            setBusy("self");
            try {
              const res = await authClient.signOut();
              if (res?.error) throw res.error;
              window.location.href = "/";
            } catch {
              setBusy(null);
              toast.error("Belum berhasil keluar, coba lagi");
            }
          }}
        >
          {busy === "self" ? <Spinner /> : <SignOutIcon />}
          Keluar dari akun
        </Button>
      </div>
      <p className="text-meta text-ink-10">
        Perangkat yang dikeluarkan perlu masuk lagi. Percakapan, koleksi dan
        proyekmu tetap tersimpan.
      </p>
    </div>
  );
}
