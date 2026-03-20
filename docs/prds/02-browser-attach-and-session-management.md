# PRD 02 — Browser Attach and Session Management

Status: Draft
Owner: hermes-browser-attach-mcp
Priority: P0
Depends on: PRD 01

## Purpose

Implement reliable attachment to a running local Chrome/Brave session through Chrome DevTools MCP, and manage adapter-side session lifecycle per browser profile.

## Problem

A standalone MCP server without live browser attach is not useful. We need a reliable way to:
- attach to an already-running browser
- support Chrome and Brave
- cache live sessions by profile
- surface actionable attach failures

## Goal

Create a robust attach/session layer that lets the adapter connect to a running local browser through `chrome-devtools-mcp` using named profiles and cached sessions.

## Non-goals

This PRD does not implement:
- tab selection UX beyond minimal attach checks
- snapshot rendering/ref translation
- user-facing click/type action semantics

## Users

- developers testing attach against local Chrome/Brave
- Hermes via the adapter’s `browser_attach_status` and later tab tools

## User stories

- As a developer, I want to point the adapter at Chrome or Brave and know whether attach works.
- As a user, I want Brave-specific profile support via `user_data_dir`.
- As the adapter, I want to reuse active Chrome MCP sessions instead of reconnecting every call.

## Scope

### In scope
- browser profile config model
- attach-only local existing-session semantics
- subprocess launch of `chrome-devtools-mcp`
- MCP stdio client session creation
- one session cache per profile
- attach diagnostics and error messages
- attach status tool backed by real checks

### Out of scope
- snapshots
- refs
- click/type/fill behavior
- full tab management beyond what is needed for attach validation

## Requirements

### Functional requirements
1. The adapter must support named profiles.
2. A profile must be able to target Chrome default behavior or a custom Brave `user_data_dir`.
3. The adapter must spawn `chrome-devtools-mcp` when a profile is used.
4. The adapter must verify that required underlying MCP tools exist.
5. The adapter must cache and reuse the MCP session for a profile.
6. Failed transport sessions must be discarded and recreated on next use.
7. `browser_attach_status` must expose useful status information and diagnostics.

### Browser support requirements
- Chrome default profile
- Brave via explicit `user_data_dir`

### Error requirements
When attach fails, the error should help diagnose:
- browser not running
- remote debugging not enabled
- wrong browser profile directory
- attach prompt not approved
- Chrome MCP unavailable or broken

## Suggested config shape

```yaml
profiles:
  user:
    browser_kind: chrome
    attach_only: true
  brave:
    browser_kind: brave
    attach_only: true
    user_data_dir: ~/.config/BraveSoftware/Brave-Browser
```

## Session model

For each profile, track:
- profile name
- browser kind
- user data dir
- current MCP subprocess transport
- current MCP client handle
- connection status
- last attach error
- last successful attach timestamp

## Acceptance criteria

- The adapter can attach to a running Chrome profile.
- The adapter can attach to a running Brave profile when given a correct `user_data_dir`.
- Repeated calls do not spawn redundant Chrome MCP sessions for the same profile.
- Broken sessions are cleaned up and retried cleanly.
- `browser_attach_status` returns clear status and diagnostics.

## Risks

- browser-side remote debugging setup may vary by version/platform
- attach consent may introduce brittle user interaction
- Chrome MCP upstream behavior may evolve

## Mitigations

- keep attach diagnostics explicit
- avoid relying on undocumented MCP behavior
- keep Chrome MCP integration isolated in one module

## Verification

### Manual test: Chrome
1. start Chrome
2. enable remote debugging
3. run adapter with `user` profile
4. call `browser_attach_status`

Expected:
- status indicates attach success
- no reconnect thrash

### Manual test: Brave
1. start Brave
2. enable remote debugging
3. configure Brave `user_data_dir`
4. call `browser_attach_status`

Expected:
- adapter reports success for Brave profile

## Dependency for later PRDs

This PRD must complete before snapshot, refs, and action tools are implemented.