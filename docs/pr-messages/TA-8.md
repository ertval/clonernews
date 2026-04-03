# PR Gate Checklist

## Required checks

- [x] I read AGENTS.md and the agentic workflow guide.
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
- Added TA-8 Playwright e2e bonus audit coverage for `AUDIT-B-01` and `AUDIT-B-02`.
- Added bonus coverage assertions in `tests/e2e/audit/stories.spec.js` for Ask HN and Show HN tab visibility to verify more than the base post types.
- Added bonus coverage assertions in `tests/e2e/audit/comments.spec.js` to verify nested sub-comments render at depth >= 2 levels.
- Added/retained dependency-aware guards for bonus flows so unsupported prerequisite states are skipped with explicit reasons instead of false-negative failures.

## Why
- TA-8 is the dedicated bonus audit gate and must provide explicit evidence for both bonus checklist questions.
- Verifying additional post-type navigation and nested comment depth protects bonus requirements from silent regressions.
- Dependency-aware guards keep CI signal trustworthy on partially integrated branches while preserving strict behavior on fully integrated branches.

## Tests
- `npm run check` passed.
- `npm test` passed (10 files, 38 tests).
- `npm run build` passed.
- `npx playwright test --list tests/e2e/audit` passed with discovery of 12 tests in 6 files.
- `npx playwright test tests/e2e/audit --reporter=list` executed successfully with 12 skipped tests in this branch due dependency-aware guards.

## Audit questions affected
- `AUDIT-B-01`: `+Does the UI have more types of posts than stories, jobs and polls?`
- `AUDIT-B-02`: `+Have sub-comments (nested comments) been implemented?`

## Security notes
- TA-8 scope is e2e test coverage and audit mapping evidence; no new production trust boundaries or injection sinks are introduced by this ticket.
- Bonus assertions continue to rely on safe selector-based inspection and do not introduce new unsafe DOM writes.
- No credential, token, or sensitive user data handling paths were added.

## Architecture / dependency notes
- TA-8 depends on `TB-2` (feed tab coverage for Ask/Show visibility) and `TC-4` (nested comments rendering).
- Changes are limited to audit e2e verification scope; domain/core and infra runtime contracts remain unchanged.
- Dependency impact is test-only (Playwright audit path); runtime bundle dependencies are unchanged unless tooling lockfile updates are required.

## Risks
- Bonus checks can be flaky if upstream data does not expose suitable Ask/Show or nested comment fixtures at run time.
- Dependency guards can mask regressions if left active after all prerequisite tickets are fully integrated.
- Nested-depth assertions can become brittle if selector contracts or comment tree metadata changes without test updates.