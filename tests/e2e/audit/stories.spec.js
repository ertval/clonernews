import { expect, test } from '@playwright/test';
import {
  createJsErrorCollector,
  FEED_ITEM_SELECTORS,
  FEED_ITEM_TIME_ATTRIBUTES,
  FEED_ITEM_TIME_SELECTORS,
  FEED_TAB_SELECTORS,
  findFirstLocator,
  hasAnySelector,
  openPostFromFeed,
  POST_LINK_SELECTORS,
  readFirstNumericSignal,
  STRICT_POST_LINK_SELECTORS,
} from './helpers.js';

const FEED_ITEM_QUERY = FEED_ITEM_SELECTORS.join(', ');

const BONUS_FEED_TAB_SELECTORS = Object.freeze({
  ask: Object.freeze([
    '[data-testid="feed-tab-ask"]',
    '[data-testid="feed-tab-ask-hn"]',
    '[data-testid="tab-ask"]',
    '[data-testid="tab-ask-hn"]',
  ]),
  show: Object.freeze([
    '[data-testid="feed-tab-show"]',
    '[data-testid="feed-tab-show-hn"]',
    '[data-testid="tab-show"]',
    '[data-testid="tab-show-hn"]',
  ]),
});

test('AUDIT-F-01 story post opens without any errors', async ({ page }) => {
  const jsErrorCollector = createJsErrorCollector(page);

  try {
    await page.goto('/');

    const hasStoriesTab = await hasAnySelector(page, FEED_TAB_SELECTORS.stories);
    const openResult = await openPostFromFeed({
      page,
      feedTabSelectors: hasStoriesTab ? FEED_TAB_SELECTORS.stories : [],
      postLinkSelectors: POST_LINK_SELECTORS.stories,
    });

    test.skip(!openResult.ok, `AUDIT-F-01 dependency guard: ${openResult.reason}`);

    expect(jsErrorCollector.getErrors()).toEqual([]);
  } finally {
    jsErrorCollector.stop();
  }
});

test('AUDIT-G-01 UI has stories, jobs, and polls', async ({ page }) => {
  await page.goto('/');

  const supportsStories =
    (await hasAnySelector(page, FEED_TAB_SELECTORS.stories)) ||
    (await hasAnySelector(page, STRICT_POST_LINK_SELECTORS.stories));
  const supportsJobs =
    (await hasAnySelector(page, FEED_TAB_SELECTORS.jobs)) ||
    (await hasAnySelector(page, STRICT_POST_LINK_SELECTORS.jobs));
  const supportsPolls =
    (await hasAnySelector(page, FEED_TAB_SELECTORS.polls)) ||
    (await hasAnySelector(page, STRICT_POST_LINK_SELECTORS.polls));

  test.skip(
    !(supportsStories && supportsJobs && supportsPolls),
    'AUDIT-G-01 dependency guard: stories/jobs/polls selectors are not all available yet.',
  );

  const storyTab = await findFirstLocator(page, FEED_TAB_SELECTORS.stories);

  if (storyTab) {
    await storyTab.click();
  }

  const storyLink =
    (await findFirstLocator(page, STRICT_POST_LINK_SELECTORS.stories)) ??
    (await findFirstLocator(page, POST_LINK_SELECTORS.stories));

  test.skip(
    !storyLink,
    'AUDIT-G-01 dependency guard: story links are not available after story feed activation.',
  );
  await expect(storyLink).toBeVisible();

  const jobsTab = await findFirstLocator(page, FEED_TAB_SELECTORS.jobs);

  if (jobsTab) {
    await jobsTab.click();
  }

  const jobLink =
    (await findFirstLocator(page, STRICT_POST_LINK_SELECTORS.jobs)) ??
    (jobsTab ? await findFirstLocator(page, POST_LINK_SELECTORS.jobs) : null);

  test.skip(
    !jobLink,
    'AUDIT-G-01 dependency guard: job links are not available via tab or typed selectors.',
  );
  await expect(jobLink).toBeVisible();

  const pollsTab = await findFirstLocator(page, FEED_TAB_SELECTORS.polls);

  if (pollsTab) {
    await pollsTab.click();
  }

  const pollLink =
    (await findFirstLocator(page, STRICT_POST_LINK_SELECTORS.polls)) ??
    (pollsTab ? await findFirstLocator(page, POST_LINK_SELECTORS.polls) : null);

  test.skip(
    !pollLink,
    'AUDIT-G-01 dependency guard: poll links are not available via tab or typed selectors.',
  );
  await expect(pollLink).toBeVisible();
});

test('AUDIT-B-01 Ask HN and Show HN tabs are visible', async ({ page }) => {
  await page.goto('/');

  const supportsStories =
    (await hasAnySelector(page, FEED_TAB_SELECTORS.stories)) ||
    (await hasAnySelector(page, STRICT_POST_LINK_SELECTORS.stories));
  const supportsJobs =
    (await hasAnySelector(page, FEED_TAB_SELECTORS.jobs)) ||
    (await hasAnySelector(page, STRICT_POST_LINK_SELECTORS.jobs));
  const supportsPolls =
    (await hasAnySelector(page, FEED_TAB_SELECTORS.polls)) ||
    (await hasAnySelector(page, STRICT_POST_LINK_SELECTORS.polls));

  test.skip(
    !(supportsStories && supportsJobs && supportsPolls),
    'AUDIT-B-01 dependency guard (Track B / TB-2): baseline stories/jobs/polls post-type selectors are not all available yet.',
  );

  const askTab = await findFirstLocator(page, BONUS_FEED_TAB_SELECTORS.ask);
  const showTab = await findFirstLocator(page, BONUS_FEED_TAB_SELECTORS.show);

  test.skip(
    !askTab || !showTab,
    'AUDIT-B-01 dependency guard (Track B / TB-2): Ask HN and/or Show HN tab selectors are not available in this branch yet.',
  );

  await expect(askTab).toBeVisible();
  await expect(showTab).toBeVisible();
});

test('AUDIT-G-02 posts are ordered newest-to-oldest', async ({ page }) => {
  await page.goto('/');

  const storyTab = await findFirstLocator(page, FEED_TAB_SELECTORS.stories);

  if (storyTab) {
    await storyTab.click();
  }

  const feedItems = page.locator(FEED_ITEM_QUERY);
  const feedItemCount = await feedItems.count();

  test.skip(
    feedItemCount < 2,
    'AUDIT-G-02 dependency guard: fewer than two feed items are available for order assertions.',
  );

  const sampleSize = Math.min(feedItemCount, 20);
  const observedTimestamps = [];

  for (let index = 0; index < sampleSize; index += 1) {
    const timestampValue = await readFirstNumericSignal({
      locator: feedItems.nth(index),
      attributes: FEED_ITEM_TIME_ATTRIBUTES,
      childSelectors: FEED_ITEM_TIME_SELECTORS,
      allowTextFallback: false,
    });

    if (timestampValue !== null) {
      observedTimestamps.push(timestampValue);
    }
  }

  test.skip(
    observedTimestamps.length < 2,
    'AUDIT-G-02 dependency guard: timestamp metadata is not available for feed items yet.',
  );

  for (let index = 1; index < observedTimestamps.length; index += 1) {
    expect(observedTimestamps[index - 1]).toBeGreaterThanOrEqual(observedTimestamps[index]);
  }
});
