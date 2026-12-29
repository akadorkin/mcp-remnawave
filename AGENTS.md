# Rules for Coding Agents (and Maintainers)

`mcp-remnawave` is the hardened Model Context Protocol (MCP) server wrapping the **Remnawave Panel 3.4+ REST API** (`https://docs.rw/api/`) with compact views, fleet-wide joins, secret redaction, dry-run `planHash` edits, and automated backups/rollback. Three priorities decide every trade-off, in this order:

1. **Security & least-privilege confinement** — zero secret leakage in tool outputs/errors, strict path confinement inside `REMNAWAVE_STATE_DIR`, URL path validation, and strict `REMNAWAVE_READONLY` enforcement.
2. **Xray Core & production safety** — never allow broken Xray Core routing rules (such as `::ffff:` IPv4-mapped IPv6 CIDRs or `dialerProxy: "tcp-frag"`) to pass `plan` / `apply` guards, and always take backups before mutating panel state.
3. **Deterministic, reviewable changes** — small single-purpose PRs, Red/Green tests, English-only repository prose, and clean `gitleaks` scans.

## Skill

Before changing or reviewing anything here, read [`.agents/skills/mcp-change/SKILL.md`](.agents/skills/mcp-change/SKILL.md) and follow it.

---

## Hard Invariants

### 1. English-Only Repository & Zero Secrets/PII

- **English-only prose:** All new documentation, agent instructions, code comments, commit messages, issues, and PR descriptions MUST be written in English.
- **Zero secrets, PII, or internal topology in git:** Never commit live Remnawave API tokens, Caddy API keys, Cloudflare Access secrets, panel URLs, private IPs, user emails, UUIDs, or subscription tokens. Use `CHANGE_ME` / `panel.example.com` placeholders in `.env.example` and docs.
- **ALWAYS run `make security-scan`** (`gitleaks detect --no-banner --redact --source .`) after committing and before pushing — **0 leaks required**.

### 2. Security Confinement & Secret Redaction Invariants

- **Path traversal confinement (`CWE-22`):** Every file read or write derived from user/tool arguments (including `StateStore.readBackup()`, `subscription_fetch` `compareTo`, and snapshot `file` pointers) MUST pass through `resolveConfinedPath()` against its dedicated subdirectory under `REMNAWAVE_STATE_DIR` (`backups/`, `subs/`, `outputs/`).
- **Secret redaction & error scrubbing:**
  - `DEFAULT_REDACT` MUST mask sensitive keys (`privateKey`, `mldsa65Seed`, `password`, `decryption`, `secretKey`, `preSharedKey`, `apiToken`, `token`, `accessToken`, `refreshToken`, `jwt`, `secret`) across all tool responses.
  - `Output.error()` MUST scrub configured runtime credentials (`apiToken`, `apiKey`, `cfAccessClientSecret`) before returning error strings to MCP clients.
- **URL path validation:**
  - All dynamic path segments (`username`, `shortUuid`, UUIDs) in `RemnawaveClient` MUST be encoded with `encodePathSegment()`.
  - Raw API passthrough (`api_request`) MUST validate paths with `assertSafeApiPath()`, rejecting `..`, `//`, `\`, `?`, `#`, and control characters.
- **Strict read-only mode (`REMNAWAVE_READONLY=true`):**
  - Never register mutating tools or secret-export tools (including `keygen_get`) when `readonly` is enabled.

### 3. Xray Core & Panel Safety Blockers

- **Hard Xray Core safety blockers (`xraySafetyBlockers()`):**
  - **NEVER allow `::ffff:` IPv4-mapped IPv6 CIDRs** in any Xray routing rule (`ip` or `source`) — Xray Core `v26.11.9` rejects them at startup (`CIDR prefix length exceeds max 32`) and crashes nodes.
  - **NEVER allow `sockopt.dialerProxy: "tcp-frag"`** in server profiles or subscription templates — multi-packet fragmented `ClientHello` causes mass mobile carrier timeouts.
- **Dry-run → `planHash` → backup → apply:** Every bulk or structural editor (`config_profile_patch`, `sub_template_patch`, `pools_edit`, `hosts_bulk_edit`, `node_inbounds_edit`, `squad_inbounds_edit`) MUST require an exact `planHash` computed over fresh state, write a timestamped backup before mutation, and log to the write journal.
- **Canary-first live panel changes:** When using this MCP server against production Remnawave, follow the panel GitOps workflow (`vpn-core-panel`) as the source of truth; use `mcp-remnawave` read-only tools freely for diagnostics, and never apply bulk untested profile changes across all nodes at once.

---

## Verification Matrix

| Command / Check | When to run |
| :--- | :--- |
| `make check` | Before every commit — validates required docs, skills, hooks, links, and `.env.example` hygiene. |
| `npm run build` | After any TypeScript edit — runs `tsc --noEmit && tsup`. |
| `npm test` | Before every commit — compiles test targets and runs Node's built-in test runner (`tests/*.test.mjs`). |
| `npm audit --omit=dev --audit-level=critical` | After any dependency change — enforces 0 critical production advisories. |
| `make security-scan` | After committing, before every push — runs `gitleaks` (**0 leaks**). |

---

## Pull Requests

- Install git hooks once per clone (`make hooks`).
- Work on a feature branch (`feat/*`, `fix/*`, `chore/*`, `docs/*`) branched from `main` and open a PR into `main`.
- One pull request holds one behaviour in one module, at most **250 changed production lines** (tests and docs excluded).
- Every behaviour or security change starts with a test that fails without it (Red/Green). Paste the failing output into the PR.
- Never push until `make check`, `npm run build`, `npm test`, and `make security-scan` (`gitleaks` 0 leaks) pass cleanly.
