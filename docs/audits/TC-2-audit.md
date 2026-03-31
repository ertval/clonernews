# TC-2 PR Audit Report

Date: 2026-03-31

## Scope Reviewed

- TC-2 throttle utility implementation in src/infra/throttle.js.
- TC-2 unit tests in tests/unit/infra/throttle.test.js.
- Ticket acceptance criteria in docs/implementation-plan.md.
- AGENTS.md and existing PR gate policy requirements.
- CI coverage and reproducibility for check/test/build gates.

## Commands Executed

- npm run check
- npm run ci:guards
- npm run test
- npm run test:e2e
- npm run build

## Verification Results

- npm run check: FAIL.
  - Biome reports 4 formatter violations in:
    - src/infra/cache-adapter.js
    - src/infra/hn-api-adapter.js
    - src/infra/throttle.js
    - tests/unit/infra/throttle.test.js
- npm run ci:guards: PASS.
- npm run test: PASS (8 test files, 30 tests).
- npm run test:e2e: PASS with no tests discovered (expected currently because tests/e2e only contains a placeholder).
- npm run build: PASS.

## Findings (By Severity)

1. Medium: Repository does not currently pass formatter gate.
   - Impact: Any CI workflow that enforces npm run check will fail until formatting is fixed.
   - Evidence: Biome output reports 4 formatter violations including TC-2 files.

2. Low: AGENTS.md explanatory-comment strictness is only partially met in TC-2 code.
   - Impact: Style/process non-compliance risk for review policy.
   - Evidence: src/infra/throttle.js has a file header but does not include single-line rationale comments for every non-trivial line.

3. Low: TC-2 PR checklist artifact is missing from docs/pr-messages.
   - Impact: Policy traceability/review readiness gap.
   - Evidence: docs/pr-messages currently had TA-1 only before this audit file was created.

## Correctness Verdict for TC-2 Implementation

- Functional behavior is correct for the documented acceptance criteria:
  - Exposes throttle(fn, ms) and debounce(fn, ms).
  - Throttle blocks calls inside the window and allows calls after window expiry.
  - Debounce executes only after inactivity and keeps only the latest call.
- Unit coverage exists and passes with fake timers (5 tests total in the TC-2 suite).

## CI Workflow Implemented in This Audit

Added a Gitea-compatible CI pipeline with full quality gates:

- .gitea/workflows/ci.yml
  - quality job:
    - npm ci --ignore-scripts
    - npm run check
    - npm run ci:guards
    - npm run test
    - npm run test:e2e
    - npm run build
  - policy-gate job (pull requests):
    - PR template checklist/section validation
    - architecture boundary enforcement for src/core and src/infra

Supporting updates:

- playwright.config.js
  - Restricts Playwright discovery to tests/e2e/**/*.spec.js so Vitest unit tests are not misclassified.
- package.json
  - Added scripts: test:e2e, ci:guards, ci.
- scripts/ci-guards.mjs
  - Adds AGENTS-aligned guard checks for forbidden legacy patterns (var, Date legacy API, require()).

## Overall Audit Outcome

- TC-2 functionality: VERIFIED.
- Local quality gates: PARTIAL (formatter gate failing).
- CI implementation: COMPLETED with policy and quality checks.
- Merge readiness: CONDITIONAL on formatting cleanup for the 4 Biome violations.
