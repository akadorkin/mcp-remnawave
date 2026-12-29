# Security Policy

## Reporting a Vulnerability

Please **do not** open public GitHub issues for security vulnerabilities (secret redaction leaks, path traversal, read-only boundary bypasses, SSRF/API path smuggling, or Xray Core safety bypasses).

Instead, report vulnerabilities privately through [GitHub Security Advisories](https://github.com/akadorkin/mcp-remnawave/security/advisories/new).

- Only the latest commit on `main` receives security fixes. Please verify the issue still reproduces on the latest version.
- We aim to acknowledge private reports within 48 hours and coordinate a fix before public disclosure.

## Scope

`mcp-remnawave` is a local `stdio` MCP bridge with read-only or write-enabled API access to a live Remnawave Panel. A compromise of this server or leakage of its inputs/outputs can expose VPN infrastructure keys, user subscriptions, or administrative panel tokens. See [`docs/SECURITY_MODEL.md`](docs/SECURITY_MODEL.md) for the full threat model.

## Security Architecture Summary

| Surface | Controls |
| :--- | :--- |
| **Transport & Privilege** | Local `stdio` transport only (never binds a network listening port). When `REMNAWAVE_READONLY=true`, all mutating tools and `keygen_get` are omitted from registration (`src/tools/index.ts`, `src/tools/keygen.ts`). |
| **Filesystem Confinement** | `resolveConfinedPath(baseDir, candidate)` (`src/core/state.ts`, `src/tools/subscription-render.ts`) resolves canonical paths and rejects traversal (`..`, absolute escapes, sibling-prefix tricks) outside `REMNAWAVE_STATE_DIR/{backups,subs,out}`. |
| **Secret Redaction & Error Scrubbing** | `Output.redact()` masks `DEFAULT_REDACT` keys (`privateKey`, `mldsa65Seed`, `secretKey`, `preSharedKey`, `decryption`, `password`, `token`, `apiToken`, `apiKey`, `secret`, `clientSecret`, `jwtSecret`, etc.) plus custom `REMNAWAVE_REDACT_KEYS`. `Output.error()` scrubs active runtime secrets (`REMNAWAVE_API_TOKEN`, `REMNAWAVE_API_KEY`, `CF_ACCESS_CLIENT_SECRET`) from error messages. |
| **API Path & Timeout Safety** | Dynamic URL segments (`username`, `shortUuid`) are encoded via `encodePathSegment()`. Raw passthrough (`api_request`) enforces `assertSafeApiPath()` blocking `..`, `//`, `\`, `?`, `#`, and ASCII control characters. Every outgoing HTTP call enforces `AbortSignal.timeout()` (`REMNAWAVE_TIMEOUT_MS`). |
| **Xray Core & Mutation Safety** | `xraySafetyBlockers()` (`src/core/validate.ts`) blocks `::ffff:` IPv4-mapped IPv6 CIDRs and `dialerProxy: "tcp-frag"`. Structural editors enforce dry-run → `planHash` → timestamped backup → apply. |
| **Secrets Hygiene & CI Gates** | Automated `gitleaks` scanning (`secret-scan`), `npm audit --omit=dev --audit-level=critical`, and `PR gate` run on every PR; `.env.example` and docs use `panel.example.com` and `CHANGE_ME` placeholders only. |

## Known Upstream Dependency Advisories

- **`zod <4.6.6` (GHSA-mrhx-c7xc-m3w5, high):** `@modelcontextprotocol/sdk@1.x` and `@remnawave/backend-contract@3.4.x` currently require Zod v3 schemas. Upgrading to `zod@4` is a breaking change tracked for the next major SDK upgrade. Because `mcp-remnawave` runs locally over trusted `stdio` (not exposed to untrusted public HTTP payloads), the constrained-collection DoS vector is mitigated by local-only execution and bounded tool schemas.
- **`esbuild` (GHSA-g7r4-m6w7-qqqr, low, dev-only):** Dev-server advisory on Windows in a transitive build dependency (`tsup`); `esbuild` is never shipped or run at runtime (`dist/index.js` is pre-bundled) and `mcp-remnawave` does not run the `esbuild` dev server.

## Credential Rotation

- Never commit credentials, live panel URLs, internal IP addresses, or real user data.
- If a credential is ever leaked, rotate `REMNAWAVE_API_TOKEN` immediately in Remnawave Panel, rotate any affected `REMNAWAVE_API_KEY` or Cloudflare Access service token, and purge the secret from git history.
