# Release Process (Staging-First Git Flow)

Production (`main`) **never** receives untested changes directly. Every regular change integrates on the persistent `staging` branch, cuts a short-lived `release/<date>` branch for release verification, and merges that release branch into `main` so GitHub's auto-delete on merged PR branches never deletes `staging`. Urgent production fixes use a short-lived `hotfix/*` branch from `main` and back-merge into `staging`.

**Never open a pull request from `staging` into `main`.** The [`PR gate`](../.github/workflows/pr-gate.yml) workflow (`pr-source` job) blocks any PR targeting `main` unless its source branch is a same-repo `release/*` or `hotfix/*` branch.

```mermaid
flowchart LR
    Feat["feat/* / fix/* / chore/*"] -->|"PR + CI + PR gate"| Staging["staging (persistent)"]
    Staging -->|"Cut release/<date>"| Release["release/<date>"]
    Release -->|"Verification & version check"| Main["main (PR: release/<date> -> main)"]
    Main -->|"CI release job"| Pkg["GitHub Release (v<version>)"]
    Main -.->|"Urgent fix: hotfix/*"| Hotfix["hotfix/*"]
    Hotfix -.->|"PR + full PR gate + CI"| Main
    Release -.->|"Back-merge if release got fixes"| Staging
    Hotfix -.->|"Back-merge into staging"| Staging
```

## Branch Roles

| Branch | Purpose |
| :--- | :--- |
| `feat/*` / `fix/*` / `chore/*` / `docs/*` | Short-lived development branches; PR into `staging` (or `release/<date>` for release-only fixes). |
| `staging` | Persistent integration branch (never merged directly into `main`). |
| `release/<date>` | Short-lived release candidate branch cut from `staging` (e.g. `release/2026-12-30`); safely deleted after merging into `main`. |
| `hotfix/*` | Short-lived urgent production fix branched from `main`; passes full `PR gate` against `main` and back-merges into `staging`. |
| `main` | Always-releasable production branch; accepts PRs only from `release/*` and `hotfix/*`. |

## Mandatory Release Checklist

1. **Automated CI & PR gate green on `staging`:**
   - Enable repository hooks once per clone via `make hooks` (blocks accidental direct pushes to `main` and `staging`).
   - `make check`, `npm run build`, `make test` (`npm test` + `python3 -m unittest discover -s tests -v`), and `npm audit --omit=dev --audit-level=critical` pass with zero failures.
   - `make pr-check` passes (max 250 changed production lines, no growth of Python functions >60 lines, Red->Green failing test on old code for every `fix:`/`feat:`).
   - `make security-scan` (`gitleaks`) reports **zero** leaks — no real tokens, panel URLs, private IPs, or PII.
   - If bumping the package version for a semantic release (`major.minor.patch`), update `version` in `package.json` (and `package-lock.json` via `npm install --package-lock-only`) before cutting the release branch.
2. **Cut a `release/<date>` branch from `staging`:**
   ```bash
   git fetch origin
   git switch -c release/YYYY-MM-DD origin/staging
   git push -u origin release/YYYY-MM-DD
   ```
3. **Verify the release candidate:**
   - Run the MCP stdio `initialize` smoke test from [`docs/DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md) against the built `dist/index.js`.
   - Confirm `docs/TOOLS.md` matches the current tool registrations (`npm run docs:tools`).
4. **Promote `release/<date>` -> `main`:**
   - Open a PR from `release/YYYY-MM-DD` into `main` using [`.github/pull_request_template.md`](../.github/pull_request_template.md) (never from `staging`).
   - `pr-source` verifies the source branch; the per-PR size/red-test job is skipped for `release/*` -> `main` because every included PR already passed it on `staging`.
   - Merge only after all required checks in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (`Build, Test & Audit`, `Secret Scan (gitleaks)`) and [`pr-gate.yml`](../.github/workflows/pr-gate.yml) (`pr-source`) are 100% green.
5. **Automated GitHub Release packaging:**
   - On push to `main`, the `release` job in `.github/workflows/ci.yml` runs only after `check` and `secret-scan` succeed, builds `dist/`, packages `mcp-release.zip`, and publishes/updates the `v<version>` GitHub Release with least-privilege `contents: write` scoped strictly to the `release` job.
   - Update local workstation installs per [`docs/DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md).
6. **Back-merge release fixes into `staging` (when needed):**
   - If `release/YYYY-MM-DD` received additional commits after branching from `staging`, merge those commits back into `staging` via a short-lived sync branch so `staging` stays aligned with `main`.

## Urgent Hotfix Flow (`hotfix/*`)

1. Branch `hotfix/<slug>` directly from `origin/main`.
2. Open a PR from `hotfix/<slug>` into `main` — both `pr-source` and the full `pr-gate` job (diffed against `origin/main`) run automatically alongside CI.
3. After CI passes, merge into `main`, verify the release bundle, and open a back-merge PR into `staging`.

## Rollback

- **Repository rollback:** Branch `hotfix/revert-<slug>` from `origin/main`, run `git revert <merge-commit>`, and merge via PR so CI and `PR gate` re-verify the reverted bundle, then back-merge into `staging`.
- **Panel state rollback (if a write tool was used):** Run `backups_list` and `backup_restore` (dry-run first, then `apply: true` with `planHash`), or re-apply canonical state from your panel GitOps repository.
