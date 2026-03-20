# Brave setup

## Purpose

Use this adapter against a live local Brave session while preserving your signed-in tabs and profile state.

## Prerequisites

- Brave installed locally
- `hermes-browser-attach-mcp` installed
- Node.js and npm/npx available

## Steps

1. Start Brave normally.
2. Open:
   - `brave://inspect/#remote-debugging`
3. Enable remote debugging.
4. Keep Brave running.
5. If Brave shows an attach consent prompt when the adapter connects, approve it.

## Config

The example config includes a Brave profile:

```json
{
  "profiles": {
    "brave": {
      "browserKind": "brave",
      "attachOnly": true,
      "userDataDir": "~/.config/BraveSoftware/Brave-Browser"
    }
  }
}
```

Notes:
- the committed publish-safe config assumes the stable Brave profile on Linux
- if you use Brave Beta or another channel, update `userDataDir` accordingly
- a convenient pattern is to keep a local override file such as `hermes-browser-attach-mcp.config.local.json`

## Smoke test

Once the server is running and registered in Hermes:

1. Call `browser_attach_status` with profile `brave`
2. Call `browser_list_tabs` with profile `brave`
3. Call `browser_snapshot` with profile `brave`

Expected:
- attach status reports `connected: true`
- list tabs returns your real Brave tabs
- snapshot returns refs for interactive elements

## Troubleshooting

If attach fails:
- verify Brave is still running
- verify remote debugging is enabled
- verify the configured `userDataDir` is correct
- approve the attach prompt if Brave shows one
- re-run `browser_attach_status` after making changes
