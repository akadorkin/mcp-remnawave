# Style, settings, and tests

## Code

- **English-only repository:** Write all code comments, docstrings, tool descriptions, documentation, commit messages, and PR text in English.
- **Small, focused functions:** Keep new logic in small module-level helpers or methods that unit tests can call directly. Functions over **60 lines** stop growing — extract a helper and call it instead. Python functions are enforced by `make pr-check`; TypeScript functions follow the same rule during review.
- **Module boundaries:**
  - `src/client/` holds typed REST calls against `@remnawave/backend-contract` routes (avoid raw string paths when a contract route exists).
  - `src/core/` holds reusable validation, redaction, state confinement, JSON patching, plan hashing, and compact view builders.
  - `src/tools/` wires Zod schemas, readonly guards, dry-run/apply flows, and `Output` formatting — keep business logic in `src/core/`.
- **Validate at plan time:** Use `contractIssues()` from `src/core/validate.ts` and `xraySafetyBlockers()` before issuing panel writes so field-level errors fail before mutation.
- **Catch expected errors explicitly:** Never swallow errors silently. Surface actionable, scrubbed errors via `Output.error()` or `RemnawaveApiError`.
- **Keep dependencies lean:** Prefer Node.js 22 built-ins (`fetch`, `node:test`, `node:crypto`, `node:path`) and existing dependencies (`@modelcontextprotocol/sdk`, `@remnawave/backend-contract`, `zod`). New runtime dependencies require maintainer approval and must pass `npm audit --omit=dev --audit-level=critical`.
- **Comments explain *why*:** Document non-obvious invariants, panel quirks, timeouts, or limits — not what the syntax already shows.

## Settings

When adding or renaming an environment variable, update all of these in the same pull request:

1. `Config` interface and `loadConfig()` in `src/config.ts` with a safe default (never default secrets to real values)
2. `.env.example` using `panel.example.com` and `CHANGE_ME` placeholders only
3. `README.md` (and `README.ru.md` if configuration tables are mirrored)
4. `docs/DEPLOYMENT_GUIDE.md` or `docs/SECURITY_MODEL.md` if the setting affects security, timeouts, or local setup

## Tool Catalog

Whenever MCP tools are added, renamed, removed, or change read-only registration:

1. Run `npm run docs:tools` to regenerate `docs/TOOLS.md` in the same commit.
2. Verify `REMNAWAVE_READONLY=true` excludes every mutating or secret-export tool.

## Tests

- **Node/TypeScript tests (`tests/*.test.mjs`):** Run via `npm test` (compiles `src/` into `.test-dist/` and runs `node --test tests/*.test.mjs`). Import compiled modules from `../.test-dist/...` and use temporary directories (`fs.mkdtempSync`) cleaned up in `finally`.
- **Python tooling tests (`tests/test_*.py`):** Run via `python3 -m unittest discover -s tests -v` (included in `make test`).
- **Call the real code under test:** Never patch away the function you are asserting on. Mock only external network calls (`fetch`) or use temporary local directories.
- **Zero live panel calls in unit tests:** Unit tests must run completely offline with synthetic `panel.example.invalid` / `CHANGE_ME` fixtures.
