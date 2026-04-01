/*
 * Purpose: Verify AUDIT-F-02 by ensuring job detail pages open without runtime errors.
 * Public API: Playwright test consumed by `npm run test:e2e`.
 * Constraints: Uses deterministic network mocking for Hacker News API responses.
 */

import { expect, test } from '@playwright/test';

const JOB_ID = 12002;

const JOB_PAYLOAD = Object.freeze({
  id: JOB_ID,
  type: 'job',
  title: 'Platform Engineer',
  by: 'hiring-team',
  text: '<p>We are hiring.</p>',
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

test('AUDIT-F-02 job post opens without JavaScript errors', async ({ page }) => {
  const { pageErrors, consoleErrors } = trackBrowserErrors(page);

  await mockItem(page, JOB_ID, JOB_PAYLOAD);
  await page.goto(`/#/item/${JOB_ID}`);

  // The post-detail root confirms that the route mounted the expected feature view.
  await expect(page.getByTestId('post-detail-view')).toBeVisible();
  await expect(page.getByTestId('post-detail-title')).toHaveText('Platform Engineer');
  await expect(page.getByTestId('post-detail-metadata')).toContainText('hiring-team');
  await expect(page.getByTestId('post-detail-url-section')).toBeHidden();
  await expect(page.getByTestId('post-detail-text-section')).toBeVisible();
  await expect(page.getByTestId('post-detail-text-body')).toContainText('We are hiring.');
  await expect(page.getByTestId('post-detail-status')).toBeHidden();

  // Empty browser error buffers are the direct pass criterion for this audit question.
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
