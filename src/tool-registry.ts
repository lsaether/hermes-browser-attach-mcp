import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import type { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { toolDefinitions } from "./tools/index.js";
import type { AppConfig, SessionManager } from "./types.js";

export function registerTools(server: Server, config: AppConfig, sessionManager: SessionManager): void {
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: toolDefinitions.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const tool = toolDefinitions.find((entry) => entry.name === request.params.name);

    if (!tool) {
      throw new Error(`Unknown tool: ${request.params.name}`);
    }

    const input = (request.params.arguments ?? {}) as Record<string, unknown>;
    const result = await tool.execute(input, { config, sessionManager });

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  });
}
