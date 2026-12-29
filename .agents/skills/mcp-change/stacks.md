# Rules per stack

Where the last column says "Reviewer", no automated script decides it yet — verify it during step 6 (fresh review).

## TypeScript 5.7 & Node.js 22

| Rule | Checked by |
| :--- | :--- |
| Strict typecheck and bundle build cleanly (`tsc --noEmit && tsup`). | `npm run build` |
| Panel REST routes come from `@remnawave/backend-contract` (`REST_API`) so contract changes fail at compile time. | `npm run build` |
| Security invariants pass: path confinement, secret redaction, error scrubbing, API path safety, readonly boundaries, Xray blockers. | `npm test` (`tests/security.test.mjs`) |
| Zero critical production dependency advisories. | `npm audit --omit=dev --audit-level=critical` |
| Every HTTP request carries `AbortSignal.timeout(...)` and respects `RemnawaveClient` concurrency/retry limits. | Reviewer, [performance.md](performance.md) |
| Functions over 60 lines do not grow; tool catalog (`docs/TOOLS.md`) stays in sync (`npm run docs:tools`). | Reviewer, [style.md](style.md) |

## Python 3.12 (Repository Tooling)

| Rule | Checked by |
| :--- | :--- |
| PR gate enforces max 250 changed production lines, <=60-line Python function growth, and Red->Green failing test on old code for `fix:`/`feat:`. | `make pr-check` (`.github/scripts/pr_gate.py`) |
| PR gate unit tests pass under stdlib `unittest`. | `make test` (`python3 -m unittest discover -s tests -v`) |
| Required docs, skill pages, hooks, and internal markdown links are intact. | `make check` (`check-docs`) |

## GitHub Actions

| Rule | Checked by |
| :--- | :--- |
| `PR gate` uses least-privilege `permissions: {}` at workflow level and job-scoped `contents: read`. | `.github/workflows/pr-gate.yml`, Reviewer |
| Third-party actions in `pr-gate.yml` are pinned to commit SHAs with version comments. | `.github/workflows/pr-gate.yml`, Reviewer |
| Untrusted PR metadata (`title`, `body`, `head_ref`) reaches scripts only through `env:`, never interpolated inline into `run:` scripts. | `.github/workflows/pr-gate.yml`, Reviewer |
| Only same-repo `release/*` and `hotfix/*` branches may open PRs into `main` (`staging -> main` is blocked). | `PR gate` (`pr-source` job) |
| Automated GitHub Release runs strictly on `push` to `main` after `check` and `secret-scan` succeed. | `.github/workflows/ci.yml` |

## Shell & Git Hooks

| Rule | Checked by |
| :--- | :--- |
| `.githooks/pre-push` is executable and blocks accidental direct pushes to `main` and `staging`. | `make check`, `.githooks/pre-push` |
| Shell variables are quoted to avoid word splitting. | Reviewer |

## Secrets, Docs & Hygiene

| Rule | Checked by |
| :--- | :--- |
| Zero secrets, real panel URLs, private IPs, or PII in git history or working tree. | `make security-scan` (`gitleaks`), CI `secret-scan` |
| `.env.example` and docs use `panel.example.com` and `CHANGE_ME` placeholders only. | `make check`, Reviewer |
| `.claude/skills/mcp-change` symlink resolves to `.agents/skills/mcp-change`. | `make check` |
