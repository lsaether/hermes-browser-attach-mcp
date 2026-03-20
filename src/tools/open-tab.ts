import type { ToolDefinition } from "../types.js";

export const browserOpenTabTool: ToolDefinition = {
  name: "browser_open_tab",
  description: "Open a new live browser tab for a URL.",
  inputSchema: {
    type: "object",
    properties: {
      url: { type: "string", description: "URL to open." },
      profile: { type: "string", description: "Optional profile name." },
    },
    required: ["url"],
    additionalProperties: false,
  },
  async execute(input, context) {
    const url = String(input.url ?? "").trim();
    if (!url) {
      throw new Error("browser_open_tab requires url");
    }
    const profile = typeof input.profile === "string" ? input.profile : undefined;
    return await context.sessionManager.openTab(url, profile);
  },
};
