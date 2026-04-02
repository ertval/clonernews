# PR Gate Checklist

## Required checks

- [x] I read AGENTS.md and the agentic workflow guide.
- [x] I ran npm run ci:quality locally.
- [x] I ran npm run ci:policy locally.
- [x] I verified my branch commits reference at least one ticket ID from docs/tickets.md.
- [x] I confirmed changed files stay within the declared ticket track ownership scope.
- [x] I ran the applicable local checks for this change.
- [x] I listed the audit IDs affected by this change.
- [x] I checked security sinks and trust boundaries.
- [x] I checked architecture boundaries.
- [x] I checked dependency and lockfile impact.
- [x] I requested human review.

## Layer boundary confirmation

- [x] `src/core/` has no DOM or fetch references.
- [x] `src/infra/` has no DOM references.
- [x] All HN API HTML content is sanitized via DOMPurify before insertion.
- [x] All fetch calls use AbortController with timeout.
- [x] Live-data polling respects 5-second throttle minimum.

## What changed
- Added explicit visible parent-reference metadata for each rendered comment in `src/features/comments/comments-tree.view.js`.
- Added defensive newest-first sorting for top-level and nested comment nodes in `src/features/comments/comments-tree.view.js`.
- Added styling for the new parent-reference metadata in `src/features/comments/comments.css`.
- Added a local PR message source for TC-4 policy validation in `docs/pr-messages/TC-4.md`.

## Why
- TC-4 audit identified a risk that parent linkage was only present as hidden attributes and not visible to users.
- TC-4 audit identified a risk that view rendering trusted upstream order without defensive per-depth sorting.
- This patch closes both risks while keeping Track C ownership boundaries intact.

## Tests
- `npx vitest run tests/unit/features/comments-tree.view.test.js tests/unit/features/post-detail.view.test.js`
- `npm run ci:policy`

## Audit questions affected
- `AUDIT-F-05`: comments displayed in correct newest-to-oldest order.
- `AUDIT-G-03`: each comment presents the right parent post.
- `AUDIT-B-02`: nested comments remain implemented and visible.

## Security notes
- No unsafe DOM sinks were introduced.
- API HTML comment bodies continue to be sanitized by DOMPurify before DOM insertion.
- Parent metadata uses `textContent` via safe helper APIs.

## Architecture / dependency notes
- Changes are constrained to Track C feature view/style files and docs.
- No changes were made to `src/core/` or `src/infra/`.
- No new dependencies were added.

## Risks
- Displaying parent IDs assumes HN parent linkage is always integer-based; malformed upstream parent values fall back to a safe placeholder label.
- View-level sorting now duplicates core ordering guarantees by design (defense in depth), which adds small extra render work for large trees.
