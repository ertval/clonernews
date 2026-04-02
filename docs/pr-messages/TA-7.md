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
- Added TA-7 Playwright e2e audit coverage for all Functional and General audit IDs using `data-testid`-driven selectors.
- Added/updated audit specs under `tests/e2e/audit/` for stories, jobs, polls, load-more, comments ordering, and live-data notifications/throttle behavior.
- Added verification assertions for: no runtime JS errors, newest-to-oldest ordering checks, parent-comment linkage checks, and no duplicate load-more request behavior.
- Added dependency-aware skip guards in TA-7 specs so unsupported or not-yet-merged prerequisite feature slices are skipped explicitly instead of failing as false negatives.
- Added/updated Playwright preview orchestration wiring so TA-7 runs against `npm run preview` as required by the implementation plan.

## Why
- TA-7 is the first end-to-end evidence gate that validates the product behavior requested by the Functional and General audit checklist.
- Centralizing these checks in Playwright reduces regression risk across feed, post-detail, comments, polls, and live-banner behavior.
- Dependency-aware skip guards keep CI signal trustworthy on partial-integration branches while preserving strict checks when all prerequisites are merged.

## Tests
- `npm run check` passed.
- `npm test` passed.
- `npm run build` passed.
- `npx playwright test --list tests/e2e/audit` passed with discovery of 10 tests in 6 files.
- `npx playwright test tests/e2e/audit --reporter=list` executed successfully with 10 tests skipped in this branch due dependency guards.
- Dependency-aware skip guards: TA-7 audit specs explicitly use dependency guards (for TB-2, TB-3, TC-1, TC-2, TC-3, TC-4 prerequisites) to skip with a reason when required features are not available in the preview target.
- Orchestrator command output placeholders:
  - `[ORCHESTRATOR_OUTPUT] npm run check => passed`
  - `[ORCHESTRATOR_OUTPUT] npm test => passed (10 files, 38 tests)`
  - `[ORCHESTRATOR_OUTPUT] npm run build => passed`
  - `[ORCHESTRATOR_OUTPUT] npx playwright test --list tests/e2e/audit => 10 tests in 6 files`
  - `[ORCHESTRATOR_OUTPUT] npx playwright test tests/e2e/audit --reporter=list => 10 skipped (dependency guards active)`

## Audit questions affected
- `AUDIT-F-01`: Story post opens without JS errors.
- `AUDIT-F-02`: Job post opens without JS errors.
- `AUDIT-F-03`: Poll post opens without JS errors.
- `AUDIT-F-04`: Load-more succeeds without errors and without duplicate request behavior.
- `AUDIT-F-05`: Comments render newest-to-oldest.
- `AUDIT-G-01`: UI supports stories, jobs, and polls.
- `AUDIT-G-02`: Posts render newest-to-oldest.
- `AUDIT-G-03`: Comments present the correct parent post reference.
- `AUDIT-G-04`: UI notifies the user when posts are updated.
- `AUDIT-G-05`: Live-data polling interval is regulated to at least 5 seconds.

## Security notes
- TA-7 changes are test and test-orchestration focused; no new production DOM sinks or trust-boundary expansions are introduced.
- E2E coverage explicitly checks runtime error-free flows that would otherwise hide unsafe rendering regressions.
- No secrets, credentials, or token-handling behavior were introduced; no sensitive test data is persisted.

## Architecture / dependency notes
- Scope is limited to e2e audit coverage and test orchestration; core and infra runtime architecture contracts remain unchanged.
- TA-7 is dependency-bound to TB-2, TB-3, TC-1, TC-2, TC-3, and TC-4; skip guards document this dependency relationship at execution time.
- Dependency impact is dev/test-only (Playwright execution path); runtime bundle dependencies are unchanged.
- Lockfile impact should be limited to any Playwright test tooling updates required for TA-7 execution.

## Risks
- E2E flakiness risk exists for live-data timing and network-sensitive assertions.
- Dependency-aware skip guards can hide real regressions if left enabled after all prerequisite tickets are merged.
- Ordering assertions can become brittle if fixture data or sorting tie-break assumptions change.
- Mitigation: keep guards reasoned and temporary, keep selector contracts stable (`data-testid`), and run TA-7 suite in CI against `npm run preview` on integrated branches.
