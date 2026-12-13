/**
 * One MCP server per request (stateless Streamable HTTP), holding only the tools the
 * calling key has switched on: tools/list and tools/call both follow the switches.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { handlers, type ToolOutput } from "./handlers";
import type { AuthedKey } from "./store";
import { SERVER_INSTRUCTIONS, TOOLS, type ToolName, toolInput } from "./tools";

export function createMcpServer(
  key: AuthedKey,
  onCall: (tool: ToolName, ok: boolean) => void,
): McpServer {
  const server = new McpServer(
    { name: "openta", title: "OpenTA", version: "1.0.0" },
    { instructions: SERVER_INSTRUCTIONS },
  );
  for (const info of TOOLS) {
    if (!key.tools.includes(info.name)) continue;
    const run = handlers[info.name] as (args: unknown) => Promise<ToolOutput>;
    server.registerTool(
      info.name,
      {
        description: info.description,
        inputSchema: toolInput[info.name],
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args: unknown) => {
        let out: ToolOutput;
        try {
          out = await run(args);
        } catch (error) {
          console.error(`[mcp] ${info.name} failed:`, error);
          out = {
            text: "The catalog could not be read right now. Try again in a moment.",
            isError: true,
          };
        }
        onCall(info.name, !out.isError);
        return {
          content: [{ type: "text" as const, text: out.text }],
          isError: out.isError,
        };
      },
    );
  }
  return server;
}
