import { buildAiSnapshotFromChromeMcpSnapshot } from "./snapshot.js";
import type {
  AppConfig,
  AttachStatusResult,
  BrowserProfile,
  BrowserTab,
  SessionManager,
  SnapshotCacheEntry,
} from "./types.js";
import { ChromeMcpClientManager } from "./chrome-mcp-client.js";

function resolveProfile(config: AppConfig, profileName?: string): { name: string; profile: BrowserProfile } {
  const chosen = profileName?.trim() || config.defaultProfile;
  const profile = config.profiles[chosen];
  if (!profile) {
    throw new Error(`Unknown profile \"${chosen}\". Available profiles: ${Object.keys(config.profiles).join(", ")}`);
  }
  return { name: chosen, profile };
}

function buildGuidance(profileName: string, profile: BrowserProfile): string {
  const inspectPage =
    profile.browserKind === "brave"
      ? "brave://inspect/#remote-debugging"
      : profile.browserKind === "edge"
        ? "edge://inspect/#remote-debugging"
        : "chrome://inspect/#remote-debugging";

  return [
    `Attach failed for profile \"${profileName}\" (${profile.browserKind}).`,
    `Make sure the browser is running and remote debugging is enabled from ${inspectPage}.`,
    "If prompted by the browser, approve the connection request.",
    profile.userDataDir
      ? `Configured userDataDir: ${profile.userDataDir}`
      : "Using the browser's default local profile.",
  ].join(" ");
}

function pickDefaultTab(tabs: BrowserTab[]): BrowserTab | null {
  return tabs.find((tab) => tab.selected) ?? tabs[0] ?? null;
}

export class DefaultSessionManager implements SessionManager {
  private readonly chromeMcp: ChromeMcpClientManager;
  private readonly lastTabByProfile = new Map<string, string>();
  private readonly snapshotCacheByProfile = new Map<string, Map<string, SnapshotCacheEntry>>();

  constructor(private readonly config: AppConfig) {
    this.chromeMcp = new ChromeMcpClientManager(config);
  }

  async closeAll(): Promise<void> {
    await this.chromeMcp.closeAll();
  }

  private rememberLastTab(profileName: string, tabId: string): void {
    this.lastTabByProfile.set(profileName, tabId);
  }

  private cacheSnapshot(profileName: string, entry: SnapshotCacheEntry): void {
    let profileCache = this.snapshotCacheByProfile.get(profileName);
    if (!profileCache) {
      profileCache = new Map<string, SnapshotCacheEntry>();
      this.snapshotCacheByProfile.set(profileName, profileCache);
    }
    profileCache.set(entry.tabId, entry);
  }

  private getSnapshotCache(profileName: string, tabId: string): SnapshotCacheEntry | undefined {
    return this.snapshotCacheByProfile.get(profileName)?.get(tabId);
  }

  private async resolveTab(profileName: string, profile: BrowserProfile, tabId?: string): Promise<BrowserTab> {
    const tabs = await this.chromeMcp.listTabs(profileName, profile);
    if (tabs.length === 0) {
      throw new Error(`No open tabs found for profile \"${profileName}\".`);
    }

    const explicit = tabId?.trim();
    if (explicit) {
      const found = tabs.find((tab) => tab.tabId === explicit);
      if (!found) {
        throw new Error(`Tab \"${explicit}\" not found for profile \"${profileName}\".`);
      }
      this.rememberLastTab(profileName, found.tabId);
      return found;
    }

    const remembered = this.lastTabByProfile.get(profileName);
    if (remembered) {
      const found = tabs.find((tab) => tab.tabId === remembered);
      if (found) {
        return found;
      }
    }

    const chosen = pickDefaultTab(tabs);
    if (!chosen) {
      throw new Error(`No selectable tab found for profile \"${profileName}\".`);
    }
    this.rememberLastTab(profileName, chosen.tabId);
    return chosen;
  }

  private async resolveSnapshotTarget(params?: { profileName?: string; tabId?: string }): Promise<{
    profileName: string;
    profile: BrowserProfile;
    tab: BrowserTab;
  }> {
    const { name, profile } = resolveProfile(this.config, params?.profileName);
    const tab = await this.resolveTab(name, profile, params?.tabId);
    return { profileName: name, profile, tab };
  }

  private resolveRef(profileName: string, tabId: string, ref: string): string {
    const cache = this.getSnapshotCache(profileName, tabId);
    if (!cache) {
      throw new Error(
        `No snapshot cache found for tab \"${tabId}\" in profile \"${profileName}\". Run browser_snapshot first.`,
      );
    }
    const entry = cache.refs[ref];
    if (!entry) {
      throw new Error(
        `Ref \"${ref}\" not found in latest snapshot for tab \"${tabId}\" in profile \"${profileName}\". Re-run browser_snapshot.`,
      );
    }
    return entry.uid;
  }

