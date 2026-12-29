# Release Process

## Branch & Merge Workflow

1. All changes originate on a feature branch (`feat/*`, `fix/*`, `chore/*`, `docs/*`) cut from `main`.
2. Enable repository hooks once per clone via `make hooks` (blocks accidental direct pushes to `main` and runs `gitleaks`).
3. Open a pull request against `main` using [`.github/pull_request_template.md`](../.github/pull_request_template.md).
4. Wait for all GitHub Actions checks in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) to pass:
   - `check`: `make check`, `npm ci`, `npm run build`, `npm test`, `npm audit --omit=dev --audit-level=critical`
   - `secret-scan`: `gitleaks` over full commit history (`fetch-depth: 0`)

## Versioning & Automated Release Packaging

- Bump `version` in `package.json` (and `package-lock.json` via `npm install --package-lock-only`) when cutting a new semantic release (`major.minor.patch`).
- On merge to `main`, the `release` job in `.github/workflows/ci.yml` runs only after `check` and `secret-scan` succeed, builds `dist/`, packages `mcp-release.zip`, and publishes/updates the `v<version>` GitHub Release with least-privilege `contents: write` scoped strictly to the `release` job.
- After merging to `main`, update local workstation installs per [`docs/DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md).

## Rollback

- **Repository rollback:** `git revert <merge-commit>` on a revert branch and merge via PR so CI re-verifies the reverted bundle.
- **Panel state rollback (if a write tool was used):** Run `backups_list` and `backup_restore` (dry-run first, then `apply: true` with `planHash`), or re-apply canonical state from `vpn-core-panel` GitOps.
