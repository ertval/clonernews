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
- Integrated `src/infra/hn-api-adapter.js` with the concrete `src/infra/cache-adapter.js` by default so TA-1 now uses the real Track C cache implementation.
- Hardened `src/infra/cache-adapter.js` with TTL normalization, an immutable public API, and consistent freshness checks for `get` and `has`.
- Preserved the TA-1 adapter API surface (`getItem`, `getFeedIds`, `getUpdates`) and its strict `Result` contract while keeping cache-first item reads.
- Updated the docs surface to match the merged work by refreshing `README.md`, `docs/tickets.md`, and the PR message set.
- Applied repository-wide Biome formatting fixes so the workspace check is green again without changing behavior.
- Kept infra unit coverage for both adapter behavior and cache semantics in `tests/unit/infra/hn-api-adapter.test.js` and `tests/unit/infra/cache-adapter.test.js`.

## Why
- TA-1 and TC-1 are now complete together, so the HN adapter should exercise the actual cache layer rather than a temporary fallback.
- Centralizing fetch, validation, and cache integration keeps the transport boundary and error model consistent for later use-cases.
- Keeping the docs in sync with the codebase makes the merged state easier to review and reduces confusion for the next ticket owner.
- The implementation continues to follow the constraints in AGENTS.md and the agentic workflow guide.

## Tests
- `npm run check` passed after repository-wide Biome formatting fixes.
- `npm test` passed (7 files, 25 tests).
- `npm run build` passed.
- `npx playwright test` found no Playwright specs yet in this phase (non-blocking for this PR).

## Audit questions affected
- No direct user-visible audit question behavior changes in this infra-only integration.
- Indirectly supports stable behavior for `AUDIT-G-05` through cache-backed request discipline.

## Security notes
- API responses are treated as untrusted and validated before returning to callers.
- All adapter fetches use bounded request lifetimes with `AbortController`.
- No DOM sinks, sanitizer bypasses, or credential/token handling were added.

## Architecture / dependency notes
- Layer boundaries remain intact: `src/infra/` contains I/O logic only and no DOM references.
- No new dependencies were introduced.
- No lockfile changes were introduced.
- The formatting pass was limited to code style and did not alter the adapter contract or the documented workflow boundaries.

## Risks
- Strict schema validation may reject edge-case payloads if HN fields vary unexpectedly.
- Cache TTL defaults to 60 seconds and may need tuning when live polling features are wired.
- Mitigation: infra unit coverage now covers both the adapter and cache paths, with Track A integration tests still planned in TA-5.
