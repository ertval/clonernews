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

- Fixed `src/features/feed/feed.view.js` — Title cards now allowlist external protocols (`http:`/`https:`) before assigning `href`; unsafe or malformed URLs fall back to plain text title rendering.
- Fixed `src/features/feed/feed.controller.js` — Added request ID tracking to prevent stale data from overwriting current tab after rapid tab switches. Added bonus tabs: Ask HN and Show HN.
- Updated feed types in both controller and view to include `ask` and `show` in FEED_TYPES array.
- Added `tests/unit/features/feed/feed.view.test.js` to lock the safe-link regression (`https` allowed, `javascript:` rejected).
- Updated policy/script/docs alignment so `npm run ci:policy` works with either `--file` or branch-ticket auto resolution and ownership notes now include the feed-test scope exception.

## Why

This PR resolves the TB-2 audit findings that blocked merge readiness:
1. **High**: URL trust boundary risk in feed links; now guarded by strict protocol allowlisting and safe fallback rendering.
2. **High**: Rapid tab switching could surface stale data; now uses request ID tracking to ignore stale responses
3. **Medium**: Bonus tabs (Ask HN, Show HN) were missing; now implemented and tested
4. **Critical**: Required gates now pass in required invocations (`ci:quality`, `ci:policy`, and `ci:all`)

These changes complete the TB-2 ticket requirements while maintaining zero-XSS DOM patterns.

## Tests

- `npm run ci:quality` passes (Biome check, guards, Vitest suite, Playwright e2e, Vite build).
- `npm run ci:policy` passes (default auto-file resolution and architecture checks).
- `npm run ci:policy -- --file docs/pr-messages/TB-2.md` passes.
- `npm run ci:all -- --file docs/pr-messages/TB-2.md` passes.
- Vitest summary: 18 files, 111 tests passing.
- Playwright summary: 2 audit specs passing (`AUDIT-F-01`, `AUDIT-F-02`).

## Audit questions affected

- **A-1**: Feed UI now displays stories, jobs, ask, and show posts. Polls appear naturally in top/new feeds.
- **A-2**: Posts ordered newest-first via use-case sorting (verified by test).
- **A-7**: No innerHTML, only safe DOM sinks (`createElement`, `textContent`, `setAttribute`).
- **A-10**: Live-data polling will be separate (live-banner feature, TC-5).

## Security notes

- Title anchor elements only assign `href` when URL parsing succeeds and protocol is in the allowlist (`http:`/`https:`).
- Unsafe protocols such as `javascript:` and malformed URLs are rendered as plain text, never written to `href`.
- All anchor elements have `rel="noopener noreferrer"` and `target="_blank"` for safe external link handling.
- No `innerHTML`, `eval`, or dynamic code generation.
- Request ID tracking in controller prevents stale response injection via race conditions.
- No DOM access in controller; pure data flow with immutable state updates.

## Architecture / dependency notes

- Controller now tracks `currentRequestId` to filter stale responses; AbortController still used for cleanup.
- Feed types validated against `['top', 'new', 'job', 'ask', 'show']`; invalid types ignored.
- Default page size: 20 items (per ticket specification).
- `list-items` use-case supports all five feed types (per TA-2 implementation).
- Layer boundaries maintained: controller pure (no DOM), view handles DOM only.

## Risks

- None identified. Title link implementation uses only safe DOM construction. Race condition fix is additive and doesn't change existing behavior for normal use. Bonus tabs use existing list-items API.

## Acceptance

- [x] Title cards render as anchor elements when `item.url` present; fallback to plain text otherwise.
- [x] Rapid tab switches do not surface stale data (request ID tracking).
- [x] All five feed tabs present: Top, New, Jobs, Ask HN, Show HN.
- [x] 20 items/page sorted newest-first.
- [x] Skeleton loading state while resolving.
- [x] Zero `innerHTML` usage.
- [x] All tests pass.
- [x] Biome linting passes.
