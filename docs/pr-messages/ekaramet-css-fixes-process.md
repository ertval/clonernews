# PR Gate Checklist

## Required checks

- [ ] I read AGENTS.md and the agentic workflow guide.
- [ ] I ran npm run ci:quality locally.
- [ ] I ran npm run ci:policy locally.
- [x] I verified my branch commits reference at least one ticket ID from docs/tickets.md.
- [ ] I confirmed changed files stay within the declared ticket track ownership scope.
- [ ] I ran the applicable local checks for this change.
- [x] I listed the audit IDs affected by this change.
- [ ] I checked security sinks and trust boundaries.
- [ ] I checked architecture boundaries.
- [ ] I checked dependency and lockfile impact.
- [ ] I requested human review.

## Layer boundary confirmation

- [ ] `src/core/` has no DOM or fetch references.
- [ ] `src/infra/` has no DOM references.
- [ ] All HN API HTML content is sanitized via DOMPurify before insertion.
- [ ] All fetch calls use AbortController with timeout.
- [ ] Live-data polling respects 5-second throttle minimum.

## What changed
- Refined the app shell so header feed tabs stay wired up across routes, including when the user returns from a post detail screen.
- Preserved the selected feed type when navigating back to the feed, so the active tab survives route changes.
- Continued the branch's UI polish work across the welcome page, app header, and post detail presentation.

## Why
- The branch's visual refresh needed a small shell-level coordination fix so the tabbed feed navigation still works from every route.
- Keeping the selected feed tab stable improves continuity between the feed and post detail views.
- The existing layout and styling work is aimed at making the app shell and content views feel more intentional and less generic.

## Tests
- `npm run build` passed.

## Audit questions affected
- `AUDIT-G-01`: UI still exposes the required stories, jobs, and polls entry points.
- `AUDIT-G-02`: feed tab navigation continues to preserve the expected post ordering flow.
- `AUDIT-F-01`: story post opening remains part of the branch's verified route flow.
- `AUDIT-F-02`: job post opening remains part of the branch's verified route flow.

## Security notes
- The new shell-level tab wiring only reacts to existing feed tab elements and does not introduce new trust boundaries.
- No new DOM injection sinks or new data-fetching paths were added in this patch.

## Architecture / dependency notes
- The change stays in the app shell and feature views; core and infra contracts were not expanded.
- No dependency or lockfile changes were required for this branch.

## Risks
- The feed tab coordination now depends on the shell finding the expected `data-feed-type` elements at startup.
- If the header markup changes, the shell selector may need to be updated in tandem.