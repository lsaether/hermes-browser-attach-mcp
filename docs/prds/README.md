# hermes-browser-attach-mcp PRD Set

These PRDs decompose the project into subagent-sized workstreams.

Recommended execution order:

1. `01-runtime-and-mcp-foundation.md`
2. `02-browser-attach-and-session-management.md`
3. `03-tab-and-snapshot-abstractions.md`
4. `04-agent-facing-tool-surface.md`
5. `05-hermes-integration-and-operator-docs.md`

Execution notes:
- PRD 1 should land first because the rest depend on a working standalone MCP server skeleton.
- PRD 2 can begin after PRD 1 has established process/runtime/config structure.
- PRD 3 depends on PRD 2 because snapshots require a connected live browser session.
- PRD 4 depends on PRD 3 because click/type tools depend on ref mapping and tab selection semantics.
- PRD 5 should follow once the core workflow exists end-to-end.

Shared constraints across all PRDs:
- Do not modify Hermes core for v1.
- Build a standalone MCP adapter project.
- Use Chrome DevTools MCP as the underlying browser transport.
- Support local existing-session attach for Chrome and Brave.
- Prefer deterministic, LLM-friendly semantics over maximal feature coverage.
