# Hermes Chrome Control Extension Architecture

> Goal: build OpenClaw-style live local Chrome/Brave attachment for Hermes without modifying the Hermes core codebase.

## Executive summary

The best first implementation is not a Hermes core patch.
It is a standalone MCP server project that Hermes can connect to as an external tool provider.

This project is intended as a standalone repository and MCP adapter.

And will provide:
- live attach to a running local Chrome/Brave session
- tab listing and tab targeting
- snapshot generation with stable refs
- click/type/fill actions against the selected tab
- optional screenshot/focus/close/open helpers

The implementation will use:
- the official Chrome DevTools MCP server (`chrome-devtools-mcp`)
- a thin adapter MCP server that exposes Hermes-friendly tools and state
- Hermes MCP integration to consume those tools without changing Hermes internals

This is a modular/plugin-style architecture.

---

## Why modular is the right v1

Benefits of the MCP-wrapper approach:
- no Hermes fork required
- no direct edits to Hermes browser internals
- fast iteration and testing
- easy to disable/remove
- easy to evolve independently of Hermes releases
- if successful, pieces can later be upstreamed into Hermes core

What we are explicitly avoiding in v1:
- patching Hermes browser tool implementations
- building a browser extension
- adding new transport logic directly into Hermes
- re-implementing browser automation from scratch

---

## What OpenClaw actually does

Important discovery from the OpenClaw codebase:
- OpenClaw’s current live-browser attach path is not powered by a custom in-repo extension
- it uses the official Chrome DevTools MCP server
- it wraps that MCP transport with its own profile/session/tab abstraction

Relevant OpenClaw references:
- `src/browser/chrome-mcp.ts`
- `src/browser/server-context.availability.ts`
- `src/browser/server-context.tab-ops.ts`
- `src/browser/server-context.selection.ts`
- `src/browser/profile-capabilities.ts`
- `docs/tools/browser.md`
- `docs/cli/browser.md`

OpenClaw pattern:
1. Browser runs locally already
2. User enables remote debugging in browser inspect page
3. OpenClaw spawns `chrome-devtools-mcp`
4. OpenClaw talks to it over MCP stdio
5. OpenClaw translates page IDs, snapshots, and actions into its own browser UX

That pattern is exactly what we should reproduce, but in a standalone adapter server for Hermes.

---

## Product target for modular v1

The extension should let Hermes do the following against a running local Chrome/Brave session:

1. Check attach status
2. List open tabs
3. Select/focus a tab
4. Open a new tab
5. Close a tab
6. Snapshot the current tab into a text/ref format usable by an LLM
7. Click an element by ref
8. Type/fill into an element by ref
9. Optionally take a screenshot

Out of scope for modular v1:
- deep network/console instrumentation
- download interception
- PDF export
- automatic browser launch
- remote multi-machine browser routing
- full parity with Hermes built-in browser tool response format
- a browser extension

---

## High-level architecture

```text
Hermes
  -> MCP client
    -> hermes-browser-attach-mcp (our adapter MCP server)
      -> chrome-devtools-mcp (official MCP server)
        -> running local Chrome/Brave session
```

Responsibilities by layer:

### Hermes
- loads MCP server
- calls tools exposed by our adapter
- remains unchanged

### hermes-browser-attach-mcp (our project)
- owns session/profile config
- owns attach logic
- caches MCP sessions
- exposes stable, Hermes-friendly tools
- translates Chrome MCP outputs into usable snapshots/refs

### chrome-devtools-mcp
- handles the actual connection to a running browser
- exposes browser/page/action tools through MCP

### Chrome/Brave
- already running locally
- remote debugging enabled manually
- user approves attach prompt when needed

---

## Core design decision: adapter MCP vs direct use of chrome-devtools-mcp

We will build an adapter MCP server instead of connecting Hermes directly to `chrome-devtools-mcp`.

Why:
- raw Chrome MCP tools are low-level and not optimized for Hermes workflows
- we need stable ref translation and tab-selection behavior
- we want a smaller, clearer tool surface for the agent
- we want project-level control over attach policies and state handling

So the adapter server is the product.
Chrome MCP is just a transport dependency underneath it.

