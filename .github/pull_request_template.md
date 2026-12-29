<!-- Base branch: main. Rules are in AGENTS.md. Zero secrets, tokens, PII, or real internal IPs/hostnames. -->

## What changes, and why

## How it was tested

The test that fails without this change, with its output:

```text

```

- [ ] `make check`
- [ ] `npm run build`
- [ ] `npm test`
- [ ] `npm audit --omit=dev --audit-level=critical`
- [ ] `make security-scan` (`gitleaks` 0 leaks)

Not tested:

## What the maintainer should know

- [ ] One behaviour, one module, at most 250 changed production lines (tests and docs excluded). If not, say why:
- [ ] All repository docs, comments, commit messages, and PR text are in English
- [ ] Security invariants preserved (`resolveConfinedPath`, `DEFAULT_REDACT` / `Output.error` scrubbing, `assertSafeApiPath`, `!readonly` gates, `xraySafetyBlockers`)
- [ ] Docs and `.env.example` agree with the change
- [ ] AI tools helped, and I have read and understood all of it

How to roll back:
