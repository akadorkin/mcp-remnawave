# Contributing to mcp-remnawave

Thank you for contributing to [`mcp-remnawave`](https://github.com/akadorkin/mcp-remnawave)!

The engineering and security rules live in [AGENTS.md](../AGENTS.md) and [`.agents/skills/mcp-change/SKILL.md`](../.agents/skills/mcp-change/SKILL.md): they apply equally to human contributors and AI coding agents.

> **AI-assisted contributions are welcome.** Read, test, and understand everything your tools produce before opening a PR — you are responsible for what you submit.

## Local Development Setup

```bash
# 0. Block accidental direct pushes to main and staging (once per clone)
make hooks

# 1. Install dependencies
npm ci

# 2. Validate docs, hooks, build, and tests
make check
npm run build
make test
```

## Change Standards

1. **English-only:** Write all docs, comments, tests, commit messages, issues, and PR descriptions in English.
2. **Small, focused PRs:** Branch from `staging` and open pull requests into `staging` (never directly into `main`). Keep each PR to one behaviour in one module and at most **250 changed production lines** (excluding tests and docs).
3. **Red/Green testing:** Add or extend a test in `tests/*.test.mjs` (or `tests/test_*.py` for Python tooling) that fails before the change and passes after it. Include the failing Red output in the PR description.
4. **Tool catalog sync:** Whenever MCP tools are added, removed, or change read-only visibility, regenerate [`docs/TOOLS.md`](TOOLS.md) with `npm run docs:tools`.
5. **No secrets or private topology:** Use `https://panel.example.com` (or `panel.example.invalid`) and `CHANGE_ME` placeholders only in `.env.example`, docs, fixtures, and tests.

## Pull Request Checklist

Open pull requests from a feature branch into `staging`. Size, test, and merge rules are in [AGENTS.md](../AGENTS.md#pull-requests).

1. `make check` passes with zero errors or broken markdown links.
2. `npm run build` and `make test` (`npm test` + `python3 -m unittest discover -s tests -v`) pass with zero failures.
3. `npm audit --omit=dev --audit-level=critical` reports zero critical production advisories.
4. `make pr-check PR_TITLE='...'` passes locally against `origin/staging`.
5. `make security-scan` (`gitleaks` over git history, so commit first) reports **zero** leaks.

## Security Policy

Please **do not** open public GitHub issues for security vulnerabilities (secret leaks, path traversal, read-only bypasses, SSRF/API path smuggling, or Xray safety bypasses).

Instead, follow [SECURITY.md](../SECURITY.md) and report vulnerabilities privately via [GitHub Security Advisories](https://github.com/akadorkin/mcp-remnawave/security/advisories/new). We aim to acknowledge reports within 48 hours and publish a coordinated fix.
