---
name: mcp-change
description: Use when changing, auditing, or releasing anything in mcp-remnawave — Remnawave MCP tools, HTTP client, JSON patch engine, validation/redaction security guards, or documentation.
---

# Change this repository

`AGENTS.md` holds the invariants, pull request rules, and verification matrix. Read it first.

## Steps

1. **Scope.** Write the change as one sentence about what an MCP client or operator will notice. Every "and" is a second PR.
2. **Red.** Add a unit/security test under `tests/` that fails without the change. Keep the failing output for the PR.
3. **Green.** Write the smallest clean TypeScript change that passes — in English only, preserving path confinement, secret redaction, API path safety, read-only boundaries, and Xray Core safety blockers.
4. **Gate.** Run `make check`, `npm run build`, `npm test`, and `npm audit --omit=dev --audit-level=critical`. If tool registrations changed, regenerate `docs/TOOLS.md` via `npm run docs:tools`. Commit only after all checks pass, then run `make security-scan` (`gitleaks` must report 0 leaks).
5. **Fresh review.** Review the diff independently against `AGENTS.md` (zero secrets/PII, `<= 250` changed production lines, zero unredacted credential paths, zero path traversal or unencoded API segments).
6. **Pull request.** Open a PR into `main` using `.github/pull_request_template.md` and wait for CI (`check` + `secret-scan`) to pass cleanly.
