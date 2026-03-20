import type { ToolDefinition } from "../types.js";

export const browserListTabsTool: ToolDefinition = {
  name: "browser_list_tabs",
  description: "List open tabs from a configured live Chrome/Brave profile.",
  inputSchema: {
    type: "object",
    properties: {
      profile: {
        type: "string",
        description: "Optional profile name. Defaults to the configured default profile.",
      },
    },
    additionalProperties: false,
  },
  async execute(input, context) {
    const profile = typeof input.profile === "string" ? input.profile : undefined;
    const tabs = await context.sessionManager.listTabs(profile);
    return {
      tool: "browser_list_tabs",
      ok: true,
      profile: profile ?? context.config.defaultProfile,
      tabs,
      count: tabs.length,
    };
  },
};
