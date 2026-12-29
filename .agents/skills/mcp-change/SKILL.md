---
name: mcp-change
description: Use when changing, auditing, or releasing anything in mcp-remnawave — Remnawave MCP tools, HTTP client, JSON patch engine, validation/redaction security guards, workflows, or documentation.
---

# Change this repository

`AGENTS.md` holds the invariants, pull request rules, and verification matrix. Read it first. This page gives the order of work.

**Only reviewing?** Do steps 2 and 6, change nothing, and post the findings.

## Steps

1. **Scope.** Write the change as one sentence about what an MCP client or operator will notice. Every "and" in it is a second pull request. Cut a large feature where each part is useful or harmless alone — for example client method, then read-only view, then dry-run/apply write tool.
   *Done when each branch has one sentence and one module.*

2. **Read the pages for what you touch.**

   | You touch | Read |
   | :--- | :--- |
   | A URL, API path, auth header, token, secret redaction, filesystem path, read-only boundary, or Xray safety blocker | [security.md](security.md) |
   | `RemnawaveClient`, retries/throttling, snapshot caching, output spilling, or subscription fetching | [performance.md](performance.md) |
   | Any TypeScript, Python tooling, environment setting, tool registration, or test | [style.md](style.md) |
   | Anything: the rules of its stack, and the check that enforces each one | [stacks.md](stacks.md) |

   Look for an `AGENTS.md` in the folder you change and in the folders above it. The nearest one wins over these pages.

3. **Red.** Write a unit or security test under `tests/` and run `npm test` (or `python3 -m unittest discover -s tests -v` for Python tooling). It must fail because the behaviour is missing, not because of a typo or an import error. Keep the output for the pull request. For a pure refactor, show instead that existing tests cover the moved code.

4. **Green.** Write the smallest clean change that passes — in English only, preserving path confinement, secret redaction, API path safety, read-only boundaries, and Xray Core safety blockers. Tidy up while it stays green.

5. **Gate.** Run `make check`, `npm run build`, `make test`, `npm audit --omit=dev --audit-level=critical`, and `make pr-check PR_TITLE='...'`. If tool registrations or read-only visibility changed, regenerate `docs/TOOLS.md` via `npm run docs:tools`. Read the results, and commit only then as a separate command: a chained commit goes through on a red check. After the commit, run `make security-scan` (`gitleaks`, 0 leaks).
   Count production lines with `git diff --numstat origin/staging...HEAD -- . ':!tests' ':!*.md'`.
   *Done when every check has passed, or is named under "Not tested" with the reason, and `git diff` shows only calls added to functions over 60 lines.*

6. **Fresh review.** The author misses what the author assumed, so the reviewer starts without your conversation: a separate agent, a new session, or a person. Hand over the diff, `AGENTS.md`, and the pages from step 2, with no explanation of your own. Each finding has a severity, `file:line`, and the input or state that breaks it.
   - **high:** wrong behaviour, a security hole (secret leak, path traversal, read-only bypass, SSRF/path smuggling), data loss, or Xray Core crash risk
   - **medium:** a bounded defect, missing red/green coverage, or a rule from these pages broken
   - **low:** everything else

   Fix every high and medium finding, starting again at step 3. List the low ones in the pull request.
   *Done when no high or medium finding is open. If no fresh reviewer is possible, write "not reviewed independently" in the pull request.*

7. **Pull request.** Open it into `staging` using `.github/pull_request_template.md`. Wait for CI (`Build, Test & Audit`, `Secret Scan (gitleaks)`, and `PR gate`) to pass cleanly. A person decides about the merge.

## When you are stuck

After three failed attempts at the same check, stop. Report the check, what you tried, and what you now believe is wrong. The check, the test, and the limit stay as they are.
