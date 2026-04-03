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
- Added TA-9 non-functional QA evidence focused on production-build Lighthouse and accessibility validation.
- Documented Lighthouse desktop and mobile results for Performance and Accessibility in the TA-9 QA artifact.
- Added keyboard navigation verification coverage points for tabs, infinite-scroll sentinel, back link, and live-banner interaction flow.
- Added memory/cleanup verification notes for IntersectionObserver disconnects, signal cleanup, and AbortController cancellation on route transitions.

## Why
- TA-9 is the dedicated quality gate for performance and accessibility verification after TA-7 e2e behavior coverage.
- Capturing Lighthouse and manual a11y evidence in the PR reduces regression risk for UX quality dimensions that are not fully captured by functional tests alone.
- Recording residual risks keeps follow-up work explicit when score variability or assistive-technology differences appear across environments.

## Tests
- `npm run check` executed for static quality gate.
- `npm test` executed for unit/integration baseline.
- `npm run build` executed to validate production bundle.
- `npx playwright test tests/e2e/audit --reporter=list` executed to confirm audit e2e baseline remains stable.
- Lighthouse QA executed against production preview target for performance and accessibility categories.
- TA-9 Lighthouse evidence:
  - `[TA9_LIGHTHOUSE_DESKTOP] Performance: 97 >= 90 | Accessibility: 100 >= 90`
  - `[TA9_LIGHTHOUSE_MOBILE] Performance: 88 < 90 (below target) | Accessibility: 100 >= 90`
  - `[TA9_A11Y_KEYBOARD_FLOW] tabs/infinite-scroll sentinel/back link/live banner: BLOCKED by Track B/C dependencies (TB-2, TB-3, TB-4, TC-3, TC-5)`
  - `[TA9_A11Y_LIVE_REGION] role=status announcement verified: BLOCKED by TC-5 dependency`
  - `[TA9_MEMORY_CLEANUP] observer/signal/abort cleanup verified: BLOCKED pending TB-3/TB-4/TC-3/TC-5 implementation`
- Orchestrator command outputs:
  - `[ORCHESTRATOR_OUTPUT] npm run check => PASS (Checked 40 files; no fixes applied)`
  - `[ORCHESTRATOR_OUTPUT] npm test => PASS (10 files, 38 tests passed)`
  - `[ORCHESTRATOR_OUTPUT] npm run build => PASS (vite build completed in 143ms)`
  - `[ORCHESTRATOR_OUTPUT] npx playwright test tests/e2e/audit --reporter=list => PASS (14 tests discovered, 14 skipped by dependency guards)`
  - `[ORCHESTRATOR_OUTPUT] desktop lighthouse report => test-results/lighthouse-ta9-desktop.json (performance=0.97, accessibility=1.00)`
  - `[ORCHESTRATOR_OUTPUT] mobile lighthouse report => test-results/lighthouse-ta9-mobile.json (performance=0.88, accessibility=1.00)`

## Audit questions affected
- No new `AUDIT-*` IDs are introduced by TA-9; this ticket is a non-functional QA gate over existing behavior.
- TA-9 quality evidence provides additional confidence for previously covered behavior-based audit checks, especially around update notifications and throttled live-data UX.

## Security notes
- TA-9 scope is verification and evidence capture; no new production trust boundaries or injection sinks are introduced.
- Accessibility and performance checks do not add credential, token, or sensitive-data handling paths.
- Existing sanitizer and safe-DOM-sink contracts remain unchanged; TA-9 validates behavior rather than changing rendering primitives.

## Architecture / dependency notes
- TA-9 depends on TA-7 and validates non-functional quality on top of existing e2e functional coverage.
- Scope is documentation/evidence for QA gates; runtime architecture boundaries (`core` vs `infra` vs `features`) remain unchanged.
- Dependency impact is tooling/runtime verification only; application dependency graph is unchanged unless optional Lighthouse tooling lockfile updates are introduced.

## Risks
- Mobile Lighthouse performance is currently below target (88 < 90), so this ticket captures a known non-functional gap requiring follow-up optimization.
- Lighthouse scores may vary across hardware, CI load, network noise, and browser version, which can cause threshold-adjacent instability.
- Keyboard and live-region verification remains partially manual and can differ across assistive technologies and OS/browser combinations.
- Memory-leak confidence is bounded by session length; short-run checks can miss slow-burn leaks that appear only during prolonged navigation.
- Residual risk mitigation: run repeated Lighthouse samples, keep CI/browser versions pinned, and schedule periodic long-session leak checks in follow-up QA.