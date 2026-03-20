import { describe, expect, it } from "vitest";
import { buildAiSnapshotFromChromeMcpSnapshot } from "./snapshot.js";

describe("buildAiSnapshotFromChromeMcpSnapshot", () => {
  it("preserves Chrome MCP ids as refs", () => {
    const root = {
      id: "root",
      role: "document",
      name: "Example",
      children: [
        { id: "btn-1", role: "button", name: "Continue" },
        { id: "txt-1", role: "textbox", name: "Email", value: "logan@example.com" },
      ],
    };

    const result = buildAiSnapshotFromChromeMcpSnapshot({ root });

    expect(result.snapshot).toContain('- button "Continue" [ref=btn-1]');
    expect(result.snapshot).toContain('- textbox "Email" [ref=txt-1] value="logan@example.com"');
    expect(result.refs["btn-1"]).toEqual({ uid: "btn-1", role: "button", name: "Continue" });
    expect(result.refs["txt-1"]).toEqual({ uid: "txt-1", role: "textbox", name: "Email" });
    expect(result.stats.refs).toBe(2);
  });

  it("marks duplicate role/name combinations with nth", () => {
    const root = {
      id: "root",
      role: "document",
      children: [
        { id: "btn-a", role: "button", name: "Save" },
        { id: "btn-b", role: "button", name: "Save" },
      ],
    };

    const result = buildAiSnapshotFromChromeMcpSnapshot({ root });

    expect(result.refs["btn-a"]).toEqual({ uid: "btn-a", role: "button", name: "Save" });
    expect(result.refs["btn-b"]).toEqual({ uid: "btn-b", role: "button", name: "Save", nth: 1 });
  });
});
