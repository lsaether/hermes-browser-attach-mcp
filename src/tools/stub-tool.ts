import type { ToolContext, ToolDefinition } from "../types.js";

export function createStubTool(
  name: string,
  description: string,
  inputSchema: Record<string, unknown>,
  message: string,
): ToolDefinition {
  return {
    name,
    description,
    inputSchema,
    async execute(input: Record<string, unknown>, _context: ToolContext): Promise<unknown> {
      return {
        tool: name,
        ok: true,
        stub: true,
        message,
        input,
      };
    },
  };
}
