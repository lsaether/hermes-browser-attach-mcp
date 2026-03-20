import type { ToolDefinition } from "../types.js";

export const browserTypeTool: ToolDefinition = {
  name: "browser_type",
  description: "Type text into an element by ref on the selected or specified live browser tab.",
  inputSchema: {
    type: "object",
    properties: {
      ref: { type: "string", description: "Element reference to type into." },
      text: { type: "string", description: "Text to type." },
      tabId: { type: "string", description: "Optional tab identifier." },
      profile: { type: "string", description: "Optional profile name." },
    },
    required: ["ref", "text"],
    additionalProperties: false,
  },
  async execute(input, context) {
    const ref = String(input.ref ?? "").trim();
    const text = String(input.text ?? "");
    if (!ref) {
      throw new Error("browser_type requires ref");
    }
    const profileName = typeof input.profile === "string" ? input.profile : undefined;
    const tabId = typeof input.tabId === "string" ? input.tabId : undefined;
    return await context.sessionManager.type(ref, text, { profileName, tabId });
  },
};
