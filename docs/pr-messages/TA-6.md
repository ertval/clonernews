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
- Added `docs/audit-traceability-matrix.md` to map each `######` audit question in `docs/audit.md` to a unique audit ID and traceability metadata.
- Added `tests/e2e/audit/audit-question-map.js` exporting the complete audit-question mapping used by e2e coverage.
- Assigned the full ID set for audit traceability: `AUDIT-F-01` through `AUDIT-F-05`, `AUDIT-G-01` through `AUDIT-G-05`, and `AUDIT-B-01` through `AUDIT-B-02`.
- Linked each audit ID to implementing ticket ownership and planned e2e spec coverage to unblock TA-7 and TA-8 verification work.

## Why
- TA-6 requires a single canonical mapping between audit prompts, implementation tickets, and test artifacts.
- Explicit traceability prevents audit gaps and duplicate-ID drift as follow-on Track A and feature tickets land.
- This matrix is the bridge used by QA and PR reviews to verify that every audit question has test coverage ownership.

## Tests
- `npm run ci:quality` passed.
- `npm run ci:policy -- --file docs/pr-messages/TA-6.md` passed.
- `npm run check` passed.
- `npm test` passed.
- `npm test -- tests/e2e/audit` is not executable yet because TA-7/TA-8 e2e specs are not added in this branch.
- `node --input-type=module -e "import('./tests/e2e/audit/audit-question-map.js').then((mod) => { const map = mod.default ?? mod.AUDIT_QUESTION_MAP ?? []; const ids = map.map((entry) => entry.id); const unique = new Set(ids); if (ids.length !== unique.size) { throw new Error('Duplicate audit IDs found'); } console.log('audit IDs', ids.length, 'unique', unique.size); })"` passed with output: `audit IDs 12 unique 12`.

## Audit questions affected
- `AUDIT-F-01`, `AUDIT-F-02`, `AUDIT-F-03`, `AUDIT-F-04`, `AUDIT-F-05`
- `AUDIT-G-01`, `AUDIT-G-02`, `AUDIT-G-03`, `AUDIT-G-04`, `AUDIT-G-05`
- `AUDIT-B-01`, `AUDIT-B-02`
- Scope note: TA-6 is traceability-only and does not change end-user runtime behavior.

## Security notes
- No new DOM sinks, script execution paths, or HTML insertion behavior were introduced by this ticket.
- No credentials, sessions, tokens, or secret material were added or modified.
- Mapping artifacts are static data for audit governance and test traceability.

## Architecture / dependency notes
- Changes are limited to docs and audit-test metadata artifacts; no runtime feature modules were modified.
- Core and infra layer boundaries are unaffected by TA-6 scope.
- No new dependencies were introduced.
- Lockfile impact should be none for this ticket.

## Risks
- The matrix can drift if `docs/audit.md` question text changes without synchronized updates to both TA-6 artifacts.
- Future ticket/spec renames can stale the mapping unless traceability is maintained in the same PR.
- If consumers expect a different export shape from `audit-question-map.js`, integration checks may fail until normalized.