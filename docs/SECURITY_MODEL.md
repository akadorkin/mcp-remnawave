# Security Model

This document describes the threat model, trust boundaries, and concrete invariants enforced by `mcp-remnawave`.

## Trust Boundaries

1. **Operator Workstation ↔ MCP Server (stdio):** The MCP server executes locally under the operator's OS user with environment credentials (`REMNAWAVE_API_TOKEN`, optional `REMNAWAVE_API_KEY`, optional `CF_ACCESS_CLIENT_*`). It MUST NOT listen on any network socket.
2. **LLM Tool Inputs ↔ Local Filesystem:** LLM-supplied arguments (such as backup filenames or `subscription_fetch` `compareTo` paths) are treated as untrusted paths and strictly confined to `REMNAWAVE_STATE_DIR` subdirectories.
3. **Remnawave Panel Responses ↔ LLM Context:** Raw panel JSON objects contain REALITY private keys, ML-DSA seeds, Shadowsocks passwords, and tokens. Every response MUST pass through secret redaction before reaching the model context or disk spill files.
4. **LLM Patch Proposals ↔ Production Xray Nodes:** Malformed Xray routing configs can crash `remnanode` across an entire fleet. Structural editors run `xraySafetyBlockers()` during planning before any write can be applied.

## Enforced Controls

| Control | Implementation | Covered Threat |
| :--- | :--- | :--- |
| Path confinement | `resolveConfinedPath()` in `src/core/validate.ts`, used in `StateStore.readBackup()` and `subscription-render.ts` | Arbitrary file read via `../` or absolute paths (`CWE-22`) |
| Key redaction | `DEFAULT_REDACT` in `src/config.ts` (`privateKey`, `mldsa65Seed`, `password`, `decryption`, `secretKey`, `preSharedKey`, `apiToken`, `token`, `accessToken`, `refreshToken`, `jwt`, `secret`) | Credential leakage into LLM prompts, transcripts, and `outputs/` |
| Error scrubbing | `Output.error()` in `src/core/output.ts` | Runtime token echo in HTTP/network exception text |
| URL path validation | `assertSafeApiPath()` & `encodePathSegment()` in `src/core/validate.ts` / `src/client/index.ts` | API endpoint traversal and query-string smuggling in `api_request` / user lookups |
| Read-only boundary | `!readonly` guards across `src/tools/index.ts` and `src/tools/keygen.ts` | Accidental mutation or `SECRET_KEY` exposure when `REMNAWAVE_READONLY=true` |
| Xray Core blockers | `xraySafetyBlockers()` in `src/core/validate.ts`, wired into `profileChecks()` and `templateTarget()` | Fleet-wide `remnanode` crash from `::ffff:` IPv4-mapped IPv6 CIDRs or TSPU breakage from `dialerProxy: "tcp-frag"` |

## Operational Recommendations

- Prefer `REMNAWAVE_READONLY=true` for routine monitoring, incident triage, and read-only auditing sessions.
- Treat `vpn-core-panel` GitOps PRs as the canonical path for production config changes; use write-enabled `mcp-remnawave` only with explicit operator authorization and always review the dry-run diff + `planHash` before applying.
- Keep `REMNAWAVE_STATE_DIR` mode `0700` (owner-only) because backups and subscription snapshots may contain infrastructure metadata.
- See [`SECURITY.md`](../SECURITY.md) for current dependency audit notes and credential rotation procedures.
