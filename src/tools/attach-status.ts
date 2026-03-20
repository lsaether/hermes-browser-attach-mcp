import type { ToolDefinition } from "../types.js";

export const browserAttachStatusTool: ToolDefinition = {
  name: "browser_attach_status",
  description: "Return real browser attach status for a configured local Chrome/Brave profile.",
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
    return await context.sessionManager.getAttachStatus(profile);
  },
};
