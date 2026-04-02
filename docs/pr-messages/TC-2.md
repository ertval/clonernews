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
- Implemented `throttle(fn, ms)` and `debounce(fn, ms)` in `src/infra/throttle.js`.
- Added unit coverage in `tests/unit/infra/throttle.test.js` for throttle and debounce timing behavior using fake timers.

## Why
- TC-2 provides the shared timing utility planned for live-data polling and other repeated UI-driven events.
- Landing this utility early unblocks later tickets that need controlled execution frequency.

## Tests
- `npm run ci:quality` passed locally.
- `npm test -- tests/unit/infra/throttle.test.js` passed locally.
- Added tests covering immediate throttle execution, blocked repeated throttle calls, throttle release after the wait window, debounce delay, and last-call-wins debounce behavior.

## Audit questions affected
- No direct user-visible audit behavior changes in TC-2 (utility-only).
- Indirectly supports `AUDIT-G-05` by providing the shared timing primitive later live-data polling can use.

## Security notes
- No DOM APIs used.
- No network or `fetch` code introduced.
- No unsafe sinks or new trust boundaries introduced.

## Architecture / dependency notes
- Layer boundaries respected: the change stays within `src/infra/` and introduces no DOM references.
- No new dependencies were introduced.
- No lockfile changes were introduced.

## Risks
- `throttle()` currently implements a simple leading-edge-only behavior; if later consumers need trailing execution or cancellation support, the utility will need to be extended.
