import type { ToolDefinition } from "../types.js";

export const browserSnapshotTool: ToolDefinition = {
  name: "browser_snapshot",
  description: "Return a live browser snapshot with stable refs for the selected or specified tab.",
  inputSchema: {
    type: "object",
    properties: {
      tabId: { type: "string", description: "Optional tab identifier." },
      profile: { type: "string", description: "Optional profile name." },
    },
    additionalProperties: false,
  },
  async execute(input, context) {
    const profileName = typeof input.profile === "string" ? input.profile : undefined;
    const tabId = typeof input.tabId === "string" ? input.tabId : undefined;
    const snapshot = await context.sessionManager.getSnapshot({ profileName, tabId });
    return {
      tool: "browser_snapshot",
      ok: true,
      tabId: snapshot.tabId,
      url: snapshot.url,
      title: snapshot.title,
      snapshot: snapshot.snapshot,
      refs: snapshot.refs,
      stats: snapshot.stats,
      truncated: snapshot.truncated ?? false,
      timestamp: snapshot.timestamp,
    };
  },
};
