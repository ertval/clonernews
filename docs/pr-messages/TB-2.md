# PR Gate Checklist

## Required checks

- [x] I read AGENTS.md and the agentic workflow guide.
- [x] I ran npm run ci:quality locally. (passed)
- [x] I ran npm run ci:policy against a PR body file in docs/pr-messages/ΤΒ-2.md (passed)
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

# TB-2: Feed View — Tab Navigation & Story List

## What changed
- Implemented `src/features/feed/feed.controller.js` — manages feed state, tab switching, and list-items use-case coordination with dependency injection.
- Implemented `src/features/feed/feed.view.js` — renders tab navigation, story cards, skeleton loaders, and error states using safe DOM construction (`createElement`, `textContent`).
- Implemented `src/features/feed/feed.css` — BEM-named styles for tabs, cards, skeleton animations, responsive layout, and error messaging.
- Implemented `src/features/feed/package.json` — defines public API boundary.
- Added `tests/unit/features/feed/feed.controller.test.js` — 11 tests covering tab switching, API failures, loading states, and edge cases.

## Why
This is the first feature view in clonernews. The feed is the primary entry point for browsing HN content. The implementation follows clean architecture: controller manages state and orchestration, view handles rendering, and both depend on the list-items use-case via DI.

## Tests
- `npm run ci:quality` passed.
- `npm run ci:policy -- --file docs/pr-messages/TB-2.md` passed.
- `npm run ci:all -- --file docs/pr-messages/TB-2.md` passed.
- Unit test summary: 13 files, 90 tests passed.

## Audit questions affected
- **A-1**: Feed UI has stories, jobs. Polls appear naturally in Top/New.
- **A-2**: Posts displayed in correct order (newest-first, sorted in use-case).
- **A-7**: No innerHTML, no unsafe DOM; only createElement + textContent.
- **A-10**: Live-data polling will be separate (live-banner feature).

## Security notes
- All item fields rendered via `textContent` or safe attributes.
- No `innerHTML`, `eval`, or dynamic code generation.
- Card rendering uses only safe DOM sinks: `createElement`, `setAttribute`, `appendChild`.
- DOMPurify check prepared for future HTML sanitization if needed.
- No DOM access in controller; pure data flow.

## Architecture / dependency notes
- Controller depends on `listItems` use-case (injected); view depends on controller.
- Layer boundaries respected: controller is pure (no DOM), view handles DOM only.
- BEM naming convention used for styles: `.feed__tabs`, `.feed-card__title`, etc.
- Feed types validated against `['top', 'new', 'job']`; invalid types ignored.
- Default page size: 20 items (per ticket specification).

## Risks
- Tab switching clears container immediately (by design, prevents race conditions).
- Skeleton loader is CSS-based pulse animation (no external animation library).
- Error messages shown in-UI; no network retry logic yet (future work).
- `ask` and `show` feed types are out of scope (bonus features).

## Acceptance
- [x] Tab switching actively clears container and loads new correct data.
- [x] 20 items/page sorted newest-first.
- [x] Cards render: title, score, author, time-ago, comment count.
- [x] Skeleton loading state while resolving.
- [x] Zero `innerHTML` usage.
- [x] Data-testid attributes on tabs and cards.
- [x] All tests pass.
- [x] Biome linting passes.
- [x] No forbidden APIs.
