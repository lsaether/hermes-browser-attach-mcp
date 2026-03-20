# Chrome setup

## Purpose

Use this adapter against a live local Google Chrome session.

## Prerequisites

- Chrome installed locally
- `hermes-browser-attach-mcp` installed
- Node.js and npm/npx available

## Steps

1. Start Chrome normally.
2. Open:
   - `chrome://inspect/#remote-debugging`
3. Enable remote debugging.
4. Keep Chrome running.
5. If Chrome shows an attach consent prompt when the adapter connects, approve it.

## Default profile behavior

The default `user` profile in `hermes-browser-attach-mcp.config.json` targets Chrome's default local profile.

Example config fragment:

```json
{
  "defaultProfile": "user",
  "profiles": {
    "user": {
      "browserKind": "chrome",
      "attachOnly": true
    }
  }
}
```

## Smoke test

Once the server is running and registered in Hermes:

1. Call `browser_attach_status`
2. Call `browser_list_tabs`
3. Call `browser_snapshot`

Expected:
- attach status reports `connected: true`
- list tabs returns your real open Chrome tabs
- snapshot returns readable text with refs

## Troubleshooting

If attach fails:
- make sure Chrome is still running
- make sure remote debugging is enabled
- make sure you approved any attach prompt
- confirm `npx chrome-devtools-mcp@latest --autoConnect` can run locally
