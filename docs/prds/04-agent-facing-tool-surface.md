# PRD 04 — Agent-Facing Tool Surface

Status: Draft
Owner: hermes-browser-attach-mcp
Priority: P0
Depends on: PRD 03

## Purpose

Turn the live browser/session/snapshot primitives into a compact, useful MCP tool surface that Hermes can call naturally.

## Problem

Even with attach, tabs, and snapshots working, the project is not useful until there is a reliable, LLM-friendly action layer for:
- focus/open/close
- click
- type/fill
- optional screenshot

## Goal

Expose a minimal but complete set of Hermes-friendly browser tools backed by live browser state and ref resolution.

## Non-goals

This PRD does not aim for full browser automation parity. It should only implement a small set of high-value tools that make end-to-end usage possible.

## Users

- Hermes agent sessions using the extension tools
- developers smoke-testing end-to-end behavior

## User stories

- As a Hermes user, I want the agent to inspect my live tab and then click/type in it.
- As an LLM, I want tool inputs to be simple and deterministic.
- As a developer, I want action failures to explain whether the issue is a stale ref, bad tab ID, or browser/session problem.

## Scope

### In scope
- attach status tool finalized
- list/focus/open/close tab tools finalized
- snapshot tool finalized
- click by ref
- type/fill by ref
- consistent output schemas
- useful error semantics

### Optional if low effort
- screenshot tool
- reload tool
- hover tool

### Out of scope
- downloads
- PDF generation
- network/console logs
- drag-and-drop unless trivial

## Requirements

### Required v1 tools
1. `browser_attach_status`
2. `browser_list_tabs`
3. `browser_focus_tab`
4. `browser_open_tab`
5. `browser_close_tab`
6. `browser_snapshot`
7. `browser_click`
8. `browser_type`

### Action semantics
- if `tab_id` omitted, use default selected/current tab
- `browser_click` resolves `ref -> uid` against latest cached snapshot for that tab
- `browser_type` resolves `ref -> uid` and fills text
- action failures should identify likely cause

### Error model
Errors should distinguish:
- attach unavailable
- tab not found
- no current tab
- snapshot missing for tab
- ref missing from latest snapshot
- underlying browser action failure

## Tool schema guidelines

### browser_click
Input:
- `ref`
- optional `tab_id`

Output:
- success boolean
- resolved tab ID
- maybe updated URL if navigation occurred

### browser_type
Input:
- `ref`
- `text`
- optional `tab_id`

Output:
- success boolean
- resolved tab ID

### browser_snapshot
Input:
- optional `tab_id`

Output:
- `tab_id`
- `url`
- `title`
- `snapshot`
- `refs`

## Acceptance criteria

- The tool set is visible to Hermes as an MCP server.
- Hermes can perform a full flow:
  1. list tabs
  2. snapshot selected tab
  3. click by ref
  4. type by ref
- tool outputs are concise and easy for an LLM to chain together.
- failures are intelligible.

## Risks

- too much output verbosity could hurt LLM usability
- hidden state between snapshot and action could confuse the agent
- action/navigation side effects may stale the cached snapshot immediately

## Mitigations

- keep outputs compact
- document that refs are tied to the latest snapshot
- on obvious staleness, instruct caller to snapshot again

## Verification

### Manual end-to-end test
1. attach to live browser
2. open login/form/test page
3. call snapshot
4. click button by ref
5. type into textbox by ref
6. re-snapshot and verify state changed

### Good UX result
A Hermes prompt like this should work:
- “Use the live browser tools to inspect the current tab, then click the login button and type my email into the email field.”

## Dependency for later PRDs

This PRD should complete before formal Hermes integration docs and operator guidance are finalized.