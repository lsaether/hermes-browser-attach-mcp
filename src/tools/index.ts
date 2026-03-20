import type { ToolDefinition } from "../types.js";
import { browserAttachStatusTool } from "./attach-status.js";
import { browserListTabsTool } from "./list-tabs.js";
import { browserFocusTabTool } from "./focus-tab.js";
import { browserOpenTabTool } from "./open-tab.js";
import { browserCloseTabTool } from "./close-tab.js";
import { browserSnapshotTool } from "./snapshot.js";
import { browserClickTool } from "./click.js";
import { browserTypeTool } from "./type.js";

export const toolDefinitions: ToolDefinition[] = [
  browserAttachStatusTool,
  browserListTabsTool,
  browserFocusTabTool,
  browserOpenTabTool,
  browserCloseTabTool,
  browserSnapshotTool,
  browserClickTool,
  browserTypeTool,
];
