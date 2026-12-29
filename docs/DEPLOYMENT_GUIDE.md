# Deployment & Local Integration Guide

`mcp-remnawave` runs locally over `stdio` on Node.js 22+. It is not deployed as a public network daemon.

## Prerequisites

- Node.js `>= 22.0.0` and `npm`
- A dedicated Remnawave Panel API token (Settings → API Tokens) scoped to the required permission level
- Optional: `gitleaks` for local pre-push secret scanning (`make security-scan`)

## Build & Install Locally

```bash
git clone https://github.com/akadorkin/mcp-remnawave.git ~/.local/share/mcp-remnawave
cd ~/.local/share/mcp-remnawave
npm ci
npm run build
npm test
```

## Updating an Existing Local Installation

```bash
cd ~/.local/share/mcp-remnawave
git checkout main
git pull --ff-only origin main
npm ci
npm run build
npm test
```

Restart or reload the MCP client session after rebuilding `dist/index.js` so the stdio subprocess picks up the new bundle.

## Client Configuration

### Antigravity (`~/.gemini/antigravity/mcp_config.json`)

```json
{
  "mcpServers": {
    "remnawave": {
      "command": "node",
      "args": ["/home/<user>/.local/share/mcp-remnawave/dist/index.js"],
      "env": {
        "REMNAWAVE_BASE_URL": "https://panel.example.com",
        "REMNAWAVE_API_TOKEN": "CHANGE_ME",
        "REMNAWAVE_READONLY": "false"
      }
    }
  }
}
```

### Claude Code

```bash
claude mcp add remnawave -s user \
  -e REMNAWAVE_BASE_URL=https://panel.example.com \
  -e REMNAWAVE_API_TOKEN=CHANGE_ME \
  -- node ~/.local/share/mcp-remnawave/dist/index.js
```

## Environment Variables

See [`.env.example`](../.env.example) and the configuration table in [`README.md`](../README.md) for the full list of supported variables. For read-only audit sessions, set `REMNAWAVE_READONLY=true`.

## Post-Install Smoke Test

Verify that the compiled server starts cleanly and responds to an MCP `initialize` JSON-RPC handshake over stdio (without calling any mutating panel endpoint):

```bash
printf '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"smoke","version":"1.0.0"}}}\n' \
  | REMNAWAVE_BASE_URL=https://panel.example.com REMNAWAVE_API_TOKEN=CHANGE_ME REMNAWAVE_READONLY=true \
    node dist/index.js
```
