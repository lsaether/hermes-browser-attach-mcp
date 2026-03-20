export type LogLevel = "debug" | "info" | "warn" | "error";

export type BrowserKind = "chrome" | "brave" | "edge" | "chromium" | "custom";

export interface BrowserProfile {
  browserKind: BrowserKind;
  attachOnly: boolean;
  userDataDir?: string;
}

export interface AppConfig {
  server: {
    name: string;
    version: string;
  };
  logging: {
    level: LogLevel;
  };
  chromeMcp: {
    command: string;
    args: string[];
    connectionTimeoutMs: number;
  };
  defaultProfile: string;
  profiles: Record<string, BrowserProfile>;
}

export interface BrowserTab {
  tabId: string;
  url: string;
  title: string;
  selected: boolean;
}

export interface SnapshotCacheEntry {
  tabId: string;
  url: string;
  title: string;
  snapshot: string;
  refs: Record<string, { uid: string; role: string; name?: string; nth?: number }>;
  timestamp: number;
  stats: {
    lines: number;
    chars: number;
    refs: number;
    interactive: number;
  };
  truncated?: boolean;
}

export interface ToolContext {
  config: AppConfig;
  sessionManager: SessionManager;
}

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (input: Record<string, unknown>, context: ToolContext) => Promise<unknown> | unknown;
}

export interface AttachStatusResult {
  ok: boolean;
  tool: "browser_attach_status";
  profile: string;
  browserKind: BrowserKind;
  attachOnly: boolean;
  userDataDir?: string;
  connected: boolean;
  pid?: number | null;
  validatedTools?: string[];
  availableTabCount?: number;
  details: string;
  error?: string;
}

export interface SessionDiagnostics {
  connected: boolean;
  pid: number | null;
  validatedTools: string[];
  stderrTail: string[];
}

export interface SessionManager {
  getAttachStatus(profileName?: string): Promise<AttachStatusResult>;
  listTabs(profileName?: string): Promise<BrowserTab[]>;
  focusTab(tabId: string, profileName?: string): Promise<{ ok: true; tabId: string; profile: string }>;
  openTab(url: string, profileName?: string): Promise<{ ok: true; tabId: string; profile: string; url: string; title: string }>;
  closeTab(tabId: string, profileName?: string): Promise<{ ok: true; tabId: string; profile: string }>;
  getSnapshot(params?: { profileName?: string; tabId?: string }): Promise<SnapshotCacheEntry>;
  click(ref: string, params?: { profileName?: string; tabId?: string }): Promise<{ ok: true; tabId: string; profile: string; ref: string }>;
  type(ref: string, text: string, params?: { profileName?: string; tabId?: string }): Promise<{ ok: true; tabId: string; profile: string; ref: string; text: string }>;
  closeAll(): Promise<void>;
}
