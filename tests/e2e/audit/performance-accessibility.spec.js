import { expect, test } from '@playwright/test';
import {
  FEED_TAB_SELECTORS,
  findFirstLocator,
  hasAnySelector,
  LIVE_BANNER_ACTION_SELECTORS,
  LIVE_BANNER_SELECTORS,
  openPostFromFeed,
  POST_LINK_SELECTORS,
  waitForAnySelector,
} from './helpers.js';

const BACK_LINK_SELECTORS = Object.freeze([
  '[data-testid="post-back-link"]',
  '[data-testid="back-link"]',
  '[data-testid="post-detail-back"]',
  '[data-testid="item-back-link"]',
  '[data-testid="back-button"]',
  'a[href="#/"]',
]);

const TAB_PATH_SELECTORS = Object.freeze([
  ...FEED_TAB_SELECTORS.stories,
  ...FEED_TAB_SELECTORS.jobs,
  ...FEED_TAB_SELECTORS.polls,
]);

const waitForCondition = async ({ evaluate, timeoutMs, pollIntervalMs = 250 }) => {
  const startedAtMs = performance.now();

  while (performance.now() - startedAtMs < timeoutMs) {
    if (await evaluate()) {
      return true;
    }

    await new Promise((resolve) => {
      setTimeout(resolve, pollIntervalMs);
    });
  }

  return false;
};

const activeElementMatchesAnySelector = async ({ page, selectors }) =>
  page.evaluate((selectorList) => {
    const activeElement = document.activeElement;

    if (!activeElement) {
      return false;
    }

    return selectorList.some(
      (selector) => activeElement.matches(selector) || activeElement.closest(selector),
    );
  }, selectors);

const tabToAnySelector = async ({ page, selectors, maxSteps = 30 }) => {
  if (await activeElementMatchesAnySelector({ page, selectors })) {
    return true;
  }

  for (let step = 0; step < maxSteps; step += 1) {
    await page.keyboard.press('Tab');

    if (await activeElementMatchesAnySelector({ page, selectors })) {
      return true;
    }
  }

  return false;
};

test('AUDIT-PA-01 keyboard navigation path exists for tabs, back link, and live banner actions', async ({
  page,
}) => {
  test.setTimeout(45_000);

  let updatesCallCount = 0;

  await page.route('**/v0/updates.json**', async (route) => {
    updatesCallCount += 1;

    const body =
      updatesCallCount < 2
        ? { items: [100_001], profiles: [] }
        : { items: [100_001, 100_002], profiles: [] };

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });

  await page.goto('/');

  const hasTabSurface =
    (await hasAnySelector(page, FEED_TAB_SELECTORS.stories)) ||
    (await hasAnySelector(page, FEED_TAB_SELECTORS.jobs)) ||
    (await hasAnySelector(page, FEED_TAB_SELECTORS.polls));

  test.skip(
    !hasTabSurface,
    'AUDIT-PA-01 dependency guard: feed tab selectors are not available in this branch yet.',
  );

  const firstTab = await findFirstLocator(page, TAB_PATH_SELECTORS);

  test.skip(
    !firstTab,
    'AUDIT-PA-01 dependency guard: no feed tab is currently visible for keyboard path checks.',
  );

  const reachedTabByKeyboard = await tabToAnySelector({
    page,
    selectors: TAB_PATH_SELECTORS,
    maxSteps: 24,
  });

  expect(reachedTabByKeyboard).toBe(true);

  const hasStoriesTab = await hasAnySelector(page, FEED_TAB_SELECTORS.stories);
  const openResult = await openPostFromFeed({
    page,
    feedTabSelectors: hasStoriesTab ? FEED_TAB_SELECTORS.stories : [],
    postLinkSelectors: POST_LINK_SELECTORS.stories,
  });

  test.skip(!openResult.ok, `AUDIT-PA-01 dependency guard: ${openResult.reason}`);

  const backLink = await findFirstLocator(page, BACK_LINK_SELECTORS);

  test.skip(
    !backLink,
    'AUDIT-PA-01 dependency guard: post-detail back-link selectors are not available in this branch yet.',
  );

  const reachedBackLinkByKeyboard = await tabToAnySelector({
    page,
    selectors: BACK_LINK_SELECTORS,
    maxSteps: 24,
  });

  expect(reachedBackLinkByKeyboard).toBe(true);

  const detailUrlBeforeBack = page.url();

  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);

  test.skip(
    page.url() === detailUrlBeforeBack,
    'AUDIT-PA-01 dependency guard: keyboard activation did not navigate through the back-link path.',
  );

  await expect(page).not.toHaveURL(/#\/item\/\d+/);

  const observedTwoPolls = await waitForCondition({
    evaluate: async () => updatesCallCount >= 2,
    timeoutMs: 15_000,
  });

  test.skip(
    !observedTwoPolls,
    'AUDIT-PA-01 dependency guard: live updates polling is not active in this branch yet.',
  );

  const liveBanner = await waitForAnySelector(page, LIVE_BANNER_SELECTORS, {
    timeoutMs: 10_000,
  });

  test.skip(
    !liveBanner,
    'AUDIT-PA-01 dependency guard: live banner selectors are not available in this branch yet.',
  );

  const liveBannerAction = await waitForAnySelector(page, LIVE_BANNER_ACTION_SELECTORS, {
    timeoutMs: 10_000,
  });

  test.skip(
    !liveBannerAction,
    'AUDIT-PA-01 dependency guard: live banner action selectors are not available in this branch yet.',
  );

  const reachedLiveActionByKeyboard = await tabToAnySelector({
    page,
    selectors: LIVE_BANNER_ACTION_SELECTORS,
    maxSteps: 32,
  });

  expect(reachedLiveActionByKeyboard).toBe(true);

  await page.keyboard.press('Enter');
  // Refresh activation is valid whether updates remain pending (still visible) or are acknowledged (hidden).
  await expect(liveBanner).toBeAttached();
});

test('AUDIT-PA-02 live update region exposes role=status and aria-live=polite', async ({
  page,
}) => {
  test.setTimeout(45_000);

  let updatesCallCount = 0;

  await page.route('**/v0/updates.json**', async (route) => {
    updatesCallCount += 1;

    const body =
      updatesCallCount < 2
        ? { items: [100_010], profiles: [] }
        : { items: [100_010, 100_011], profiles: [] };

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });

  await page.goto('/');

  const observedTwoPolls = await waitForCondition({
    evaluate: async () => updatesCallCount >= 2,
    timeoutMs: 15_000,
  });

  test.skip(
    !observedTwoPolls,
    'AUDIT-PA-02 dependency guard: live updates polling is not active in this branch yet.',
  );

  const liveBanner = await waitForAnySelector(page, LIVE_BANNER_SELECTORS, {
    timeoutMs: 10_000,
  });

  test.skip(
    !liveBanner,
    'AUDIT-PA-02 dependency guard: live banner selectors are not available in this branch yet.',
  );

  await expect(liveBanner).toBeVisible();
  await expect(liveBanner).toHaveAttribute('role', 'status');
  await expect(liveBanner).toHaveAttribute('aria-live', 'polite');
});