---

## Proposed tool surface

The MCP tools exposed by `hermes-browser-attach-mcp` should be intentionally small.

### Required tools for v1

1. `browser_attach_status`
   - return whether attach is working
   - return browser flavor/profile/userDataDir summary
   - return guidance when attach fails

2. `browser_list_tabs`
   - return open tabs with IDs, URLs, titles, selected flag

3. `browser_focus_tab`
   - input: `tab_id`
   - focus/bring that page to front

4. `browser_open_tab`
   - input: `url`
   - opens a new page/tab and returns its tab ID

5. `browser_close_tab`
   - input: `tab_id`
   - closes the tab

6. `browser_snapshot`
   - input: optional `tab_id`
   - returns a text snapshot and a structured ref map
   - this is the key tool for agent interaction

7. `browser_click`
   - input: `tab_id`, `ref`
   - clicks the referenced element

8. `browser_type`
   - input: `tab_id`, `ref`, `text`
   - fills/types into the referenced element

### Nice-to-have v1.1 tools
- `browser_screenshot`
- `browser_hover`
- `browser_press_key`
- `browser_reload`

### Out-of-scope tools for now
- network request log streaming
- page console streaming
- upload/download workflows
- drag-and-drop unless trivial

---

## Tool semantics

To keep agent behavior simple:

- if `tab_id` is omitted, the server should choose the selected/current tab
- if no selected tab is obvious, it should choose the first real page tab
- snapshots should preserve stable refs derived from Chrome MCP UIDs where possible
- click/type should work against refs returned by the latest snapshot

We should prefer simple deterministic behavior over feature completeness.

---

## State model

The adapter server needs its own lightweight runtime state.

### Global process state
- active profile config
- cached Chrome MCP session per profile
- last selected tab ID per profile
- latest snapshot ref mapping per tab

### Profile state
Each profile should track:
- `name`
- `browser_kind`: `chrome` | `brave` | `edge` | `chromium` | `custom`
- `user_data_dir` optional
- `attach_only` boolean
- `status` cache
- `last_tab_id` optional

### Snapshot state
For each tab snapshot cache entry:
- `tab_id`
- snapshot timestamp
- raw Chrome MCP snapshot
- rendered textual snapshot
- ref-to-uid map
- uid-to-ref map

This lets click/type use the same ref vocabulary the LLM saw.

---

## Config design for the extension project

The extension project should have its own config file instead of relying on Hermes config.

Suggested file:
- `hermes-browser-attach-mcp.config.json` or `hermes-browser-attach-mcp.config.yaml`

Suggested shape:

```yaml
profiles:
  user:
    browser_kind: chrome
    attach_only: true
  brave:
    browser_kind: brave
    attach_only: true
    user_data_dir: ~/.config/BraveSoftware/Brave-Browser

default_profile: user
snapshot:
  format: ai
  max_nodes: 300
  compact: true
logging:
  level: info
```

Optional environment overrides later:
- `HERMES_CHROME_CTRL_PROFILE`
- `HERMES_CHROME_CTRL_CONFIG`

---

## Attach behavior

The server should not launch the browser.
It should attach to an existing session only.

### Browser prerequisites
The user must:
1. open Chrome or Brave
2. open the inspect page:
   - Chrome: `chrome://inspect/#remote-debugging`
   - Brave: `brave://inspect/#remote-debugging`
3. enable remote debugging
4. keep the browser running
5. approve attach prompt if shown

### Attach strategy
For a given profile:
- spawn `chrome-devtools-mcp`
- use `--autoConnect`
- pass `--userDataDir` if configured
- validate tool availability (`list_pages` etc.)
- keep session cached until transport failure

### Failure modes to handle cleanly
- browser not running
- remote debugging disabled
- wrong browser profile directory
- user declined attach consent
- chrome-devtools-mcp not installed/runnable via `npx`

The `browser_attach_status` tool should make these easy to diagnose.

---

## Snapshot design

This is the hardest and most important part.

### Snapshot requirements
The snapshot returned to Hermes should:
- be compact enough for an LLM
- expose interactive elements clearly
- include stable refs
- make click/type follow-up straightforward

