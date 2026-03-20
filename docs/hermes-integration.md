# Hermes integration

## Purpose

Register `hermes-browser-attach-mcp` as a standalone MCP server in Hermes without modifying Hermes core.

## Hermes MCP config

Add a stdio MCP server entry to `~/.hermes/config.yaml`:

```yaml
mcp_servers:
  hermes_browser_attach_mcp:
    command: "node"
    args: ["/absolute/path/to/hermes-browser-attach-mcp/dist/server.js"]
    enabled: true
    timeout: 120
    connect_timeout: 60
```

Alternative dev-mode registration:

```yaml
mcp_servers:
  hermes_browser_attach_mcp:
    command: "npx"
    args: ["tsx", "/absolute/path/to/hermes-browser-attach-mcp/src/server.ts"]
    enabled: true
    timeout: 120
    connect_timeout: 60
```

If you want a specific config file for the adapter, pass it as the first argument:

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

## Recommended operator workflow

1. Build the adapter:
   - `cd /path/to/hermes-browser-attach-mcp && npm run build`
2. Configure the MCP server in Hermes.
3. Start Chrome or Brave and enable remote debugging.
4. Start or restart Hermes.
5. Test with:
   - `browser_attach_status`
   - `browser_list_tabs`
   - `browser_snapshot`

## Practical usage pattern inside Hermes

Best practice for the agent:
1. call `browser_attach_status`
2. call `browser_list_tabs`
3. call `browser_snapshot`
4. act using returned refs
5. re-snapshot after major navigation or DOM changes

## Current limitations

- no screenshots yet
- no hover/key press helpers yet
- refs are tied to the latest snapshot for a tab
- if refs go stale, the correct recovery is to call `browser_snapshot` again
- this is higher-risk than an isolated browser because it acts on your real signed-in session

## Safety note

Only use this against a live signed-in browser session when you intend to let the agent act there.
This adapter can inspect and interact with your real tabs.
