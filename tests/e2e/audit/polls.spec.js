import { expect, test } from '@playwright/test';
import {
  createJsErrorCollector,
  FEED_TAB_SELECTORS,
  openPostFromFeed,
  POST_LINK_SELECTORS,
} from './helpers.js';

test('AUDIT-F-03 poll post opens without any errors', async ({ page }) => {
  const jsErrorCollector = createJsErrorCollector(page);

  try {
    await page.goto('/');

    const openResult = await openPostFromFeed({
      page,
      feedTabSelectors: FEED_TAB_SELECTORS.polls,
      postLinkSelectors: POST_LINK_SELECTORS.polls,
    });

    test.skip(!openResult.ok, `AUDIT-F-03 dependency guard: ${openResult.reason}`);

    expect(jsErrorCollector.getErrors()).toEqual([]);
  } finally {
    jsErrorCollector.stop();
  }
});
