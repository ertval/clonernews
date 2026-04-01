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
- Added executable Playwright audit specs for TC-3 story/job detail flows in `tests/e2e/audit/stories.spec.js` and `tests/e2e/audit/jobs.spec.js`.
- Updated Playwright runtime config to use a deterministic local web server and base URL in `playwright.config.js`.
- Updated `test:e2e` script in `package.json` to run real tests (removed zero-test pass masking).
- Added Playwright browser install step in `.gitea/workflows/ci.yml` to reduce CI runner drift.
- Reduced AGENTS DOM-contract drift by moving app-shell direct DOM writes behind shared helpers in `src/shared/dom-helpers.js` and `src/main.js`.
- Removed `innerHTML` use in `tests/unit/main.test.js` test setup.
- Resolved workflow contradiction by unignoring `docs/pr-messages/` in `.gitignore`.
- Updated `docs/agentic-workflow-guide.md` to align claimed gate behavior with actual enforced checks and clarified that the quick template is not sufficient by itself.
- Updated ticket tracker status for TA-6 to done in `docs/tickets.md`.

## Why
- Ensure TC-3 audit coverage is real and executable, not mapped-only.
- Keep quality/policy gates green while removing policy and documentation contradictions.
- Align repository implementation with AGENTS/workflow constraints where practical and verifiable.

## Tests
- `npm run check`
- `npm run test`
- `npm run test:e2e`
- `npm run ci:quality`
- `npm run ci:policy -- --file docs/pr-messages/hotfix-tc-3.md`

## Audit questions affected
- `AUDIT-F-01`: Story post opens without errors (implemented + passing e2e).
- `AUDIT-F-02`: Job post opens without errors (implemented + passing e2e).

## Security notes
- No unsafe HTML sinks were introduced in production code.
- Post detail sanitization remains DOMPurify-based before insertion.
- Link protocol restrictions remain enforced for post-detail outbound URLs.

## Architecture / dependency notes
- No new npm dependencies were added.
- Core and infra boundaries remain unchanged and policy checks still pass.
- App shell now delegates direct DOM writes to shared helpers, reducing AGENTS contract drift.

## Risks
- E2E runtime increases slightly due deterministic server boot and browser setup.
- Remaining open tickets (TA-7+, TB-2+, TC-4+) still represent planned but unimplemented scope outside this hotfix.


Now the policy gate requires a pr-message file to work. But this is very inconvinent. Some dev dont save the messages in the folder but directly send them in gitea. Can we make the automated checks not require this doc. Can we just check the current branch commits, and associate them with a ticket from the ticket list and then run all the checks we need on those files based the ticket req together with the gener CI gate req.
Also update the template to include all test comands clearly to be run!
