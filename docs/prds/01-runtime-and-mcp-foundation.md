# PRD 01 — Runtime and MCP Foundation

Status: Draft
Owner: hermes-browser-attach-mcp
Priority: P0

## Purpose

Establish the standalone project, runtime, configuration system, and MCP server skeleton needed to support the rest of the browser-attach work.

This PRD exists so later workstreams can assume there is already:
- a runnable adapter server
- config loading
- tool registration
- a project structure suitable for iterative implementation

## Problem

The project currently exists only as a plan. There is no runtime foundation for:
- launching an MCP server
- registering tools
- loading profiles/config
- exposing a stable interface to Hermes

Without this foundation, later browser/session work will be blocked on project scaffolding and environment questions.

## Goal

Create a standalone MCP adapter project that Hermes can load, with stubbed tools and a clean internal structure, without depending on Hermes core modifications.

## Non-goals

This PRD does not implement:
- real browser attach
- Chrome MCP subprocess integration
- tab listing against a live browser
- snapshots or ref translation
- real click/type actions

## Users

Primary users:
- the developer building hermes-browser-attach-mcp
- Hermes, as an MCP client consuming this adapter

Secondary users:
- future subagents implementing later PRDs

## User stories

- As a developer, I want a runnable standalone MCP server so later work can be tested independently of Hermes core.
- As a Hermes user, I want the adapter tools to appear cleanly once the server is registered.
- As a subagent implementer, I want a clear project structure and config model so I can work in isolated phases.

## Scope

### In scope
- choose implementation language/runtime
- create package metadata and dependency management
- create source tree and module boundaries
- create config loader and schema validation
- create MCP server bootstrap
- register stub tools with fixed responses
- document how to run the server locally

### Out of scope
- browser attach logic
- browser status probing
- snapshots and actions
- Hermes runtime configuration changes

## Requirements

### Functional requirements
1. The project must be runnable as a standalone local process.
2. The process must expose an MCP server over stdio.
3. The server must register the v1 tool names, even if stubbed.
4. The server must load a local config file.
5. The server must validate config on startup and fail with useful errors.
6. The project structure must separate transport/bootstrap from business logic.

### Suggested initial tool names
- `browser_attach_status`
- `browser_list_tabs`
- `browser_focus_tab`
- `browser_open_tab`
- `browser_close_tab`
- `browser_snapshot`
- `browser_click`
- `browser_type`

### Non-functional requirements
- startup should be fast
- errors should be human-readable
- project structure should be simple enough for subagents to work on in parallel
- no Hermes source changes required

## Design constraints

- v1 must remain modular
- use MCP, not a custom RPC protocol
- keep runtime state internal to this project
- use explicit config files rather than hidden env-only behavior

## Technical recommendation

Preferred implementation stack:
- TypeScript
- official MCP SDK
- local config file in YAML or JSON
- simple npm/pnpm workspace with a single package

Rationale:
- aligns with OpenClaw reference code
- strong MCP ecosystem support
- straightforward interop with future Chrome MCP subprocess work

## Deliverables

1. Project scaffolding for the standalone repository
2. Runnable MCP server entrypoint
3. Config file and loader
4. Stub tool implementations
5. README run instructions

## Acceptance criteria

- Running the server locally succeeds without browser dependencies present.
- Hermes can register the adapter as an MCP server and see the tool names.
- Each tool returns a predictable stub response.
- Config validation fails cleanly on malformed config.
- The codebase is organized for future PRDs.

## Risks

- overengineering the bootstrap layer before real browser work starts
- picking a runtime that complicates later Chrome MCP integration

## Mitigations

- keep the server thin
- avoid premature abstractions beyond config, session, tools, and transport modules

## Suggested internal modules

- `src/server.ts`
- `src/config.ts`
- `src/tool-registry.ts`
- `src/types.ts`
- `src/tools/*.ts`

## Verification

- start server from terminal
- confirm MCP handshake works in a local harness or Hermes MCP registration
- confirm tool names are visible and callable

## Dependency for later PRDs

This PRD must complete before any later PRD is executed.