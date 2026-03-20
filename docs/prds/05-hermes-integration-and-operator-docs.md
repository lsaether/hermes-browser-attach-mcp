# PRD 05 — Hermes Integration and Operator Documentation

Status: Draft
Owner: hermes-browser-attach-mcp
Priority: P1
Depends on: PRD 04

## Purpose

Make the extension usable in practice by documenting installation, browser setup, Hermes MCP registration, and safe operator workflows.

## Problem

A technically working MCP adapter is not enough. Users need to know:
- how to install and run it
- how to register it with Hermes
- how to enable remote debugging in Chrome/Brave
- what the safety and privacy implications are
- what limitations still exist

## Goal

Produce the integration and operator docs needed to use hermes-browser-attach-mcp successfully without modifying Hermes core.

## Non-goals

This PRD does not implement new runtime features. It documents and operationalizes what exists.

## Users

- the local developer/user running Hermes
- future users of the extension
- future maintainers and contributors

## User stories

- As a user, I want a clear install path for the adapter.
- As a user, I want exact Brave/Chrome setup steps.
- As a Hermes user, I want clear MCP registration instructions.
- As an operator, I want to understand the risk of acting inside my real signed-in browser session.

## Scope

### In scope
- project README
- install instructions
- run instructions
- Hermes MCP registration instructions
- Chrome setup instructions
- Brave setup instructions
- smoke-test instructions
- limitations and safety notes
- optional Hermes skill for using the extension effectively

### Out of scope
- browser core logic changes
- extension packaging beyond the current local-dev path

## Requirements

### Documentation requirements
The docs must cover:
1. prerequisites
2. how to start the adapter
3. how to register it with Hermes as an MCP server
4. how to enable remote debugging in Chrome
5. how to enable remote debugging in Brave
6. how to verify attach works
7. known limitations
8. safety/privacy warning for signed-in sessions

### Safety requirements
The docs must clearly state:
- this operates inside the user’s real browser session
- it can act on signed-in tabs
- users should only enable it when intentional
- attach may require browser-side consent

### Optional but recommended
- add a Hermes skill that tells the agent how to use the live-browser MCP tools sanely
- document best practices like “snapshot before acting” and “re-snapshot after navigation”

## Acceptance criteria

- a developer can install and run the adapter from docs alone
- a developer can register it with Hermes from docs alone
- a developer can attach to Brave/Chrome and run the smoke test from docs alone
- docs explain risks and limitations clearly

## Suggested docs/files
- `README.md`
- `docs/setup-chrome.md`
- `docs/setup-brave.md`
- `docs/hermes-integration.md`
- optional Hermes skill doc or usage note

## Verification

### Doc test
A fresh reader should be able to:
1. install the adapter
2. start the MCP server
3. enable remote debugging in Brave
4. register the MCP server in Hermes
5. call `browser_attach_status`
6. call `browser_snapshot`

If they cannot do this from docs alone, this PRD is incomplete.

## Risks

- docs drift from runtime behavior
- unclear Hermes registration steps block adoption
- users may not understand the risk of controlling signed-in tabs

## Mitigations

- keep docs close to the code
- use concrete smoke tests
- keep setup instructions explicit and platform-aware

## Success metric

A user can set up and use hermes-browser-attach-mcp in under 30 minutes without modifying Hermes core.