# TA-9 Performance and Accessibility QA

## Artifact Metadata

| Field | Value |
|---|---|
| Ticket | TA-9 |
| Repository | clonernews |
| Depends on | TA-7 |
| Target date | 2026-03-28 |
| Owner | Dev 1 |
| Scope | Production-build performance and accessibility verification |

## Success Targets

- Lighthouse Performance score >= 90.
- Lighthouse Accessibility score >= 90.
- Keyboard flow verified for tabs, infinite-scroll sentinel behavior, back link, and live banner interaction.
- Live region verified as role=status with aria-live=polite.
- No memory-leak signals during route transitions and repeated interaction loops.

## Status Values

Use one of these values for every check and evidence row:

- PASS: Requirement verified and measured.
- FAIL: Feature exists but does not meet target.
- BLOCKED: Dependency missing from Track B or Track C. This is not a failure.
- PENDING: Not executed yet.

## Dependency Blocker Policy (Track B/C)

If a required feature is absent, mark the check as BLOCKED and cite the dependency ticket directly:

- BLOCKED (Track B / TB-2): Feed tabs not available.
- BLOCKED (Track B / TB-3): Infinite-scroll sentinel or load-more control not available.
- BLOCKED (Track B / TB-4): App-shell routing/focus-restore behavior not available.
- BLOCKED (Track C / TC-3): Post-detail back link behavior not available.
- BLOCKED (Track C / TC-5): Live banner and live-region implementation not available.

Do not convert dependency blockers into FAIL until the owning Track B/C ticket is merged.

## Current Blocker Snapshot (Initialize and update each run)

| Area | Dependency | Current status | Evidence |
|---|---|---|---|
| Feed tabs keyboard traversal | Track B / TB-2 | BLOCKED | src/features/feed currently contains only .gitkeep |
| Infinite-scroll sentinel keyboard path | Track B / TB-3 | BLOCKED | src/features/feed currently contains only .gitkeep |
| Back link keyboard flow from item detail | Track C / TC-3 and Track B / TB-4 | BLOCKED | src/features/post-detail currently contains only .gitkeep |
| Live banner keyboard and live region | Track C / TC-5 | BLOCKED | src/features/live-banner currently contains only .gitkeep |

## Execution Runbook

Run these steps for each QA cycle and record outputs in the evidence table.

1. Install dependencies

```bash
npm ci
```

2. Build production bundle

```bash
npm run build
```

3. Start preview server

```bash
npm run preview -- --host 127.0.0.1 --port 4173
```

4. Lighthouse performance/accessibility capture

```bash
npx lighthouse http://127.0.0.1:4173/clonernews/ \
  --only-categories=performance,accessibility \
  --preset=desktop \
  --output=json \
  --output-path=./test-results/lighthouse-ta9-desktop.json \
  --chrome-flags="--headless=new"

npx lighthouse http://127.0.0.1:4173/clonernews/ \
  --only-categories=performance,accessibility \
  --form-factor=mobile \
  --screenEmulation.mobile=true \
  --output=json \
  --output-path=./test-results/lighthouse-ta9-mobile.json \
  --chrome-flags="--headless=new"
```

5. Optional e2e baseline to cross-check dependency guards

```bash
npx playwright test tests/e2e/audit --reporter=line
```

## Keyboard Navigation Checks

### KBD-1 Tabs

Goal: Verify keyboard-only tab activation for feed tabs and stable focus order.

Steps:

