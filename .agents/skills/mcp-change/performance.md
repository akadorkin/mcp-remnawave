# Performance

`mcp-remnawave` talks to a live Remnawave Panel and returns structured output into an LLM context window. Two resources are scarce: **panel stability under concurrent API load** and **MCP client context budget**.

- **Every outgoing HTTP call has a bounded timeout:** Always pass `AbortSignal.timeout(timeoutMs)` (default `REMNAWAVE_TIMEOUT_MS=60000`) on panel API requests and subscription fetches. Never leave an unbounded `fetch()`.
- **Respect panel rate limits and concurrency:** All panel requests go through `RemnawaveClient`'s semaphore (`MAX_CONCURRENCY = 4`) and spacing (`MIN_INTERVAL_MS = 80`) in `src/client/index.ts`. Do not bypass `RemnawaveClient` with unthrottled `Promise.all()` loops over dozens of nodes, hosts, or users.
- **Retry only idempotent requests:** `RemnawaveClient.request()` retries transient `429`/`5xx` and network timeouts only for `GET` or calls explicitly marked `{ idempotent: true }` (`PATCH`/`PUT` full-object updates), with exponential backoff and jitter. Never retry non-idempotent `POST`/`DELETE` mutations.
- **Keep tool outputs compact and bounded:** Prefer compact views (`src/core/views.ts`) and fleet joins (`src/core/fleet.ts`) over dumping raw panel arrays. Always emit large payloads through `Output` so responses exceeding `REMNAWAVE_MAX_OUTPUT_CHARS` (default `40000`) spill to `REMNAWAVE_STATE_DIR/out/` instead of blowing up the LLM context window.
- **Invalidate caches on write:** Any snapshot cache must subscribe to `client.onWrite()` so successful non-GET requests immediately drop stale state, and document its TTL, max size, and invalidation rule in a short comment.
- **Bound scratch disk growth:** Temporary spill files and fetched subscriptions live under `REMNAWAVE_STATE_DIR/{out,subs}` and are pruned at startup according to `REMNAWAVE_SCRATCH_KEEP_DAYS` (default `14`).

A pull request that claims to be faster shows the before/after numbers and the exact command that measured them.
