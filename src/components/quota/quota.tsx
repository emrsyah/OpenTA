"use client";

/**
 * Today's AI quota (src/lib/ai/quota.ts) in the UI: a meter in the sidebar, the full list
 * on Akun, and a one-line note next to each control that spends it. Everything reads one
 * SWR key; call `refreshQuota()` after an AI action so all of them update together.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import useSWR, { mutate } from "swr";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import type { QuotaItem, QuotaView } from "@/lib/ai/quota";
import type { AiAction } from "@/lib/ai/usage";
import { authClient } from "@/lib/auth/client";
import { cn } from "@/lib/utils";

const KEY = "/api/ai/quota";
const RESET = "pukul 00.00 WIB";

async function getQuota(url: string): Promise<QuotaView> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

export function useQuota() {
  const { data: session } = authClient.useSession();
  return useSWR(session?.user ? KEY : null, getQuota, {
    revalidateOnFocus: true,
    // Batches (Saring, Matriks) spend quota while a tab is open.
    refreshInterval: 60_000,
  });
}

/** Re-read the quota everywhere it is shown. */
export function refreshQuota() {
  void mutate(KEY);
}

/** The server's message for a refused AI request (HTTP 429), else null. */
export async function quotaRefusal(
  res: Response | null,
): Promise<string | null> {
  if (res?.status !== 429) return null;
  refreshQuota();
  const body = (await res.json().catch(() => null)) as {
    error?: string;
  } | null;
  return body?.error ?? "Kuota AI hari ini sudah habis. Bisa lagi besok.";
}

const nf = new Intl.NumberFormat("id-ID");

function itemOf(view: QuotaView | undefined, action: AiAction) {
  return view?.items.find((i) => i.action === action);
}

/** Why an action cannot run now, or null when it can. */
function blockedText(view: QuotaView, item: QuotaItem): string | null {
  if (view.app === "paused") {
    return `Kuota AI OpenTA hari ini sudah habis untuk semua. Bisa lagi ${RESET}.`;
  }
  if (
    view.app === "early" &&
    (item.action === "kriteria" || item.action === "sintesis")
  ) {
    return `Kuota AI OpenTA hampir habis hari ini, jadi ${item.label.toLowerCase()} ditunda sampai ${RESET}.`;
  }
  if (item.used >= item.limit) {
    return `Kuota ${item.label.toLowerCase()} hari ini habis. Bisa lagi ${RESET}.`;
  }
  return null;
}

/** True while `action` cannot run today, so its button can be disabled. */
export function useQuotaBlocked(action: AiAction): boolean {
  const { data } = useQuota();
  const item = itemOf(data, action);
  return !!(data && item && blockedText(data, item));
}

// ── Sidebar ──────────────────────────────────────────────────────────

/** Questions are what most students spend; the full list is one click away on Akun. */
export function SidebarQuota() {
  const { data } = useQuota();
  const item = itemOf(data, "tanya");
  if (!data || !item) return null;
  const blocked = blockedText(data, item);
  return (
    <Link
      href="/akun#kuota"
      className="focus-ring flex flex-col gap-2 rounded-lg px-2 py-2 transition-colors duration-150 ease-snappy pointer-fine:hover:bg-nav-active/60"
    >
      <Progress
        value={item.used}
        max={item.limit}
        label={
          <span className="font-normal text-ink-11">Pertanyaan hari ini</span>
        }
      />
      {blocked && (
        <span className="text-tag text-pretty text-warning-ink">{blocked}</span>
      )}
    </Link>
  );
}

// ── Akun ─────────────────────────────────────────────────────────────

const UNIT_HINT: Record<AiAction, string> = {
  tanya: "Tiap pertanyaan di Beranda",
  kriteria: "Tiap kali kriteria disusun untuk proyek baru",
  saring: "Paper yang dicek terhadap kriteria",
  matriks: "Sel yang diisi dari abstrak",
  sintesis: "Tiap kali sintesis dibuat",
};

export function QuotaList() {
  const { data, error, isLoading, mutate: retry } = useQuota();
  if (isLoading || (!data && !error)) {
    return <Skeleton className="h-64 w-full rounded-lg" />;
  }
  if (!data) {
    return (
      <p className="text-body text-ink-10">
        Kuota belum bisa dimuat.{" "}
        <button
          type="button"
          onClick={() => void retry()}
          className="focus-ring rounded-sm text-brand-ink underline-offset-2 hover:underline"
        >
          Coba lagi
        </button>
      </p>
    );
  }
  const appNote =
    data.app === "paused"
      ? `Kuota AI OpenTA hari ini sudah habis untuk semua pengguna. Semua fitur AI kembali ${RESET}.`
      : data.app === "early"
        ? `Kuota AI OpenTA hari ini hampir habis. Susun kriteria dan sintesis ditunda sampai ${RESET}; yang lain tetap jalan.`
        : null;
  return (
    <div className="flex flex-col gap-3">
      {appNote && (
        <p className="rounded-lg bg-warning-tint px-4 py-3 text-body text-pretty text-warning-ink">
          {appNote}
        </p>
      )}
      <div className="flex flex-col rounded-lg bg-raised shadow-card">
        {data.items.map((item) => (
          <div
            key={item.action}
            className="grid gap-2 border-line px-4 py-3 not-last:border-b-[0.5px] md:grid-cols-[160px_minmax(0,1fr)] md:items-center md:gap-4"
          >
            <div className="flex flex-col">
              <span className="text-body font-medium text-ink-11">
                {item.label}
              </span>
              <span className="text-meta text-ink-10">
                {UNIT_HINT[item.action]}
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-meta text-ink-10 tabular-nums">
                {nf.format(item.used)} dari {nf.format(item.limit)} {item.unit}
              </span>
              <Progress value={item.used} max={item.limit} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Next to a control ────────────────────────────────────────────────

/**
 * One line of meta text: what is left today, or why it cannot run. `quiet` hides it
 * while plenty is left (the composer, where it would be noise).
 */
export function QuotaNote({
  action,
  quiet = false,
  compact = false,
  fallback = null,
  className,
}: {
  action: AiAction;
  /** Show only when 3 or fewer are left, or when blocked. */
  quiet?: boolean;
  /** Few words, for a toolbar row ("Sisa 2 pertanyaan"). */
  compact?: boolean;
  /** Shown instead while the note is hidden. */
  fallback?: ReactNode;
  className?: string;
}) {
  const { data } = useQuota();
  const item = itemOf(data, action);
  if (!data || !item) return fallback;
  const blocked = blockedText(data, item);
  const left = Math.max(0, item.limit - item.used);
  if (!blocked && quiet && left > 3) return fallback;
  const text = blocked
    ? compact
      ? `Kuota habis sampai 00.00 WIB`
      : blocked
    : compact
      ? `Sisa ${nf.format(left)} ${item.unit}`
      : `Sisa ${nf.format(left)} dari ${nf.format(item.limit)} ${item.unit} hari ini`;
  return (
    <span
      title={compact && blocked ? blocked : undefined}
      className={cn(
        "text-meta text-pretty tabular-nums",
        blocked ? "text-warning-ink" : "text-ink-10",
        className,
      )}
    >
      {text}
    </span>
  );
}
