import type { ToolDefinition } from "../types.js";

export const browserCloseTabTool: ToolDefinition = {
  name: "browser_close_tab",
  description: "Close a live browser tab by tabId.",
  inputSchema: {
    type: "object",
    properties: {
      tabId: { type: "string", description: "Tab identifier to close." },
      profile: { type: "string", description: "Optional profile name." },
    },
    required: ["tabId"],
    additionalProperties: false,
  },
  async execute(input, context) {
    const tabId = String(input.tabId ?? "").trim();
    if (!tabId) {
      throw new Error("browser_close_tab requires tabId");
    }
    const profile = typeof input.profile === "string" ? input.profile : undefined;
    return await context.sessionManager.closeTab(tabId, profile);
  },
};