  async getAttachStatus(profileName?: string): Promise<AttachStatusResult> {
    const { name, profile } = resolveProfile(this.config, profileName);
    try {
      const diagnostics = await this.chromeMcp.getDiagnostics(name, profile);
      const tabs = await this.chromeMcp.listTabs(name, profile);
      const selected = pickDefaultTab(tabs);
      if (selected) {
        this.rememberLastTab(name, selected.tabId);
      }
      return {
        ok: true,
        tool: "browser_attach_status",
        profile: name,
        browserKind: profile.browserKind,
        attachOnly: profile.attachOnly,
        userDataDir: profile.userDataDir,
        connected: diagnostics.connected,
        pid: diagnostics.pid,
        validatedTools: diagnostics.validatedTools,
        availableTabCount: tabs.length,
        details: `Connected to ${profile.browserKind} via chrome-devtools-mcp.`,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        ok: false,
        tool: "browser_attach_status",
        profile: name,
        browserKind: profile.browserKind,
        attachOnly: profile.attachOnly,
        userDataDir: profile.userDataDir,
        connected: false,
        details: buildGuidance(name, profile),
        error: message,
      };
    }
  }

  async listTabs(profileName?: string): Promise<BrowserTab[]> {
    const { name, profile } = resolveProfile(this.config, profileName);
    const tabs = await this.chromeMcp.listTabs(name, profile);
    const selected = pickDefaultTab(tabs);
    if (selected) {
      this.rememberLastTab(name, selected.tabId);
    }
    return tabs;
  }

  async focusTab(tabId: string, profileName?: string): Promise<{ ok: true; tabId: string; profile: string }> {
    const { name, profile } = resolveProfile(this.config, profileName);
    const tab = await this.resolveTab(name, profile, tabId);
    await this.chromeMcp.focusTab(name, profile, tab.tabId);
    this.rememberLastTab(name, tab.tabId);
    return { ok: true, tabId: tab.tabId, profile: name };
  }

  async openTab(url: string, profileName?: string): Promise<{ ok: true; tabId: string; profile: string; url: string; title: string }> {
    const { name, profile } = resolveProfile(this.config, profileName);
    const tab = await this.chromeMcp.openTab(name, profile, url);
    this.rememberLastTab(name, tab.tabId);
    return { ok: true, tabId: tab.tabId, profile: name, url: tab.url, title: tab.title };
  }

  async closeTab(tabId: string, profileName?: string): Promise<{ ok: true; tabId: string; profile: string }> {
    const { name, profile } = resolveProfile(this.config, profileName);
    const tab = await this.resolveTab(name, profile, tabId);
    await this.chromeMcp.closeTab(name, profile, tab.tabId);
    if (this.lastTabByProfile.get(name) === tab.tabId) {
      this.lastTabByProfile.delete(name);
    }
    this.snapshotCacheByProfile.get(name)?.delete(tab.tabId);
    return { ok: true, tabId: tab.tabId, profile: name };
  }

  async getSnapshot(params?: { profileName?: string; tabId?: string }): Promise<SnapshotCacheEntry> {
    const { profileName, profile, tab } = await this.resolveSnapshotTarget(params);
    const root = await this.chromeMcp.takeSnapshot(profileName, profile, tab.tabId);
    const rendered = buildAiSnapshotFromChromeMcpSnapshot({ root, maxChars: 12000 });

    const entry: SnapshotCacheEntry = {
      tabId: tab.tabId,
      url: tab.url,
      title: tab.title,
      snapshot: rendered.snapshot,
      refs: rendered.refs,
      timestamp: Date.now(),
      stats: rendered.stats,
      truncated: rendered.truncated,
    };

    this.cacheSnapshot(profileName, entry);
    this.rememberLastTab(profileName, tab.tabId);
    return entry;
  }

  async click(ref: string, params?: { profileName?: string; tabId?: string }): Promise<{ ok: true; tabId: string; profile: string; ref: string }> {
    const { profileName, profile, tab } = await this.resolveSnapshotTarget(params);
    const uid = this.resolveRef(profileName, tab.tabId, ref);
    await this.chromeMcp.click(profileName, profile, tab.tabId, uid);
    return { ok: true, tabId: tab.tabId, profile: profileName, ref };
  }

  async type(ref: string, text: string, params?: { profileName?: string; tabId?: string }): Promise<{ ok: true; tabId: string; profile: string; ref: string; text: string }> {
    const { profileName, profile, tab } = await this.resolveSnapshotTarget(params);
    const uid = this.resolveRef(profileName, tab.tabId, ref);
    await this.chromeMcp.fill(profileName, profile, tab.tabId, uid, text);
    return { ok: true, tabId: tab.tabId, profile: profileName, ref, text };
  }
}
