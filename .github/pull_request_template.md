<!-- Base branch: staging. The rules are in AGENTS.md. No tokens, real panel URLs, private IPs, or PII. -->

## What changes, and why

## How it was tested

The test that fails without this change, with its output:

```text

```

- [ ] `make check`
- [ ] `npm run build` and `npm test` (plus `python3 -m unittest discover -s tests -v`)
- [ ] `make pr-check PR_TITLE='...'`
- [ ] `make security-scan` (`gitleaks`, 0 leaks)
- [ ] Other checks from the verification matrix in `AGENTS.md`:

Not tested:

## What the maintainer should know

<!-- If the PR gate must let something through, add a line with the reason:
Large pull request: ...
Large function: ...
No failing test: ...
-->
- [ ] One behaviour, one scope, at most 250 changed production lines
- [ ] Docs (`docs/TOOLS.md` if tools changed) and `.env.example` agree with the change
- [ ] No new secret, path traversal escape, unredacted credential, or PII
- [ ] AI tools helped, and I have read and understood all of it

How to roll back:
