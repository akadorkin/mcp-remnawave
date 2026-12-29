# Rules for Coding Agents (and Maintainers)

`mcp-remnawave` is the hardened Model Context Protocol (MCP) server wrapping the **Remnawave Panel 3.4+ REST API** (`https://docs.rw/api/`) with compact views, fleet-wide joins, secret redaction, dry-run `planHash` edits, and automated backups/rollback. Three priorities decide every trade-off, in this order:

1. **Security & least-privilege confinement** — zero secret leakage in tool outputs/errors, strict path confinement inside `REMNAWAVE_STATE_DIR`, URL path validation, and strict `REMNAWAVE_READONLY` enforcement.
2. **Xray Core & production safety** — never allow broken Xray Core routing rules (such as `::ffff:` IPv4-mapped IPv6 CIDRs or `dialerProxy: "tcp-frag"`) to pass `plan` / `apply` guards, and always take backups before mutating panel state.
3. **Deterministic, reviewable changes** — small single-purpose PRs, Red/Green tests, English-only repository prose, and clean `gitleaks` scans.

## Skill

Before you change or review anything here, read [`.agents/skills/mcp-change/SKILL.md`](.agents/skills/mcp-change/SKILL.md) and follow it. Agents with skill support load it on their own; every other agent and every person reads the file. Edit it only there: `.claude/skills/` holds links.

---

## Hard Invariants

### 1. English-Only Repository & Zero Secrets/PII

- **English-only prose:** All new documentation, agent instructions, code comments, commit messages, issues, and PR descriptions MUST be written in English.
- **Zero secrets, PII, or internal topology in git:** Never commit live Remnawave API tokens, Caddy API keys, Cloudflare Access secrets, panel URLs, private IPs, user emails, UUIDs, or subscription tokens. Use `CHANGE_ME` / `panel.example.com` placeholders in `.env.example` and docs.
- **ALWAYS run `make security-scan`** (`gitleaks detect --no-banner --redact --source .`) after committing and before pushing — **0 leaks required**.

### 2. Security Confinement & Secret Redaction Invariants

- **Path traversal confinement (`CWE-22`):** Every file read or write derived from user/tool arguments (including `StateStore.readBackup()`, `subscription_fetch` `compareTo`, and snapshot `file` pointers) MUST pass through `resolveConfinedPath()` against its dedicated subdirectory under `REMNAWAVE_STATE_DIR` (`backups/`, `subs/`, `out/`).
- **Secret redaction & error scrubbing:**
  - `DEFAULT_REDACT` MUST mask sensitive keys (`privateKey`, `mldsa65Seed`, `password`, `decryption`, `secretKey`, `preSharedKey`, `apiToken`, `token`, `apiKey`, `secret`, `clientSecret`, `webhookSecret`, `jwtSecret`, `encryptionKey`, `authSecret`, `trojanPassword`, `ssPassword`, `cookieSecret`) across all tool responses.
  - `Output.error()` MUST scrub configured runtime credentials (`apiToken`, `apiKey`, `cfAccessClientSecret`) before returning error strings to MCP clients.
- **URL path validation & bounded timeouts:**
  - All dynamic path segments (`username`, `shortUuid`, UUIDs) in `RemnawaveClient` MUST be encoded with `encodePathSegment()`.
  - Raw API passthrough (`api_request`) MUST validate paths with `assertSafeApiPath()`, rejecting `..`, `//`, `\`, `?`, `#`, and control characters.
  - Every outgoing HTTP request MUST enforce a bounded `AbortSignal.timeout()` (`REMNAWAVE_TIMEOUT_MS`).
- **Strict read-only mode (`REMNAWAVE_READONLY=true`):**
  - Never register mutating tools or secret-export tools (including `keygen_get`) when `readonly` is enabled.

### 3. Xray Core & Panel Safety Blockers