### Snapshot output proposal
Return both:
1. human/LLM-facing text snapshot
2. machine-facing structured metadata

Example shape:

```json
{
  "tab_id": "12",
  "url": "https://example.com",
  "title": "Example",
  "snapshot": "- button \"Continue\" [ref=btn-1]\n- textbox \"Email\" [ref=txt-1]",
  "refs": {
    "btn-1": { "uid": "button_42", "role": "button", "name": "Continue" },
    "txt-1": { "uid": "input_9", "role": "textbox", "name": "Email" }
  }
}
```

### Ref strategy
Preferred rule:
- derive stable refs from Chrome MCP UIDs when possible
- if raw UIDs are too ugly, create short refs but keep exact uid mapping in cache

Important:
- refs must remain stable at least within the latest snapshot for a tab
- action tools should resolve `ref -> uid` internally

---

## Action mapping

The adapter should map tools as follows:

- `browser_list_tabs` -> Chrome MCP `list_pages`
- `browser_open_tab` -> Chrome MCP `new_page`
- `browser_focus_tab` -> Chrome MCP `select_page`
- `browser_close_tab` -> Chrome MCP `close_page`
- `browser_snapshot` -> Chrome MCP `take_snapshot`
- `browser_click` -> Chrome MCP `click`
- `browser_type` -> Chrome MCP `fill`
- `browser_screenshot` -> Chrome MCP `take_screenshot`

The adapter should hide raw `pageId` and `uid` details from Hermes whenever possible.

---

## Project layout

Suggested repo structure:

```text
hermes-browser-attach-mcp/
  README.md
  LICENSE
  hermes-browser-attach-mcp.config.example.json
  package.json
  src/
    server.ts
    config.ts
    chrome-mcp-client.ts
    session-manager.ts
    snapshot.ts
    tools/
      attach-status.ts
      list-tabs.ts
      focus-tab.ts
      open-tab.ts
      close-tab.ts
      snapshot.ts
      click.ts
      type.ts
  docs/
    architecture.md
    setup-chrome.md
    setup-brave.md
    hermes-integration.md
    prds/
```

TypeScript is probably the best fit because:
- OpenClaw reference code is TypeScript
- MCP ecosystem tooling is good there
- chrome-devtools-mcp interop feels natural there

But Python is also possible if preferred.

Recommended choice for v1:
- TypeScript

---

## Implementation phases

## Phase 1: skeleton MCP server

Objective: create a standalone MCP server process with stub tools.

Tasks:
1. bootstrap project
2. add MCP server framework
3. add config loading
4. add stub tool registration
5. return mock responses for `browser_attach_status` and `browser_list_tabs`

Success criteria:
- Hermes can load the MCP server
- tools appear in Hermes

---

## Phase 2: Chrome MCP transport integration

Objective: connect our server to `chrome-devtools-mcp`.

Tasks:
1. implement subprocess launch for Chrome MCP
2. implement stdio MCP client connection
3. implement session caching by profile
4. verify expected underlying tools exist
5. add attach-status diagnostics

Success criteria:
- `browser_attach_status` reports a successful attach when browser is ready
- `browser_list_tabs` can enumerate real tabs

---

## Phase 3: tab operations

Objective: basic live tab control.

Tasks:
1. implement tab listing
2. implement focus tab
3. implement open tab
4. implement close tab
5. implement default selected-tab logic

Success criteria:
- tabs can be listed, focused, opened, and closed from the adapter

---

## Phase 4: snapshot and refs

Objective: produce LLM-usable snapshots.

Tasks:
1. parse structured snapshot from Chrome MCP
2. generate readable text snapshot
3. generate ref-to-uid map
4. cache latest refs per tab
5. test ref stability and edge cases

Success criteria:
- `browser_snapshot` returns useful refs
- `browser_click` and `browser_type` can use them

---

## Phase 5: action tools

Objective: click and type against live browser state.

Tasks:
1. implement click by ref
2. implement type/fill by ref
3. add screenshot tool if easy
4. handle stale-ref errors cleanly

Success criteria:
- end-to-end browse/snapshot/click/type flow works in a live browser

---
