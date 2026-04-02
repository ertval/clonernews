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
- Added `src/core/use-cases/list-items.js` implementing TA-2 list retrieval with dependency-injected API access.
- Implemented input validation for `type`, `page`, and `limit` with default page size of 20.
- Added deterministic pagination slicing and `hasMore` calculation from the source feed IDs list.
- Implemented bounded batch item resolution with a maximum of 6 in-flight item requests per chunk.
- Enforced newest-to-oldest result ordering by `item.time` and stable tie-break by `id`.
- Added TA-2 unit tests in `tests/unit/core/list-items.test.js` covering pagination, ordering, concurrency cap, and error propagation.

## Why
- TA-2 provides the core paginated feed use-case required by upcoming Track B feed views and infinite-scroll behavior.
- Centralizing ordering, chunking, and error semantics in core reduces feature-level duplication and regression risk.
- The logic directly implements the plan acceptance requirement for newest-to-oldest post ordering.

## Tests
- `npm run ci:quality` passed.
- `npm run check` passed.
- `npm test` passed.
- `npm run ci:policy -- --file docs/pr-messages/TA-2.md` was rerun after this update.
- TA-2 acceptance evidence: tests assert default 20-item slices, page-boundary slices, newest-first ordering, and max in-flight concurrency of 6.

## Audit questions affected
- `AUDIT-G-02`: directly supported by explicit newest-to-oldest ordering.
- `AUDIT-F-04`: indirectly supported by bounded item fetch batching and deterministic page slicing.
- `AUDIT-G-01` / `AUDIT-B-01`: indirectly supported by normalized feed type support (`top`, `new`, `ask`, `show`, `job`).

## Security notes
- No DOM APIs or HTML sinks are introduced in this core use-case.
- No credential/session/token behavior introduced.
- Bounded concurrency reduces accidental request burst behavior.

## Architecture / dependency notes
- Layer boundary preserved: `src/core/` stays pure and depends only on adapter contracts.
- No new dependencies were added.
- No lockfile changes were required.

## Risks
- Upstream item records with missing/invalid `time` may reduce ordering quality for those entries.
- Future refactors could accidentally bypass the concurrency cap.
- Pagination offset logic can regress into duplicates or gaps if changed carelessly.
- Mitigation: dedicated TA-2 unit tests and upcoming TA-5 integration coverage.
