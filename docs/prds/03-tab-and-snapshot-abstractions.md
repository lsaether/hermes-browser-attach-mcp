# PRD 03 — Tab and Snapshot Abstractions

Status: Draft
Owner: hermes-browser-attach-mcp
Priority: P0
Depends on: PRD 02

## Purpose

Implement the LLM-usable abstraction layer on top of live browser tabs: tab discovery, deterministic tab selection, and snapshot generation with stable refs.

## Problem

Raw browser/page IDs and raw Chrome MCP snapshots are not suitable directly for Hermes workflows. The adapter must provide:
- deterministic tab behavior
- an easy default current tab model
- readable textual snapshots
- stable refs that later tools can act on

## Goal

Create a tab and snapshot abstraction that turns a live browser session into a predictable LLM-facing interaction surface.

## Non-goals

This PRD does not implement final click/type tools themselves, but it must provide the data and ref system those tools depend on.

## Users

- Hermes as the MCP client consuming snapshots
- future action tools that need `ref -> uid` resolution
- developers debugging live browser state

## User stories

- As a user, I want the adapter to choose a sensible current tab if I do not specify one.
- As an LLM, I want a compact text snapshot with clickable refs.
- As a developer, I want the ref mapping to be stable within a snapshot so click/type actions are reliable.

## Scope

### In scope
- tab listing adapter semantics
- selected/default tab resolution
- snapshot fetching from Chrome MCP
- text snapshot rendering
- ref map generation and caching
- stale snapshot/ref handling policy

### Out of scope
- action execution itself
- screenshots unless useful for debugging
- advanced browser telemetry

## Requirements

### Functional requirements
1. The adapter must list open tabs with IDs, titles, URLs, and selection state.
2. If no tab ID is supplied, the adapter must choose a deterministic default tab.
3. The adapter must be able to fetch a structured snapshot of a chosen tab.
4. The adapter must render a readable textual snapshot suitable for LLM use.
5. The adapter must create a stable ref map for interactive elements.
6. The adapter must cache the most recent ref map per tab.
7. The adapter must clearly signal when a ref is stale or missing.

### Tab selection rules
Recommended order:
1. explicitly provided tab ID
2. selected/current tab from Chrome MCP
3. first real page tab
4. error if no page tabs exist

### Snapshot output requirements
The output must include:
- `tab_id`
- `url`
- `title`
- `snapshot` text
- `refs` structure containing at least `ref -> uid`

Example:

```json
{
  "tab_id": "12",
  "url": "https://example.com",
  "title": "Example",
  "snapshot": "- button \"Continue\" [ref=btn-1]\n- textbox \"Email\" [ref=txt-1]",
  "refs": {
    "btn-1": { "uid": "node-42", "role": "button", "name": "Continue" },
    "txt-1": { "uid": "node-17", "role": "textbox", "name": "Email" }
  }
}
```

## Ref strategy

Preferred approach:
- retain Chrome MCP UID as the internal source of truth
- generate short agent-friendly refs for output if needed
- cache both directions:
  - `ref -> uid`
  - `uid -> ref`

The latest snapshot for a tab should remain authoritative until replaced.

## Acceptance criteria

- `browser_list_tabs` returns real tabs from a live browser session.
- `browser_snapshot` returns readable text and stable refs.
- repeated actions against the latest snapshot can resolve refs reliably.
- missing/stale refs produce useful errors.

## Risks

- Chrome MCP snapshot structure may contain edge cases or noisy nodes
- a ref scheme that is too verbose may be bad for LLM usability
- a ref scheme that is too lossy may break action resolution

## Mitigations

- keep textual snapshot compact
- store full raw UID mapping internally
- write snapshot rendering tests with representative fixtures

## Verification

### Manual test
1. attach to live browser
2. list tabs
3. snapshot selected tab
4. confirm output contains readable refs
5. snapshot a form page and verify textbox/button refs are present

### Test fixtures
- simple page with buttons and inputs
- page with nested content
- page with multiple interactive elements
- page with no interactive elements

## Dependency for later PRDs

This PRD must complete before click/type tool execution is implemented.