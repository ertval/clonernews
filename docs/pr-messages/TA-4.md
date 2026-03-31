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
- Added the TA-4 poll updates use-case at `src/core/use-cases/poll-updates.js`.
- Implemented a two-phase diff model for live updates: first poll returns all known changed-item IDs, and subsequent polls return only newly observed IDs.
- Enforced a minimum 5-second polling interval contract for updates polling logic.
- Added signal emission wiring from TA-4 for downstream live-banner notifications without introducing DOM coupling in core.
- Added TA-4 unit coverage in `tests/unit/core/poll-updates.test.js` for first-poll behavior, second-poll diff behavior, and throttle enforcement.

## Why
- TA-4 provides the core live-update diff engine required for user notifications and directly supports throttling acceptance criteria.
- Keeping polling and diff logic in core prevents feature-level duplication and keeps business rules testable without DOM or network side effects.
- The use-case establishes deterministic update semantics that TC-5 can consume via reactive signals.

## Tests
- `npm test -- tests/unit/core/poll-updates.test.js` passed.
- `npm run ci:quality` passed.
- `npm run ci:policy -- --file docs/pr-messages/TA-4.md` passed.
- `npm run ci:all -- --file docs/pr-messages/TA-4.md` passed.
- Test summary on this branch: 11 test files, 75 tests passing in full unit suite.

## Audit questions affected
- Direct: `AUDIT-G-05` (Is the project using throttling to regulate the number of requests every 5 seconds?).
- Indirect enabler: `AUDIT-G-04` (Does the UI notify the user when a certain post is updated?) via TA-4 signal and diff semantics used by live-banner behavior.
- Final end-to-end verification occurs in TA-7 via `live-data.spec.js`.

## Security notes
- TA-4 introduces no DOM sinks and no HTML insertion paths.
- Input from `/v0/updates.json` is treated as untrusted data and normalized before diffing and emitting.
- No credentials, auth tokens, or session data are introduced or persisted by this use-case.
- Network timeout and abort behavior remains enforced at the adapter boundary.

## Architecture / dependency notes
- Layer boundary preserved: `src/core/` remains pure and contains no direct DOM or fetch usage.
- TA-4 depends on TA-1 API capabilities and TC-2 throttle behavior via dependency injection and contracts.
- No runtime dependency additions are expected; lockfile impact should be none.

## Risks
- Diff correctness can regress if previous-state tracking is mutated or reset unexpectedly between cycles.
- Interval misconfiguration below 5 seconds would violate `AUDIT-G-05`.
- Very large update sets could increase diff cost if not handled with set-based operations.
- Mitigation: dedicated TA-4 unit tests plus TA-7 end-to-end verification in `live-data.spec.js`.