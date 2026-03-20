export type ChromeMcpSnapshotNode = {
  id?: string;
  role?: string;
  name?: string;
  value?: string | number | boolean;
  description?: string;
  children?: ChromeMcpSnapshotNode[];
};

export type SnapshotRefInfo = {
  uid: string;
  role: string;
  name?: string;
  nth?: number;
};

export type SnapshotRefMap = Record<string, SnapshotRefInfo>;

const INTERACTIVE_ROLES = new Set([
  "button",
  "checkbox",
  "combobox",
  "link",
  "listbox",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "option",
  "radio",
  "searchbox",
  "slider",
  "spinbutton",
  "switch",
  "tab",
  "textbox",
  "treeitem",
]);

const CONTENT_ROLES = new Set([
  "article",
  "cell",
  "columnheader",
  "gridcell",
  "heading",
  "listitem",
  "main",
  "navigation",
  "region",
  "rowheader",
]);

const STRUCTURAL_ROLES = new Set([
  "application",
  "directory",
  "document",
  "generic",
  "grid",
  "group",
  "ignored",
  "list",
  "menu",
  "menubar",
  "none",
  "presentation",
  "row",
  "rowgroup",
  "table",
  "tablist",
  "toolbar",
  "tree",
  "treegrid",
]);

function normalizeRole(node: ChromeMcpSnapshotNode): string {
  const role = typeof node.role === "string" ? node.role.trim().toLowerCase() : "";
  return role || "generic";
}

function normalizeString(value: unknown): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed || undefined;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return undefined;
}

function escapeQuoted(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}

function shouldCreateRef(role: string, name?: string): boolean {
  return INTERACTIVE_ROLES.has(role) || (CONTENT_ROLES.has(role) && Boolean(name));
}

function shouldIncludeNode(role: string, name?: string): boolean {
  return !(STRUCTURAL_ROLES.has(role) && !name);
}

type DuplicateTracker = {
  counts: Map<string, number>;
  keysByRef: Map<string, string>;
  duplicates: Set<string>;
};

function createDuplicateTracker(): DuplicateTracker {
  return {
    counts: new Map(),
    keysByRef: new Map(),
    duplicates: new Set(),
  };
}

function registerRef(
  tracker: DuplicateTracker,
  ref: string,
  role: string,
  name?: string,
): number | undefined {
  const key = `${role}:${name ?? ""}`;
  const count = tracker.counts.get(key) ?? 0;
  tracker.counts.set(key, count + 1);
  tracker.keysByRef.set(ref, key);
  if (count > 0) {
    tracker.duplicates.add(key);
    return count;
  }
  return undefined;
}

export function buildAiSnapshotFromChromeMcpSnapshot(params: {
  root: ChromeMcpSnapshotNode;
  maxChars?: number;
}): {
  snapshot: string;
  refs: SnapshotRefMap;
  truncated?: boolean;
  stats: { lines: number; chars: number; refs: number; interactive: number };
} {
  const refs: SnapshotRefMap = {};
  const tracker = createDuplicateTracker();
  const lines: string[] = [];
  let interactive = 0;

  const visit = (node: ChromeMcpSnapshotNode, depth: number) => {
    const role = normalizeRole(node);
    const name = normalizeString(node.name);
    const value = normalizeString(node.value);
    const description = normalizeString(node.description);

    if (shouldIncludeNode(role, name)) {
      let line = `${"  ".repeat(depth)}- ${role}`;
      if (name) {
        line += ` "${escapeQuoted(name)}"`;
      }
      const uid = normalizeString(node.id);
      if (uid && shouldCreateRef(role, name)) {
        const nth = registerRef(tracker, uid, role, name);
        refs[uid] = nth === undefined ? { uid, role, name } : { uid, role, name, nth };
        line += ` [ref=${uid}]`;
        if (INTERACTIVE_ROLES.has(role)) {
          interactive += 1;
        }
      }
      if (value) {
        line += ` value="${escapeQuoted(value)}"`;
      }
      if (description) {
        line += ` description="${escapeQuoted(description)}"`;
      }
      lines.push(line);
    }

    for (const child of node.children ?? []) {
      visit(child, depth + 1);
    }
  };

  visit(params.root, 0);

  for (const [ref, data] of Object.entries(refs)) {
    const key = tracker.keysByRef.get(ref);
    if (key && !tracker.duplicates.has(key)) {
      delete data.nth;
    }
  }

  let snapshot = lines.join("\n");
  let truncated = false;
  if (typeof params.maxChars === "number" && params.maxChars > 0 && snapshot.length > params.maxChars) {
    snapshot = `${snapshot.slice(0, params.maxChars)}\n\n[...TRUNCATED - page too large]`;
    truncated = true;
  }

  const stats = {
    lines: lines.length,
    chars: snapshot.length,
    refs: Object.keys(refs).length,
    interactive,
  };

  return truncated ? { snapshot, refs, truncated, stats } : { snapshot, refs, stats };
}
