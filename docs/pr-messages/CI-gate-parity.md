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
- Added local CI parity scripts so all workflow checks can be run on demand:
  - `npm run ci:quality` for Biome, AGENTS guards, unit tests, e2e checks, and production build.
  - `npm run ci:policy -- --file docs/pr-messages/<name>.md` for PR template validation and architecture boundary checks.
  - `npm run ci:all -- --file docs/pr-messages/<name>.md` for the full combined gate.
- Added reusable scripts:
  - `scripts/validate-pr-template.mjs`
  - `scripts/enforce-architecture-boundaries.mjs`
- Updated workflows to call the consolidated script-based gates.
- Updated PR process docs and template to require these local checks and PR-body traceability under `docs/pr-messages/`.

## Why
- Prevent drift between workflow behavior and local developer checks.
- Make policy-gate checks executable at any time before opening or updating a PR.
- Improve review readiness by enforcing a repeatable, documented PR preparation flow.

## Tests
- `npm run ci:quality` passed.
- `npm run ci:policy -- --file docs/pr-messages/CI-gate-parity.md` passed.
- `npm run ci:all -- --file docs/pr-messages/CI-gate-parity.md` passed.

## Audit questions affected
- No direct audit behavior changes (process and CI tooling update only).

## Security notes
- No runtime trust boundary changes in application features.
- Architecture boundary enforcement is now runnable locally and in workflow jobs from shared scripts.

## Architecture / dependency notes
- No new dependencies added.
- Layer-boundary checks remain unchanged semantically; they are now centralized in script form.
- CI quality checks remain unchanged semantically; they are now exposed via dedicated npm scripts.

## Risks
- `.github/workflows/policy-gate.yml` now uses `actions/checkout@v4`; this is GitHub-specific but isolated to GitHub workflow execution.
- If future template text changes are made without updating `scripts/validate-pr-template.mjs`, policy validation can fail until the labels are synchronized.
