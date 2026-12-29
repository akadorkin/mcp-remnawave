# Security Policy

## Scope

`mcp-remnawave` is a local stdio MCP bridge with full or read-only API access to a live Remnawave Panel. A compromise of this server or leakage of its inputs/outputs can expose VPN infrastructure keys, user subscriptions, or administrative panel tokens.

## Security Controls Enforced in Code

1. **Path confinement (`src/core/validate.ts`, `src/core/state.ts`, `src/tools/subscription-render.ts`):**
   - `resolveConfinedPath(baseDir, candidate)` resolves canonical paths and rejects any traversal (`..`, absolute escape, sibling prefix tricks) outside `REMNAWAVE_STATE_DIR/{backups,subs,outputs}`.
2. **Secret redaction & error scrubbing (`src/config.ts`, `src/core/output.ts`):**
   - Tool outputs recursively mask `DEFAULT_REDACT` keys (`privateKey`, `mldsa65Seed`, `password`, `decryption`, `secretKey`, `preSharedKey`, `apiToken`, `token`, `accessToken`, `refreshToken`, `jwt`, `secret`) plus any custom `REMNAWAVE_REDACT_KEYS`.
   - `Output.error()` scrubs active runtime secrets (`REMNAWAVE_API_TOKEN`, `REMNAWAVE_API_KEY`, `CF_ACCESS_CLIENT_SECRET`) from exception messages before returning them to an LLM client.
3. **API path & segment validation (`src/core/validate.ts`, `src/client/index.ts`, `src/tools/maintenance.ts`):**
   - Dynamic path parameters (`username`, `shortUuid`) are encoded via `encodePathSegment()`.
   - Raw passthrough (`api_request`) enforces `assertSafeApiPath()` blocking `..`, `//`, `\`, `?`, `#`, and ASCII control characters.
4. **Read-only privilege boundary (`src/tools/keygen.ts`, `src/tools/index.ts`):**
   - When `REMNAWAVE_READONLY=true`, all mutating tools and `keygen_get` are omitted from registration.
5. **Xray Core safety guards (`src/core/validate.ts`, `src/tools/inbounds.ts`, `src/tools/subscriptions.ts`):**
   - `xraySafetyBlockers()` blocks `::ffff:` IPv4-mapped IPv6 CIDRs and `dialerProxy: "tcp-frag"` during profile/template validation.

## Known Upstream Dependency Advisories

- **`zod <4.6.6` (GHSA-mrhx-c7xc-m3w5, high):** `@modelcontextprotocol/sdk@1.x` and `@remnawave/backend-contract@3.4.x` currently require Zod v3 schemas. Upgrading to `zod@4` is a breaking change tracked for the next major SDK upgrade. Because `mcp-remnawave` runs locally over trusted stdio (not exposed to untrusted public HTTP payloads), the constrained-collection DoS vector is mitigated by local-only execution and bounded tool schemas.
- **`esbuild` (GHSA-g7r4-m6w7-qqqr, low, dev-only):** Dev-server advisory on Windows in a transitive build dependency (`tsup`); `esbuild` is never shipped or run at runtime (`dist/index.js` is pre-bundled) and `mcp-remnawave` does not run the `esbuild` dev server.

## Reporting & Secret Handling

- Never commit credentials, live panel URLs, internal IP addresses, or real user data.
- CI enforces `npm audit --omit=dev --audit-level=critical` and `gitleaks` on every pull request and push to `main`.
- If a credential is ever leaked, rotate `REMNAWAVE_API_TOKEN` immediately in Remnawave Panel, rotate any affected `REMNAWAVE_API_KEY` / Cloudflare Access secret, and purge the secret from git history.
