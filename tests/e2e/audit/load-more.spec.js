import { expect, test } from '@playwright/test';
import {
  createJsErrorCollector,
  createRequestTracker,
  duplicateValues,
  FEED_ITEM_SELECTORS,
  findFirstLocator,
  LOAD_MORE_SELECTORS,
  LOAD_MORE_SENTINEL_SELECTORS,
  waitForAnySelector,
} from './helpers.js';

const FEED_ITEM_QUERY = FEED_ITEM_SELECTORS.join(', ');
const LOAD_MORE_EFFECT_TIMEOUT_MS = 10_000;
const NETWORK_WAIT_TIMEOUT_MS = 4_000;
const NETWORK_POLL_INTERVAL_MS = 200;
const ITEM_ENDPOINT_PATTERN = /\/v0\/item\/\d+\.json$/;
const FEED_ENDPOINT_PATTERN =
  /\/v0\/(topstories|newstories|askstories|showstories|jobstories)\.json$/;
const TRACKED_ENDPOINT_PATTERN =
  /\/v0\/(topstories|newstories|askstories|showstories|jobstories|item\/\d+)\.json$/;

const waitForLoadMoreEffect = async ({
  page,
  feedItems,
  baselineCount,
  requestTracker,
  baselineRequestCount,
}) => {
  const startedAtMs = performance.now();
  let sawCountIncrease = false;
  let sawNetworkActivity = false;

  while (performance.now() - startedAtMs < LOAD_MORE_EFFECT_TIMEOUT_MS) {
    const currentCount = await feedItems.count();
    const hasNewTrackedRequests = requestTracker.entries.length > baselineRequestCount;

    sawCountIncrease = sawCountIncrease || currentCount > baselineCount;
    sawNetworkActivity = sawNetworkActivity || hasNewTrackedRequests;

    if (sawCountIncrease && sawNetworkActivity) {
      return true;
    }

    await page.waitForTimeout(NETWORK_POLL_INTERVAL_MS);
  }

  return false;
};

test('AUDIT-F-04 load more posts without errors and without request spamming', async ({ page }) => {
  await page.goto('/clonernews/');
  const jsErrorCollector = createJsErrorCollector(page);
  const requestTracker = createRequestTracker(page, (request) =>
    TRACKED_ENDPOINT_PATTERN.test(new URL(request.url()).pathname),
  );

  try {
    await waitForAnySelector(page, FEED_ITEM_SELECTORS, { timeoutMs: 10_000 });

    const feedItems = page.locator(FEED_ITEM_QUERY);
    const baselineCount = await feedItems.count();
    expect(baselineCount).toBeGreaterThan(0);

    const loadMoreButton = await findFirstLocator(page, LOAD_MORE_SELECTORS);
    const loadMoreSentinel = await findFirstLocator(page, LOAD_MORE_SENTINEL_SELECTORS, {
      visible: false,
    });
    expect(Boolean(loadMoreButton || loadMoreSentinel)).toBe(true);

    const baselineRequestCount = requestTracker.entries.length;

    if (loadMoreButton) {
      await loadMoreButton.click();
    } else {
      // Re-arm the observer by moving away from the sentinel before scrolling it back into view.
      await page.evaluate(() => {
        window.scrollTo({ top: 0, behavior: 'instant' });
      });
      await page.waitForTimeout(150);
      await loadMoreSentinel.scrollIntoViewIfNeeded();
    }

    const didObserveLoadMoreEffect = await waitForLoadMoreEffect({
      page,
      feedItems,
      baselineCount,
      requestTracker,
      baselineRequestCount,
    });
    expect(didObserveLoadMoreEffect).toBe(true);

    await page.waitForTimeout(NETWORK_WAIT_TIMEOUT_MS);

    const afterCount = await feedItems.count();
    expect(afterCount).toBeGreaterThan(baselineCount);

    const deltaEntries = requestTracker.entries.slice(baselineRequestCount);
    const itemRequestPaths = deltaEntries
      .map((entry) => new URL(entry.url).pathname)
      .filter((pathname) => ITEM_ENDPOINT_PATTERN.test(pathname));
    expect(itemRequestPaths.length).toBeGreaterThanOrEqual(1);

    const feedRequestPaths = deltaEntries
      .map((entry) => new URL(entry.url).pathname)
      .filter((pathname) => FEED_ENDPOINT_PATTERN.test(pathname));

    const duplicateItemRequests = duplicateValues(itemRequestPaths);
    const renderedItemIds = await page
      .locator('[data-testid="feed-item"][data-item-id]')
      .evaluateAll((elements) =>
        elements
          .map((element) => element.getAttribute('data-item-id'))
          .filter((value) => value !== null),
      );
    const duplicateRenderedItemIds = duplicateValues(renderedItemIds);

    expect(duplicateItemRequests).toEqual([]);
    expect(feedRequestPaths.length).toBeLessThanOrEqual(1);
    expect(duplicateRenderedItemIds).toEqual([]);
    expect(jsErrorCollector.getErrors()).toEqual([]);
  } finally {
    requestTracker.stop();
    jsErrorCollector.stop();
  }
});
