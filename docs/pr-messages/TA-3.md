# PR Gate Checklist

## Required checks

- [x] I read AGENTS.md and the agentic workflow guide.
- [x] I ran npm run ci:quality locally.
- [x] I ran npm run ci:policy against a PR body file in docs/pr-messages/.
- [x] I ran the applicable local checks for this change.
- [x] I listed the audit IDs affected by this change.
- [x] I checked security sinks and trust boundaries.
- [x] I checked architecture boundaries.
- [x] I checked dependency and lockfile impact.
- [x] I requested human review.
- [x] I stored this PR body under docs/pr-messages/.

## Layer boundary confirmation

- [x] `src/core/` has no DOM or fetch references.
- [x] `src/infra/` has no DOM references.
- [x] All HN API HTML content is sanitized via DOMPurify before insertion.
- [x] All fetch calls use AbortController with timeout.
- [x] Live-data polling respects 5-second throttle minimum.

## What changed
- Added `src/core/use-cases/get-item.js` implementing TA-3 with dependency-injected API access and explicit `Result` return behavior.
- Implemented root-item retrieval by ID and recursive comment-tree assembly from `kids` with a strict max-depth guard of 5.
- Added newest-to-oldest ordering per comment level with stable tie-break by item ID.
- Added explicit parent ID propagation for nested comments so each node carries a direct parent reference.
- Added poll support by resolving `parts` IDs and attaching poll options to the returned root item payload.
- Added TA-3 unit coverage in `tests/unit/core/get-item.test.js` for story+comments, job, poll+pollopts, depth guard, ordering, and error propagation.

## Why
- TA-3 provides the core get-item and comment-tree behavior required by post-detail and comments rendering flows.
- Centralizing tree construction, parent-link propagation, and per-level ordering in core avoids feature-level duplication and drift.
- The depth guard limits traversal cost on very large comment threads and reduces UI jank risk.

## Tests
- `npm run ci:quality` passed.
- `npm run ci:policy -- --file docs/pr-messages/TA-3.md` passed.
- `npm run check` passed.
- `npm test` passed.
- `npm test -- tests/unit/core/get-item.test.js` passed.
- Test summary at commit time: 8 files, 30 tests passing in full suite.
- Re-audit validation (2026-03-29): `npm test -- tests/unit/core/get-item.test.js tests/unit/core/list-items.test.js tests/unit/infra/hn-api-adapter.test.js` passed (3 files, 44 tests).
- Re-audit validation (2026-03-29): `npm test` passed (8 files, 55 tests).

## Audit questions affected
- `AUDIT-F-05`: directly supported by newest-to-oldest ordering at each comment-tree level.
- `AUDIT-G-03`: directly supported by explicit parent reference propagation for comment nodes.
- `AUDIT-B-02`: directly supported by recursive nested sub-comment tree construction (within the max-depth guard).

## Security notes
- No DOM APIs, HTML sinks, or sanitizer bypass paths were introduced in this core use-case.
- API data remains treated as untrusted input through adapter-level validation and `Result`-based error flow.
- No credential, token, session, or storage-security behavior was added.

## Architecture / dependency notes
- Layer boundaries remain intact: `src/core/` stays pure and contains no DOM or network calls.
- TA-3 depends on TA-1 adapter contracts through dependency injection rather than concrete coupling.
- No new dependencies were introduced.
- No lockfile changes were introduced.

## Risks
- The strict max-depth limit (5) can intentionally omit deeper nested comments in extremely deep threads.
- Large comment trees can still increase aggregate request latency despite bounded traversal depth.
- Regressions in per-level sorting or parent-reference propagation could break audit expectations.
- Mitigation: targeted TA-3 unit tests cover depth, ordering, parent links, and error behavior.
