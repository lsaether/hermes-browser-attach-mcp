# hermes-browser-attach-mcp

hermes-browser-attach-mcp is a standalone MCP adapter that gives Hermes live access to a real local Chrome or Brave session via `chrome-devtools-mcp`.

Instead of patching Hermes core, this project runs as an external MCP server. Hermes can load it like any other MCP integration and then inspect, focus, open, close, snapshot, click, and type inside your already-running browser.

This is especially useful when you want Hermes to work with:
- your real signed-in browser session
- your actual open tabs
- sites that are painful to re-authenticate in a sandboxed browser

## What it does

Current implemented capabilities:
- attach to a running local Chrome or Brave session
- report attach status and diagnostics
- list open tabs
- focus a tab
- open a new tab
- close a tab
- capture an LLM-friendly accessibility snapshot with stable refs
- click by ref
- type/fill by ref

Not implemented yet:
- screenshots
- hover / keypress helpers
- network and console telemetry
- file upload and download helpers

## How it works

Architecture:

```text
Hermes
  -> MCP client
    -> hermes-browser-attach-mcp
      -> chrome-devtools-mcp
        -> your running Chrome/Brave session
```

The adapter does not launch a separate browser for you.
It attaches to an existing local browser session and translates Chrome MCP browser actions into a smaller, Hermes-friendly tool surface.

## Why this exists

Hermes has strong browser automation, but many workflows need something more personal:
- reuse the browser session you are already logged into
- interact with tabs you already have open
- avoid redoing login and setup steps in an isolated browser

This project is the modular path to that behavior without modifying Hermes itself.

## Requirements

- Node.js 20+
- npm / npx
- a local Chrome or Brave installation
- remote debugging enabled in the target browser
- Hermes with MCP support enabled

## Safety note

This project can act inside your real signed-in browser session.

That means it may be able to:
- read page content from tabs you have open
- click buttons in your real accounts
- type into real forms
- operate on authenticated web apps

Use it intentionally.
If you want stronger isolation, use a dedicated browser profile instead of your daily browser profile.

## Installation

```bash
git clone <your-repo-url>
cd hermes-browser-attach-mcp
npm install
```

## Build

```bash
npm run build
npm run typecheck
npm test
```

## Run

Development mode:

```bash
npm run dev
```

Production-ish local mode:

```bash
npm run build
npm start
```

## Configuration

Default config file names searched in the project root:
- `hermes-browser-attach-mcp.config.json`
- `hermes-browser-attach-mcp.config.yaml`
- `hermes-browser-attach-mcp.config.yml`

For a fresh install, start from:
- `hermes-browser-attach-mcp.config.example.json`

Suggested workflow:
1. copy the example config
2. save it as `hermes-browser-attach-mcp.config.json`
3. adjust browser profile paths if needed

You can also point the server at a custom config file by:
- passing the config path as the first CLI argument, or
- setting `HERMES_CHROME_CTRL_CONFIG=/path/to/config.json`

The committed default config is publish-safe and assumes stable Chrome/Brave profile locations.
If your machine uses a different browser channel or profile path, create your own local config and point the adapter at it.

### Config supports
- MCP server metadata
- `chrome-devtools-mcp` command and args
- default browser profile
- named browser profiles
- optional `userDataDir` for non-default browser channels/profiles

### Brave note
The example Brave path assumes the stable Brave profile on Linux:
- `~/.config/BraveSoftware/Brave-Browser`

If you use Brave Beta, Dev, macOS, or Windows, you will likely need to change `userDataDir`.

## Browser setup

The adapter attaches to an already-running browser session.

### Chrome
1. Start Chrome
2. Open `chrome://inspect/#remote-debugging`
3. Enable remote debugging
4. Approve any attach prompt if shown

### Brave
1. Start Brave
2. Open `brave://inspect/#remote-debugging`
3. Enable remote debugging
4. Approve any attach prompt if shown

## Hermes integration

Add the adapter as an MCP server in your Hermes config.

Example:

```yaml
mcp_servers:
  hermes_browser_attach_mcp:
    command: "node"
    args: ["/absolute/path/to/hermes-browser-attach-mcp/dist/server.js"]
    enabled: true
    timeout: 120
    connect_timeout: 60
```

You can also pass an explicit config file path:

```yaml
mcp_servers:
  hermes_browser_attach_mcp:
    command: "node"
    args:
      - "/absolute/path/to/hermes-browser-attach-mcp/dist/server.js"
      - "/absolute/path/to/hermes-browser-attach-mcp/hermes-browser-attach-mcp.config.json"
    enabled: true
    timeout: 120
    connect_timeout: 60
```

See also:
- `docs/hermes-integration.md`

## Exposed tools

The adapter currently exposes these MCP tools:
- `browser_attach_status`
- `browser_list_tabs`
- `browser_focus_tab`
- `browser_open_tab`
- `browser_close_tab`
- `browser_snapshot`
- `browser_click`
- `browser_type`

## Recommended usage pattern in Hermes

For best results, the agent should usually:
1. call `browser_attach_status`
2. call `browser_list_tabs`
3. call `browser_snapshot`
4. act using returned refs
5. re-snapshot after major navigation or DOM changes

Refs are tied to the latest snapshot for a tab. If a page changes significantly, the correct recovery is to take a fresh snapshot.

## Quick smoke test

Once the MCP server is registered in Hermes:
- call `browser_attach_status`
- call `browser_list_tabs`
- call `browser_snapshot`
- call `browser_click` or `browser_type` using a returned ref

If attach is working, you should see:
- connected status
- validated underlying Chrome MCP tools
- real live tabs from your browser
- readable snapshots with stable refs

## Project docs

- `docs/architecture.md`
- `docs/setup-chrome.md`
- `docs/setup-brave.md`
- `docs/hermes-integration.md`
- `docs/prds/`

## Limitations

Current limitations include:
- no screenshot tool yet
- no hover / press-key helpers yet
- no browser console or network tooling yet
- no file upload/download helper yet
- behavior depends on the capabilities and stability of `chrome-devtools-mcp`

## License

MIT
