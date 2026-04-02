# TC-4 PR Audit Report

Date: 2026-04-02

## Scope Reviewed
- Branch: ekaramet/TC-4-audit
- Ticket: TC-4
- Track: C
- Base comparison: main...HEAD (policy base resolved to origin/main)
- Files changed: 7

## Commands Executed
- npm run ci:quality
- npm run ci:policy

## Verification Results
- npm run ci:quality: FAIL
  - Notes: Biome check failed before downstream steps; log reports "Found 18 errors" and "Some errors were emitted while running checks."
- npm run ci:policy: FAIL
  - Notes: validate-pr-template failed ticket scope enforcement for TC-4 with out-of-scope files: tests/unit/features/comments-tree.view.test.js, tests/unit/features/post-detail.view.test.js, tests/unit/scripts/validate-pr-template.test.js.

## Boolean Check Results
- Ticket identified from branch/commits: true
- Track identified: true
- Track scope only within assigned ownership: false
- Required ci:quality command passed: false
- Required ci:policy command passed: false
- Core strictness check (no document/window/fetch in src/core): true
- Infra strictness check (no document/window in src/infra): true
- Legacy traps present (var/require/Date): false
- Unsafe DOM sinks present (innerHTML/outerHTML/insertAdjacentHTML): false
- Sanitization policy satisfied where HTML is rendered: true
- API discipline for new fetch calls (AbortController, cache, throttle): n/a
- Audit matrix mapping resolved for ticket: true
- Track A mapped e2e test present OR Track B/C data-testid support present: true
- PR template criteria addressed in PR body/commit log: false
- docs/tickets.md updated with [x] completion when applicable: false

## Findings (By Severity)
### Critical
1. Required quality gate failed. `npm run ci:quality` exits non-zero due formatter/lint issues (18 errors), so merge readiness is blocked by policy.
2. Required policy gate failed. `npm run ci:policy` exits non-zero due track-scope violation for TC-4; failing paths are out-of-scope tests.

### High
1. Track ownership pollution in this PR scope: TC-4 (Track C) includes changes under tests/ that are outside declared TC ownership and are explicitly rejected by the policy validator.

### Medium
1. TC-4 DoD alignment risk: the implementation stores parent linkage as hidden attributes (`data-parent-id`) but does not visibly present parent reference text in the rendered comment UI, which may under-satisfy the "present the right parent post" audit intent.
2. TC-4 ordering requirement risk: comment rendering preserves incoming order and does not perform local per-depth time sort in the view, relying on upstream ordering guarantees.

### Low
1. PR template evidence is missing in this audit context (no PR body source), so required checklist/section completion cannot be verified.
2. Ticket completion tracking is stale: `docs/tickets.md` still lists TC-4 as unchecked.

## Final Determination
## RED Verdict

**🔴 RED: Not ready for merge.**

### Required Fixes Before Merge (only if RED)
- Fix all `npm run ci:quality` failures (format/lint/import ordering) until the command exits 0.
- Remove or split out out-of-scope test-file changes from this TC-4 branch, or re-scope with an allowed track/ticket so `npm run ci:policy` passes.
- Provide PR template completion evidence (PR body or equivalent source) with all required sections and checked items.
- Update `docs/tickets.md` status for TC-4 when the ticket is actually complete.
- Clarify or implement explicit parent-post presentation in comment UI if strict TC-4 DoD interpretation is required.
- Clarify or implement per-depth newest-first sorting responsibility at the view layer if strict TC-4 DoD interpretation is required.
