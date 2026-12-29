# Contributing

Thank you for maintaining `mcp-remnawave`. Before making changes, read [`AGENTS.md`](../AGENTS.md) and [`.agents/skills/mcp-change/SKILL.md`](../.agents/skills/mcp-change/SKILL.md).

## Local Setup

```bash
npm ci
make hooks
make check
npm run build
npm test
```

## Change Standards

1. **English-only:** Write all docs, comments, tests, commit messages, issues, and PR descriptions in English.
2. **Small, focused PRs:** Keep each PR to one behaviour in one module and at most 250 changed production lines (excluding tests and docs).
3. **Red/Green testing:** Add or extend a test in `tests/*.test.mjs` that fails before the fix and passes after it. Include the failing Red output in the PR description.
4. **Tool catalog sync:** Whenever tools are added, removed, or change read-only visibility, regenerate [`docs/TOOLS.md`](TOOLS.md) with `npm run docs:tools`.
5. **Security & hygiene gates:** Before pushing, verify:
   - `make check`
   - `npm run build`
   - `npm test`
   - `npm audit --omit=dev --audit-level=critical`
   - `make security-scan` (`gitleaks` 0 leaks)
