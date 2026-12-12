import type { Decision, Met } from "@/db/schema/review";

export const DECISION_LABEL: Record<Decision, string> = {
  pending: "Belum",
  include: "Masuk",
  maybe: "Ragu",
  exclude: "Keluar",
};

/** Badge variant per decision: hue means a status, never importance. */
export const DECISION_BADGE: Record<
  Decision,
  "success" | "warning" | "neutral" | "danger"
> = {
  pending: "neutral",
  include: "success",
  maybe: "warning",
  exclude: "neutral",
};

export const DECISION_DOT: Record<Decision, string> = {
  pending: "bg-ink-9",
  include: "bg-success-solid",
  maybe: "bg-brand",
  exclude: "bg-ink-9",
};

export const MET_LABEL: Record<Met, string> = {
  yes: "Terbukti",
  partial: "Sebagian",
  no: "Tidak",
};

export const MET_BADGE: Record<Met, "success" | "warning" | "neutral"> = {
  yes: "success",
  partial: "warning",
  no: "neutral",
};

/** Abstract highlights take the tint of their check's status. */
export const MET_TINT: Record<Met, string> = {
  yes: "bg-success-tint",
  partial: "bg-warning-tint",
  no: "bg-well",
};

const rtf = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });

export function savedAgo(iso: string, now = Date.now()): string {
  const s = Math.round((new Date(iso).getTime() - now) / 1000);
  if (s > -60) return "baru saja";
  const m = Math.round(s / 60);
  if (m > -60) return rtf.format(m, "minute");
  const h = Math.round(m / 60);
  if (h > -24) return rtf.format(h, "hour");
  return rtf.format(Math.round(h / 24), "day");
}
