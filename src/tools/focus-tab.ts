import type { ToolDefinition } from "../types.js";

export const browserFocusTabTool: ToolDefinition = {
  name: "browser_focus_tab",
  description: "Focus a live browser tab by tabId.",
  inputSchema: {
    type: "object",
    properties: {
      tabId: { type: "string", description: "Tab identifier to focus." },
      profile: { type: "string", description: "Optional profile name." },
    },
    required: ["tabId"],
    additionalProperties: false,
  },
  async execute(input, context) {
    const tabId = String(input.tabId ?? "").trim();
    if (!tabId) {
      throw new Error("browser_focus_tab requires tabId");
    }
    const profile = typeof input.profile === "string" ? input.profile : undefined;
    return await context.sessionManager.focusTab(tabId, profile);
  },
};
