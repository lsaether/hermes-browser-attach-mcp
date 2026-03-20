import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import process from "node:process";
import type { AppConfig, BrowserProfile, BrowserTab, SessionDiagnostics } from "./types.js";
import type { ChromeMcpSnapshotNode } from "./snapshot.js";

const REQUIRED_TOOLS = [
  "list_pages",
  "new_page",
  "select_page",
  "close_page",
  "take_snapshot",
  "click",
  "fill",
] as const;

type ChromeMcpSession = {
  client: Client;
  transport: StdioClientTransport;
  ready: Promise<void>;
  diagnostics: SessionDiagnostics;
};

type ChromeMcpToolResult = {
  structuredContent?: Record<string, unknown>;
  content?: Array<Record<string, unknown>>;
  isError?: boolean;
};

type ChromeMcpStructuredPage = {
  id: number;
  url?: string;
  title?: string;
  selected?: boolean;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function extractTextBlocks(result: ChromeMcpToolResult): string[] {
  const content = Array.isArray(result.content) ? result.content : [];
  return content
    .map((entry) => {
      const record = asRecord(entry);
      return record && typeof record.text === "string" ? record.text : "";
    })
    .filter(Boolean);
}

function extractMessage(result: ChromeMcpToolResult): string {
  const structured = asRecord(result.structuredContent);
  const msg = structured?.message;
  if (typeof msg === "string" && msg.trim()) {
    return msg;
  }
  return extractTextBlocks(result).find((block) => block.trim()) ?? "";
}

function parseStructuredPages(value: unknown): ChromeMcpStructuredPage[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const out: ChromeMcpStructuredPage[] = [];
  for (const entry of value) {
    const record = asRecord(entry);
    if (!record || typeof record.id !== "number") {
      continue;
    }
    out.push({
      id: record.id,
      url: typeof record.url === "string" ? record.url : undefined,
      title: typeof record.title === "string" ? record.title : undefined,
      selected: record.selected === true,
    });
  }
  return out;
}

function extractSnapshot(result: ChromeMcpToolResult): ChromeMcpSnapshotNode {
  const structured = asRecord(result.structuredContent) ?? {};
  const snapshot = asRecord(structured.snapshot);
  if (!snapshot) {
    throw new Error("chrome-devtools-mcp snapshot response was missing structured snapshot data");
  }
  return snapshot as unknown as ChromeMcpSnapshotNode;
}

function parseTextPages(textBlocks: string[]): ChromeMcpStructuredPage[] {
  const pages: ChromeMcpStructuredPage[] = [];
  for (const block of textBlocks) {
    for (const line of block.split(/\r?\n/)) {
      const match = line.match(/^\s*(\d+):\s+(.+?)(?:\s+\[(selected)\])?\s*$/i);
      if (!match) {
        continue;
      }
      pages.push({
        id: Number.parseInt(match[1] ?? "", 10),
        url: match[2]?.trim() || undefined,
        selected: Boolean(match[3]),
      });
    }
  }
  return pages;
}

function toBrowserTabs(pages: ChromeMcpStructuredPage[]): BrowserTab[] {
  return pages.map((page) => ({
    tabId: String(page.id),
    title: page.title ?? "",
    url: page.url ?? "",
    selected: page.selected === true,
  }));
}

function buildArgs(config: AppConfig, profile: BrowserProfile): string[] {
  return profile.userDataDir
    ? [...config.chromeMcp.args, "--userDataDir", profile.userDataDir]
    : [...config.chromeMcp.args];
}

function buildCacheKey(profileName: string, profile: BrowserProfile): string {
  return JSON.stringify([profileName, profile.browserKind, profile.userDataDir ?? ""]);
}

export class ChromeMcpClientManager {
  private sessions = new Map<string, ChromeMcpSession>();
  private pending = new Map<string, Promise<ChromeMcpSession>>();

  constructor(private readonly config: AppConfig) {}

  async closeAll(): Promise<void> {
    for (const session of this.sessions.values()) {
      await session.client.close().catch(() => {});
    }
    this.sessions.clear();
    this.pending.clear();
  }

  private async createSession(profileName: string, profile: BrowserProfile): Promise<ChromeMcpSession> {
    const transport = new StdioClientTransport({
      command: this.config.chromeMcp.command,
      args: buildArgs(this.config, profile),
      cwd: process.cwd(),
      stderr: "pipe",
    });

    const diagnostics: SessionDiagnostics = {
      connected: false,
      pid: null,
      validatedTools: [],
      stderrTail: [],
    };

    const stderr = transport.stderr;
    if (stderr) {
      stderr.on("data", (chunk) => {
        const text = String(chunk).trim();
        if (!text) {
          return;
        }
        diagnostics.stderrTail.push(text);
        if (diagnostics.stderrTail.length > 20) {
          diagnostics.stderrTail.shift();
        }
      });
    }

    const client = new Client(
      { name: this.config.server.name, version: this.config.server.version },
      {},
    );

    const ready = (async () => {
      await client.connect(transport);
      diagnostics.pid = transport.pid;
      const tools = await client.listTools();
      const available = new Set(tools.tools.map((tool) => tool.name));
      const missing = REQUIRED_TOOLS.filter((tool) => !available.has(tool));
      if (missing.length > 0) {
        throw new Error(
          `chrome-devtools-mcp missing expected tools for profile \"${profileName}\": ${missing.join(", ")}`,
        );
      }
      diagnostics.validatedTools = [...REQUIRED_TOOLS];
      diagnostics.connected = true;
    })();

    return { client, transport, ready, diagnostics };
  }

  private async getSession(profileName: string, profile: BrowserProfile): Promise<ChromeMcpSession> {
    const key = buildCacheKey(profileName, profile);
    const existing = this.sessions.get(key);
    if (existing && existing.transport.pid !== null) {
      try {
        await existing.ready;
        return existing;
      } catch {
        this.sessions.delete(key);
        await existing.client.close().catch(() => {});
      }
    }

    let pending = this.pending.get(key);
    if (!pending) {
      pending = this.createSession(profileName, profile);
      this.pending.set(key, pending);
    }

    try {
      const created = await pending;
      await created.ready;
      this.sessions.set(key, created);
      return created;
    } finally {
      if (this.pending.get(key) === pending) {
        this.pending.delete(key);
      }
    }
  }

  async getDiagnostics(profileName: string, profile: BrowserProfile): Promise<SessionDiagnostics> {
    const session = await this.getSession(profileName, profile);
    await session.ready;
    return session.diagnostics;
  }

  async listTabs(profileName: string, profile: BrowserProfile): Promise<BrowserTab[]> {
    const session = await this.getSession(profileName, profile);
    let result: ChromeMcpToolResult;
    try {
      result = (await session.client.callTool({
        name: "list_pages",
        arguments: {},
      })) as ChromeMcpToolResult;
    } catch (error) {
      await this.invalidate(profileName, profile);
      throw error;
    }

    if (result.isError) {
      throw new Error(extractMessage(result) || "chrome-devtools-mcp list_pages failed");
    }

    const structuredPages = parseStructuredPages(asRecord(result.structuredContent)?.pages);
    const pages = structuredPages.length > 0 ? structuredPages : parseTextPages(extractTextBlocks(result));
    return toBrowserTabs(pages);
  }

  async focusTab(profileName: string, profile: BrowserProfile, tabId: string): Promise<void> {
    const session = await this.getSession(profileName, profile);
    try {
      const result = (await session.client.callTool({
        name: "select_page",
        arguments: { pageId: Number.parseInt(tabId, 10), bringToFront: true },
      })) as ChromeMcpToolResult;
      if (result.isError) {
        throw new Error(extractMessage(result) || "chrome-devtools-mcp select_page failed");
      }
    } catch (error) {
      await this.invalidate(profileName, profile);
      throw error;
    }
  }

  async openTab(profileName: string, profile: BrowserProfile, url: string): Promise<BrowserTab> {
    const session = await this.getSession(profileName, profile);
    try {
      const result = (await session.client.callTool({
        name: "new_page",
        arguments: { url },
      })) as ChromeMcpToolResult;
      if (result.isError) {
        throw new Error(extractMessage(result) || "chrome-devtools-mcp new_page failed");
      }
      const structuredPages = parseStructuredPages(asRecord(result.structuredContent)?.pages);
      const pages = structuredPages.length > 0 ? structuredPages : parseTextPages(extractTextBlocks(result));
      const chosen = pages.find((page) => page.selected) ?? pages.at(-1);
      if (!chosen) {
        throw new Error("chrome-devtools-mcp did not return the created page");
      }
      return {
        tabId: String(chosen.id),
        url: chosen.url ?? url,
        title: chosen.title ?? "",
        selected: chosen.selected === true,
      };
    } catch (error) {
      await this.invalidate(profileName, profile);
      throw error;
    }
  }

  async closeTab(profileName: string, profile: BrowserProfile, tabId: string): Promise<void> {
    const session = await this.getSession(profileName, profile);
    try {
      const result = (await session.client.callTool({
        name: "close_page",
        arguments: { pageId: Number.parseInt(tabId, 10) },
      })) as ChromeMcpToolResult;
      if (result.isError) {
        throw new Error(extractMessage(result) || "chrome-devtools-mcp close_page failed");
      }
    } catch (error) {
      await this.invalidate(profileName, profile);
      throw error;
    }
  }

  async takeSnapshot(profileName: string, profile: BrowserProfile, tabId: string): Promise<ChromeMcpSnapshotNode> {
    const session = await this.getSession(profileName, profile);
    try {
      const result = (await session.client.callTool({
        name: "take_snapshot",
        arguments: { pageId: Number.parseInt(tabId, 10) },
      })) as ChromeMcpToolResult;
      if (result.isError) {
        throw new Error(extractMessage(result) || "chrome-devtools-mcp take_snapshot failed");
      }
      return extractSnapshot(result);
    } catch (error) {
      await this.invalidate(profileName, profile);
      throw error;
    }
  }

  async click(profileName: string, profile: BrowserProfile, tabId: string, uid: string): Promise<void> {
    const session = await this.getSession(profileName, profile);
    try {
      const result = (await session.client.callTool({
        name: "click",
        arguments: { pageId: Number.parseInt(tabId, 10), uid },
      })) as ChromeMcpToolResult;
      if (result.isError) {
        throw new Error(extractMessage(result) || "chrome-devtools-mcp click failed");
      }
    } catch (error) {
      await this.invalidate(profileName, profile);
      throw error;
    }
  }

  async fill(profileName: string, profile: BrowserProfile, tabId: string, uid: string, value: string): Promise<void> {
    const session = await this.getSession(profileName, profile);
    try {
      const result = (await session.client.callTool({
        name: "fill",
        arguments: { pageId: Number.parseInt(tabId, 10), uid, value },
      })) as ChromeMcpToolResult;
      if (result.isError) {
        throw new Error(extractMessage(result) || "chrome-devtools-mcp fill failed");
      }
    } catch (error) {
      await this.invalidate(profileName, profile);
      throw error;
    }
  }

  private async invalidate(profileName: string, profile: BrowserProfile): Promise<void> {
    const key = buildCacheKey(profileName, profile);
    const existing = this.sessions.get(key);
    if (existing) {
      this.sessions.delete(key);
      await existing.client.close().catch(() => {});
    }
  }
}
