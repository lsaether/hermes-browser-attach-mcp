import type { ToolDefinition } from "../types.js";

export const browserClickTool: ToolDefinition = {
  name: "browser_click",
  description: "Click an element by ref on the selected or specified live browser tab.",
  inputSchema: {
    type: "object",
    properties: {
      ref: { type: "string", description: "Element reference to click." },
      tabId: { type: "string", description: "Optional tab identifier." },
      profile: { type: "string", description: "Optional profile name." },
    },
    required: ["ref"],
    additionalProperties: false,
  },
  async execute(input, context) {
    const ref = String(input.ref ?? "").trim();
    if (!ref) {
      throw new Error("browser_click requires ref");
    }
    const profileName = typeof input.profile === "string" ? input.profile : undefined;
    const tabId = typeof input.tabId === "string" ? input.tabId : undefined;
    return await context.sessionManager.click(ref, { profileName, tabId });
  },
};
