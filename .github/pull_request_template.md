# PR Gate Checklist

## Required checks

- [ ] I read AGENTS.md and the agentic workflow guide.
- [ ] I ran npm run ci:quality locally.
- [ ] I ran npm run ci:policy against a PR body file in docs/pr-messages/.
- [ ] I ran the applicable local checks for this change.
- [ ] I listed the audit IDs affected by this change.
- [ ] I checked security sinks and trust boundaries.
- [ ] I checked architecture boundaries.
- [ ] I checked dependency and lockfile impact.
- [ ] I requested human review.
- [ ] I stored this PR body under docs/pr-messages/.

## Layer boundary confirmation

- [ ] `src/core/` has no DOM or fetch references.
- [ ] `src/infra/` has no DOM references.
- [ ] All HN API HTML content is sanitized via DOMPurify before insertion.
- [ ] All fetch calls use AbortController with timeout.
- [ ] Live-data polling respects 5-second throttle minimum.

## What changed
- 

## Why
- 

## Tests
- 

## Audit questions affected
- 

## Security notes
- 

## Architecture / dependency notes
- 

## Risks
- 