- **Hard Xray Core safety blockers (`xraySafetyBlockers()`):**
  - **NEVER allow `::ffff:` IPv4-mapped IPv6 CIDRs** in any Xray routing rule (`ip` or `source`) — Xray Core rejects them at startup (`CIDR prefix length exceeds max 32`) and crashes nodes.
  - **NEVER allow `sockopt.dialerProxy: "tcp-frag"`** in server profiles or subscription templates — multi-packet fragmented `ClientHello` causes mass mobile carrier timeouts.
- **Dry-run → `planHash` → backup → apply:** Every bulk or structural editor (`config_profile_patch`, `sub_template_patch`, `pools_edit`, `hosts_bulk_edit`, `node_inbounds_edit`, `squad_inbounds_edit`) MUST require an exact `planHash` computed over fresh state, write a timestamped backup before mutation, and log to the write journal.
- **Canary-first live panel changes:** Prefer read-only mode (`REMNAWAVE_READONLY=true`) for diagnostics and auditing; when using write tools against a production Remnawave Panel, review the dry-run diff + `planHash` and validate on a canary node/profile before rolling out across an entire fleet.

---

## Verification Matrix

Run the checks matching your changes before committing:

| Command / Check | When to run |
| :--- | :--- |
| `make check` | Before every commit — validates required docs, skill pages, hooks, links, and `.env.example` hygiene. |
| `npm run build` | After any TypeScript edit — runs `tsc --noEmit && tsup`. |
| `make test` | Before every commit — runs `npm test` (Node security/unit tests) and `python3 -m unittest discover -s tests -v` (PR gate unit tests). |
| `npm run docs:tools` | Whenever MCP tool registrations or read-only visibility change — keeps `docs/TOOLS.md` in sync. |
| `npm audit --omit=dev --audit-level=critical` | After any dependency change — enforces 0 critical production advisories. |
| `make pr-check PR_TITLE='fix(tools): ...'` | Before opening or updating a PR — enforces size (`<= 250` changed production lines), `<= 60`-line Python function growth, and Red->Green failing tests for `fix:`/`feat:`. |
| `make security-scan` | After committing, before every push — runs `gitleaks` (**0 leaks**). |

---

## Pull Requests

- Install git hooks once per clone (`make hooks`) to block accidental direct pushes to `main` and `staging`.
- Work on a feature branch (`feat/*`, `fix/*`, `chore/*`, `docs/*`) branched from `staging` and open a pull request into `staging`. `main` and `staging` change only through pull requests.
- One pull request holds one behaviour in one module, with at most **250 changed production lines**. Tests, docs, and generated files do not count. Split larger work into ordered pull requests, refactoring before behaviour.
- Every behaviour or security change starts with a test that fails without it (Red/Green). Paste the failing output into the pull request.
- A red check means the code is wrong until you have proved a fault in the check. Fix the cause; keep the check, the test, and the limit as they are.
- The `PR gate` check enforces these rules: size (`<= 250` changed production lines), a test that fails on the old code for every `fix` and `feat`, and no growth of Python functions over 60 lines. Run it locally with `make pr-check PR_TITLE='fix(tools): ...'`. With a good reason, add one of these lines to the description: `Large pull request: <reason>`, `Large function: <reason>`, or `No failing test: <reason>`.
- Say what you did not test.
- Merge only when CI (`Build, Test & Audit`, `Secret Scan (gitleaks)`, and `PR gate`) is green.

## Release Discipline

All regular changes land via `staging` → `release/<date>` → verification → `main` → automated GitHub Release (`v<version>`). Urgent production fixes use `hotfix/*` branched from `main` → full `PR gate` + CI → `main`, then back-merge into `staging`. **Never open a pull request from `staging` into `main`** (GitHub auto-delete on merged branches would delete `staging`; `pr-source` blocks it). See [docs/RELEASE_PROCESS.md](docs/RELEASE_PROCESS.md) for the full checklist.
