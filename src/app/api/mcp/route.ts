/**
 * OpenTA MCP server: Streamable HTTP, stateless, JSON responses.
 * POST only. Every request authenticates first: `Authorization: Bearer ota_…` (a per-app
 * key from /integrasi-mcp). Missing, malformed, unknown or revoked keys get 401 before any work.
 */
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { after } from "next/server";
import { bearerKey } from "@/lib/mcp/keys";
import { createMcpServer } from "@/lib/mcp/server";
import { authenticate, recordUsage } from "@/lib/mcp/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function rpcError(
  status: number,
  code: number,
  message: string,
  headers: Record<string, string> = {},
) {
  return Response.json(
    { jsonrpc: "2.0", error: { code, message }, id: null },
    { status, headers },
  );
}

async function handle(req: Request): Promise<Response> {
  // Stateless: no server-to-client SSE stream (GET) and no session to end (DELETE).
  // The spec allows 405 for both. Checked first so they cost no rate limit or DB write.
  if (req.method !== "POST") {
    return rpcError(405, -32000, "Method not allowed. Use POST.", {
      Allow: "POST",
    });
  }
  // One request carries one message. JSON-RPC batches (dropped from the MCP spec in
  // 2025-06-18) would let many tool calls ride on a single rate-limit count.
  const body: unknown = await req
    .clone()
    .json()
    .catch(() => null);
  if (Array.isArray(body)) {
    return rpcError(400, -32600, "Batch requests are not supported.");
  }

  const plain = bearerKey(req.headers.get("authorization"));
  const auth = plain ? await authenticate(plain) : null;
  if (!auth || (!auth.ok && auth.status === 401)) {
    return rpcError(
      401,
      -32001,
      "Missing or invalid OpenTA key. Create one at /integrasi-mcp and send it as 'Authorization: Bearer <key>'.",
      { "WWW-Authenticate": 'Bearer realm="OpenTA"' },
    );
  }
  if (!auth.ok) {
    return rpcError(429, -32002, "Too many requests. Try again shortly.", {
      "Retry-After": String(auth.retryAfterSec),
    });
  }

  const key = auth.key;
  const server = createMcpServer(key, (tool, ok) => {
    after(() =>
      recordUsage(key.id, tool, ok).catch((error) =>
        console.error("[mcp] usage not recorded:", error),
      ),
    );
  });
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(req);
  } finally {
    after(() => server.close());
  }
}

export { handle as DELETE, handle as GET, handle as POST };
