#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import process from "node:process";
import { loadConfig } from "./config.js";
import { DefaultSessionManager } from "./session-manager.js";
import { registerTools } from "./tool-registry.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const sessionManager = new DefaultSessionManager(config);

  const server = new Server(
    {
      name: config.server.name,
      version: config.server.version,
    },
    {
      capabilities: {
        tools: {},
      },
    },
  );

  registerTools(server, config, sessionManager);

  const shutdown = async () => {
    await sessionManager.closeAll().catch(() => {});
    process.exit(0);
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[hermes-browser-attach-mcp] ${message}`);
  process.exit(1);
});