1. Load the root route (#/).
2. Use Tab and Shift+Tab to reach each visible feed tab.
3. Use Enter and Space on each tab.
4. Verify selected tab updates content and focus remains visible.

Expected result:

- Tabs are reachable in logical order.
- Enter/Space changes active feed.
- No focus trap or focus loss.

Blocker condition:

- If tabs are unavailable, mark BLOCKED (Track B / TB-2).

### KBD-2 Infinite-scroll sentinel

Goal: Verify keyboard users can trigger pagination behavior without mouse-only interaction.

Steps:

1. Navigate feed with keyboard only.
2. Reach load-more control or sentinel trigger path.
3. Trigger pagination using keyboard interaction (Enter/Space) or keyboard-driven scroll flow.
4. Verify next page loads once and focus remains predictable.

Expected result:

- Additional feed items load.
- No duplicate request bursts.
- Focus remains on an intentional element after load.

Blocker condition:

- If sentinel/load-more controls are unavailable, mark BLOCKED (Track B / TB-3).

### KBD-3 Back link

Goal: Verify keyboard return path from post detail to feed.

Steps:

1. Open an item detail route.
2. Use Tab to reach Back link/action.
3. Activate with Enter.
4. Verify return to feed route and sensible focus restoration.

Expected result:

- Route returns to feed.
- Focus lands on a stable feed anchor (active tab, heading, or prior item).
- No keyboard dead-end.

Blocker condition:

- If detail route/back link is unavailable, mark BLOCKED (Track C / TC-3).
- If route-change/focus restore is unavailable, mark BLOCKED (Track B / TB-4).

### KBD-4 Live banner

Goal: Verify live-banner refresh action is keyboard reachable and operable.

Steps:

1. Wait for live-update state where banner appears.
2. Tab to banner or banner action control.
3. Activate with Enter/Space.
4. Verify refresh behavior and stable focus after update.

Expected result:

- Banner is reachable by keyboard.
- Action executes refresh/update flow.
- Focus remains visible and logical.

Blocker condition:

- If live-banner feature is unavailable, mark BLOCKED (Track C / TC-5).

## Live Region Verification

### LR-1 role=status and aria-live=polite

Goal: Ensure update announcements are accessible and non-disruptive.

Steps:

1. Trigger or wait for a live update.
2. Inspect banner container in DevTools accessibility tree.
3. Confirm role=status.
4. Confirm aria-live=polite.
5. Optionally validate spoken announcement with a screen reader.

Expected result:

- Live region exists while banner is active.
- role=status and aria-live=polite are present and correct.

Blocker condition:

- If live banner is not implemented, mark BLOCKED (Track C / TC-5).

## Memory-Leak Checklist

Run all three checks and capture measured values in evidence.

### ML-1 IntersectionObserver disconnect

- Confirm observer disconnects when pagination ends or feature unmounts.
- Verify no observer callbacks continue after route change away from feed.
- Verify no detached nodes tied to old sentinel/list remain retained.

### ML-2 Signal cleanup

- Confirm subscriptions/effects are disposed on feature unmount.
- Repeat route swap loop (feed -> item -> feed) at least 10 times.
- Verify listener/subscriber count does not grow across loops.

### ML-3 AbortController route-change cancel

- Start a slow request for route-bound data.
- Navigate away before completion.
- Verify request is canceled and stale response does not render.
- Verify no unresolved request remains after route stabilization.

## Evidence Table (Command outputs and measured values)

Update one row per execution. Keep raw output excerpts short and measurable values explicit.

| Evidence ID | Date (UTC) | Check | Command or procedure | Output excerpt | Measured values | Target | Status | Blocker reference | Owner |
|---|---|---|---|---|---|---|---|---|---|
| E-LH-01 | 2026-03-28 | Lighthouse Performance | npx lighthouse http://127.0.0.1:4173/clonernews/ --only-categories=performance,accessibility --preset=desktop --output=json --output-path=./test-results/lighthouse-ta9-desktop.json --chrome-flags="--headless=new" | categories.performance.score=0.97 (desktop), categories.performance.score=0.88 (mobile) | DesktopPerformance=97, MobilePerformance=88 | >= 90 | FAIL | Mobile run below target in current baseline | Dev 1 |
| E-LH-02 | 2026-03-28 | Lighthouse Accessibility | desktop + mobile commands above | categories.accessibility.score=1.00 on desktop and mobile | DesktopAccessibility=100, MobileAccessibility=100 | >= 90 | PASS |  | Dev 1 |
| E-KBD-01 | 2026-03-28 | KBD-1 Tabs | npx playwright test tests/e2e/audit/performance-accessibility.spec.js --reporter=list | AUDIT-PA-01 skipped by dependency guard for feed-tab selectors | ReachableTabs=not-measurable, ActivationKeys=not-measurable | All core tabs keyboard-operable | BLOCKED | Track B / TB-2 | Dev 1 |
| E-KBD-02 | 2026-03-28 | KBD-2 Sentinel path | npx playwright test tests/e2e/audit/performance-accessibility.spec.js --reporter=list | AUDIT-PA-01 skipped by dependency guard before sentinel path assertion | ItemCountBefore=not-measurable, ItemCountAfter=not-measurable | ItemCountAfter > ItemCountBefore | BLOCKED | Track B / TB-3 | Dev 1 |
| E-KBD-03 | 2026-03-28 | KBD-3 Back link | npx playwright test tests/e2e/audit/performance-accessibility.spec.js --reporter=list | AUDIT-PA-01 skipped by dependency guard before back-link assertion | RouteAfter=not-measurable, FocusAnchor=not-measurable | Returns to feed with visible focus | BLOCKED | Track C / TC-3 and Track B / TB-4 | Dev 1 |
| E-KBD-04 | 2026-03-28 | KBD-4 Live banner | npx playwright test tests/e2e/audit/performance-accessibility.spec.js --reporter=list | AUDIT-PA-01 skipped by dependency guard before live-banner assertion | BannerReachable=not-measurable, RefreshTriggered=not-measurable | Banner action keyboard-operable | BLOCKED | Track C / TC-5 | Dev 1 |
| E-LR-01 | 2026-03-28 | LR-1 Live region | npx playwright test tests/e2e/audit/performance-accessibility.spec.js --reporter=list | AUDIT-PA-02 skipped by dependency guard for live-banner selectors | role=not-measurable, aria-live=not-measurable | role=status and aria-live=polite | BLOCKED | Track C / TC-5 | Dev 1 |
| E-ML-01 | 2026-03-28 | ML-1 Observer cleanup | Planned follow-up after sentinel implementation | Feed sentinel behavior is not implemented in current branch | DetachedNodes=not-measurable, ObserverCallbacksAfterUnmount=not-measurable | DetachedNodes stable; no post-unmount callbacks | BLOCKED | Track B / TB-3 | Dev 1 |
| E-ML-02 | 2026-03-28 | ML-2 Signal cleanup | Planned follow-up after route and banner implementation | Route-change focus and live-banner loops are not implemented in current branch | SubscribersStart=not-measurable, SubscribersEnd=not-measurable | SubscribersEnd <= SubscribersStart + tolerated baseline | BLOCKED | Track B / TB-4 and Track C / TC-5 | Dev 1 |
| E-ML-03 | 2026-03-28 | ML-3 Abort cancel | Planned follow-up after route-bound detail flows are available | Detail-route abort validation is not measurable with current Track B/C gaps | AbortedRequests=not-measurable, StaleRenders=not-measurable | AbortedRequests >= 1 and StaleRenders=0 | BLOCKED | Track B / TB-4 and Track C / TC-3 | Dev 1 |

## Ongoing Update Log

| Date (UTC) | Change summary | Updated by |
|---|---|---|
| 2026-03-28 | Created TA-9 QA artifact template, initialized blocker snapshot, and added evidence capture structure. | Dev 1 |
| 2026-03-28 | Captured Lighthouse desktop/mobile evidence and recorded measured scores; desktop passed while mobile performance is below target. | Dev 1 |
| 2026-03-28 | Executed TA-9 Playwright checks and marked keyboard/live-region/memory checks as BLOCKED by Track B/C dependencies. | Dev 1 |
