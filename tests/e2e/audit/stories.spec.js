/*
 * Purpose: Verify AUDIT-F-01 by ensuring story detail pages open without runtime errors.
 * Public API: Playwright test consumed by `npm run test:e2e`.
 * Constraints: Uses deterministic network mocking for Hacker News API responses.
 */

import { expect, test } from '@playwright/test';

const STORY_ID = 12001;

const STORY_PAYLOAD = Object.freeze({
  id: STORY_ID,
  type: 'story',
  title: 'Launch Story',
  by: 'story-author',
  url: 'https://example.com/story',
  text: '<p>Story body</p>',
});

// Capturing browser-side failures makes the audit assertion explicit instead of relying on implicit test crashes.
const trackBrowserErrors = (page) => {
  const pageErrors = [];
  const consoleErrors = [];

  // Pageerror captures uncaught exceptions thrown by app code during hydration and rendering.
  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });

  // Console error capture protects against silent runtime failures that do not throw globally.
  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });

  return {
    pageErrors,
    consoleErrors,
  };
};

// Route mocking keeps the test deterministic and avoids dependencies on the live HN API.
const mockItem = async (page, itemId, payload) => {
  await page.route(`**/v0/item/${itemId}.json`, async (route) => {
    await route.fulfill({
      status: 200,
      headers: {
        'content-type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify(payload),
    });
  });
};

test('AUDIT-F-01 story post opens without JavaScript errors', async ({ page }) => {
  const { pageErrors, consoleErrors } = trackBrowserErrors(page);

  await mockItem(page, STORY_ID, STORY_PAYLOAD);
  await page.goto(`/#/item/${STORY_ID}`);

  // The post-detail root confirms that the route mounted the expected feature view.
  await expect(page.getByTestId('post-detail-view')).toBeVisible();
  await expect(page.getByTestId('post-detail-title')).toHaveText('Launch Story');
  await expect(page.getByTestId('post-detail-metadata')).toContainText('story-author');
  await expect(page.getByTestId('post-detail-url-section')).toBeVisible();
  await expect(page.getByTestId('post-detail-url-link')).toHaveAttribute(
    'href',
    'https://example.com/story',
  );
  await expect(page.getByTestId('post-detail-status')).toBeHidden();

  // Empty browser error buffers are the direct pass criterion for this audit question.
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
