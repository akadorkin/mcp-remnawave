# Architecture

`mcp-remnawave` is a local stdio [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server written in TypeScript (Node.js 22+, ESM) that bridges LLM coding agents to the **Remnawave Panel 3.4+ REST API** (`https://docs.rw/api/`).

## High-Level Data Flow

```text
LLM Client (Antigravity / Claude Code / Cursor)
  │  stdio JSON-RPC 2.0
  ▼
src/index.ts (McpServer)
  ├── src/config.ts            # Env parsing, DEFAULT_REDACT, stateDir, readonly flag
  ├── src/client/index.ts      # RemnawaveClient: retries, throttle, path encoding, field errors
  ├── src/core/
  │   ├── validate.ts          # resolveConfinedPath, assertSafeApiPath, xraySafetyBlockers
  │   ├── output.ts            # Secret masking, error scrubbing, size truncation -> outputs/
  │   ├── state.ts             # Backups, write journal, scratch pruning (REMNAWAVE_STATE_DIR)
  │   ├── fleet.ts             # Cross-object joins (nodes ↔ profiles ↔ squads ↔ hosts ↔ templates)
  │   ├── edit.ts / plan.ts    # JSON pointer+selector patch engine, diffing, planHash gating
  │   └── views.ts             # Compact projections preventing multi-MB raw API dumps
  ├── src/tools/               # 203 tools (94 read-only when REMNAWAVE_READONLY=true)
  ├── src/resources/           # remnawave://stats, nodes, health, users/{id}
  └── src/prompts/             # Guided diagnostic workflows
  │  HTTPS (Bearer token + optional X-Api-Key / CF Access)
  ▼
Remnawave Panel REST API (3.4.x)
```

## Module Responsibilities

- **`src/client/`**: Typed HTTP client built against `@remnawave/backend-contract` 3.4.x. Handles bearer auth, optional Caddy `X-Api-Key` and Cloudflare Access headers, request timeouts, bounded retries, rate throttling, and structured field-level error formatting.
- **`src/core/`**:
  - **Compact views & output policy (`output.ts`, `views.ts`)**: Masks secret fields before serialization and spills payloads larger than `REMNAWAVE_MAX_OUTPUT_CHARS` (default `40000`) into `REMNAWAVE_STATE_DIR/outputs/`.
  - **Plan/apply safety (`edit.ts`, `plan.ts`, `state.ts`)**: Structural editors (`config_profile_patch`, `sub_template_patch`, `pools_edit`, `hosts_bulk_edit`, `node_inbounds_edit`, `squad_inbounds_edit`) compute a deterministic `planHash` over the live object, require `apply: true` with a matching `planHash` rebuilt from fresh panel state, persist a pre-change backup in `REMNAWAVE_STATE_DIR/backups/`, append an entry to `journal.jsonl`, and verify the post-write read-back.
  - **Fleet graph (`fleet.ts`)**: Joins nodes, config profiles, internal/external squads, hosts, and subscription template `injectHosts` pools in memory so operators can run `fleet_overview`, `inbound_trace`, `host_usage`, `pools_audit`, and `config_search` without direct PostgreSQL access.
- **`src/tools/`**: Modular tool groups documented in [`docs/TOOLS.md`](TOOLS.md). Every mutating tool is skipped when `REMNAWAVE_READONLY=true`.

## Local State Directory Layout

`REMNAWAVE_STATE_DIR` (default `~/.local/state/remnawave-mcp`) contains:

| Subdirectory / File | Purpose | Retention |
| :--- | :--- | :--- |
| `backups/` | Pre-mutation JSON snapshots used by `backups_list` / `backup_restore` | Never auto-pruned |
| `journal.jsonl` | Append-only audit log of every write performed by the MCP server | Never auto-pruned |
| `outputs/` | Oversized compact outputs spilled to disk | Pruned after `REMNAWAVE_SCRATCH_KEEP_DAYS` (default 14) |
| `subs/` | Cached subscription snapshots saved by `subscription_fetch` | Pruned after `REMNAWAVE_SCRATCH_KEEP_DAYS` (default 14) |
