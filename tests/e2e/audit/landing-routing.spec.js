import { expect, test } from '@playwright/test';

const FIXTURE_IDS = Object.freeze({
  storyPrimary: 9101,
});

const FEED_FIXTURE_ITEMS = Object.freeze({
  [FIXTURE_IDS.storyPrimary]: Object.freeze({
    id: FIXTURE_IDS.storyPrimary,
    type: 'story',
    by: 'landing-fixture-author',
    time: 2_001_000,
    title: 'Landing fixture story',
    descendants: 2,
    score: 45,
    kids: [],
    url: 'https://example.com/story/landing-fixture',
  }),
});

const fulfillJson = (route, payload) =>
  route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(payload),
  });

const installLandingRoutingFixture = async (page) => {
  // Every feed endpoint is stubbed so shell startup never depends on live API availability.
  await page.route('**/v0/topstories.json', async (route) => {
    await fulfillJson(route, [FIXTURE_IDS.storyPrimary]);
  });

  await page.route('**/v0/newstories.json', async (route) => {
    await fulfillJson(route, [FIXTURE_IDS.storyPrimary]);
  });

  await page.route('**/v0/jobstories.json', async (route) => {
    await fulfillJson(route, []);
  });

  await page.route('**/v0/askstories.json', async (route) => {
    await fulfillJson(route, []);
  });

  await page.route('**/v0/showstories.json', async (route) => {
    await fulfillJson(route, []);
  });

  await page.route('**/v0/updates.json', async (route) => {
    await fulfillJson(route, { items: [], profiles: [] });
  });

  await page.route('**/v0/item/*.json', async (route) => {
    const match = route
      .request()
      .url()
      .match(/\/item\/(\d+)\.json$/);

    if (!match) {
      await route.fallback();
      return;
    }

    const itemId = Number(match[1]);
    const item = FEED_FIXTURE_ITEMS[itemId];

    if (!item) {
      await route.fallback();
      return;
    }

    await fulfillJson(route, item);
  });
};

test.beforeEach(async ({ page }) => {
  await installLandingRoutingFixture(page);
});

test('LANDING-R-01 welcome page opens the app feed via Open app CTA', async ({ page }) => {
  // Root navigation must show landing first so users can explicitly enter the SPA shell.
  await page.goto('/');

  const landingRoot = page.getByTestId('welcome-root');
  const openAppButton = page.getByTestId('welcome-open-app');

  await expect(landingRoot).toBeVisible();
  await expect(openAppButton).toBeVisible();

  await openAppButton.click();

  await expect(page).toHaveURL(/\/clonernews\/index\.html#\/feed\/top$/);
  await expect(page.getByTestId('app-feed-route')).toBeVisible();
});

test('LANDING-R-02 refresh keeps the active app hash route instead of returning to landing', async ({
  page,
}) => {
  // Route persistence on reload is critical for static hosting and deep-link reliability.
  await page.goto('/');

  const openAppButton = page.getByTestId('welcome-open-app');
  await openAppButton.click();

  await expect(page).toHaveURL(/\/clonernews\/index\.html#\/feed\/top$/);

  const storyLink = page
    .locator(`[data-testid="feed-card-${FIXTURE_IDS.storyPrimary}"] [data-testid="post-link"]`)
    .first();

  await expect(storyLink).toBeVisible();
  await storyLink.click();

  await expect(
    page,
  ).toHaveURL(new RegExp(`/clonernews/index\\.html#/item/${FIXTURE_IDS.storyPrimary}$`));
  await expect(page.getByTestId('post-detail-view')).toBeVisible();

  await page.reload();

  await expect(
    page,
  ).toHaveURL(new RegExp(`/clonernews/index\\.html#/item/${FIXTURE_IDS.storyPrimary}$`));
  await expect(page.getByTestId('post-detail-view')).toBeVisible();
  await expect(page.getByTestId('welcome-root')).toHaveCount(0);
});

test('LANDING-R-03 feed tab selection persists in URL and survives refresh', async ({ page }) => {
  await page.goto('/');

  const openAppButton = page.getByTestId('welcome-open-app');
  await openAppButton.click();

  const newTab = page.getByTestId('feed-tab-new');
  await expect(newTab).toBeVisible();
  await newTab.click();

  await expect(page).toHaveURL(/\/clonernews\/index\.html#\/feed\/new$/);

  await page.reload();

  await expect(page).toHaveURL(/\/clonernews\/index\.html#\/feed\/new$/);
  await expect(page.locator('[data-testid="feed-tab-new"][aria-pressed="true"]').first()).toBeVisible();
});
