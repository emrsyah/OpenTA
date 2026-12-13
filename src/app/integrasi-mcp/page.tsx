import type { Metadata } from "next";
import { headers } from "next/headers";
import { McpPage } from "@/components/mcp/mcp-page";
import { auth } from "@/lib/auth";
import { listKeys, usageFor } from "@/lib/mcp/store";

export const metadata: Metadata = {
  title: { absolute: "Integrasi MCP · OpenTA" },
  description:
    "Pakai katalog TA Telkom University dari Claude, Cursor, atau aplikasi lain yang mendukung MCP",
};

/**
 * The address students paste into their apps. In production it comes from the configured
 * app URL, so a spoofed Host header cannot change it; in dev from the request (any port).
 */
function serverUrl(h: Headers) {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (process.env.NODE_ENV === "production" && configured) {
    return new URL("/api/mcp", configured).toString();
  }
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto =
    h.get("x-forwarded-proto")?.split(",")[0]?.trim() ??
    (host.startsWith("localhost") || host.startsWith("127.")
      ? "http"
      : "https");
  return `${proto}://${host}/api/mcp`;
}

export default async function IntegrasiMcpPage() {
  const h = await headers();
  const session = await auth.api.getSession({ headers: h });
  if (!session) {
    return <McpPage signedIn={false} serverUrl={serverUrl(h)} />;
  }
  const [keys, usage] = await Promise.all([
    listKeys(session.user.id),
    usageFor(session.user.id, 30),
  ]);
  return (
    <McpPage
      signedIn
      serverUrl={serverUrl(h)}
      initialKeys={keys}
      usage={usage}
    />
  );
}
