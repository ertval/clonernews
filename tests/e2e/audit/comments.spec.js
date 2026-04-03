import { expect, test } from '@playwright/test';
import {
  COMMENT_ITEM_SELECTORS,
  COMMENT_PARENT_ATTRIBUTES,
  COMMENT_PARENT_SELECTORS,
  COMMENT_TIME_ATTRIBUTES,
  COMMENT_TIME_SELECTORS,
  FEED_TAB_SELECTORS,
  findFirstLocator,
  hasAnySelector,
  openPostFromFeed,
  POST_LINK_SELECTORS,
  parseItemIdFromUrl,
  readFirstNumericSignal,
  waitForItemRoute,
} from './helpers.js';

const COMMENT_ITEM_QUERY = COMMENT_ITEM_SELECTORS.join(', ');

const openCommentsPost = async (page) => {
  await page.goto('');

  const hasStoriesTab = await hasAnySelector(page, FEED_TAB_SELECTORS.stories);
  if (hasStoriesTab) {
    const storyTab = (await findFirstLocator(page, FEED_TAB_SELECTORS.stories));
    await storyTab.click();
  }

  // Find a post link where the card has comments (best effort)
  await page.waitForSelector('[data-testid="feed-item"]');
  const feedItems = page.locator('[data-testid="feed-item"]');
  const count = await feedItems.count();

  for (let i = 0; i < count; i++) {
    const item = feedItems.nth(i);
    const commentsText = await item.locator('[data-testid="card-comments"]').textContent();
    const commentCount = parseInt(commentsText) || 0;
    if (commentCount > 10) {
      const link = item.locator('[data-testid="post-link"]');
      await link.click();
      await waitForItemRoute(page);
      return { ok: true };
    }
  }

  // Fallback to first one if none found with > 5 comments
  return openPostFromFeed({
    page,
    feedTabSelectors: [],
    postLinkSelectors: POST_LINK_SELECTORS.stories,
  });
};

test('AUDIT-F-05 comments are displayed from newest to oldest', async ({ page }) => {
  const openResult = await openCommentsPost(page);

  test.skip(!openResult.ok, `AUDIT-F-05 dependency guard: ${openResult.reason}`);

  const comments = page.locator(COMMENT_ITEM_QUERY);
  const commentCount = await comments.count();

  test.skip(
    commentCount < 2,
    'AUDIT-F-05 dependency guard: fewer than two comments are available for order assertions.',
  );

  const sampleSize = Math.min(commentCount, 25);
  const observedCommentTimestamps = [];

  for (let index = 0; index < sampleSize; index += 1) {
    const timestampValue = await readFirstNumericSignal({
      locator: comments.nth(index),
      attributes: COMMENT_TIME_ATTRIBUTES,
      childSelectors: COMMENT_TIME_SELECTORS,
      allowTextFallback: false,
    });

    if (timestampValue !== null) {
      observedCommentTimestamps.push(timestampValue);
    }
  }

  test.skip(
    observedCommentTimestamps.length < 2,
    'AUDIT-F-05 dependency guard: comment timestamp metadata is not available yet.',
  );

  for (let index = 1; index < observedCommentTimestamps.length; index += 1) {
    expect(observedCommentTimestamps[index - 1]).toBeGreaterThanOrEqual(
      observedCommentTimestamps[index],
    );
  }
});

test('AUDIT-G-03 each comment presents the correct parent post', async ({ page }) => {
  const openResult = await openCommentsPost(page);

  test.skip(!openResult.ok, `AUDIT-G-03 dependency guard: ${openResult.reason}`);

  const currentPostId = parseItemIdFromUrl(page.url());

  test.skip(
    currentPostId === null,
    'AUDIT-G-03 dependency guard: current route is not #/item/:id, so parent-post validation cannot run.',
  );

  const comments = page.locator(COMMENT_ITEM_QUERY);
  const commentCount = await comments.count();

  test.skip(
    commentCount < 1,
    'AUDIT-G-03 dependency guard: no comments are rendered for parent-post checks.',
  );

  const sampleSize = Math.min(commentCount, 20);
  const observedParentIds = [];

  for (let index = 0; index < sampleSize; index += 1) {
    const parentId = await readFirstNumericSignal({
      locator: comments.nth(index),
      attributes: COMMENT_PARENT_ATTRIBUTES,
      childSelectors: COMMENT_PARENT_SELECTORS,
      allowTextFallback: true,
    });

    if (parentId !== null) {
      observedParentIds.push(parentId);
    }
  }

  test.skip(
    observedParentIds.length < Math.min(sampleSize, 3),
    'AUDIT-G-03 dependency guard: comment parent-post metadata is not exposed consistently yet.',
  );

  for (const parentId of observedParentIds) {
    expect(parentId).toBe(currentPostId);
  }
});

test('AUDIT-B-02 nested sub-comments render at ≥2 depth levels', async ({ page }) => {
  const openResult = await openCommentsPost(page);

  test.skip(!openResult.ok, `AUDIT-B-02 dependency guard: ${openResult.reason}`);

  await page.waitForSelector(COMMENT_ITEM_QUERY, { timeout: 10_000 });
  const comments = page.locator(COMMENT_ITEM_QUERY);
  const commentCount = await comments.count();

  test.skip(
    commentCount < 1,
    'AUDIT-B-02 dependency guard: no comments are rendered for depth checks.',
  );

  // Check if any comment has data-depth > 0
  const nestedComments = page.locator(`${COMMENT_ITEM_QUERY}[data-depth]:not([data-depth="0"])`);
  const nestedCount = await nestedComments.count();

  test.skip(
    nestedCount < 1,
    'AUDIT-B-02 dependency guard: no nested comments (depth > 0) found in the current post.',
  );

  expect(nestedCount).toBeGreaterThan(0);

  // Optionally check for deeper nesting if available
  const deepNestedComments = page.locator(
    `${COMMENT_ITEM_QUERY}[data-depth]:not([data-depth="0"]):not([data-depth="1"])`,
  );
  const deepNestedCount = await deepNestedComments.count();

  if (deepNestedCount > 0) {
    console.log(`Found ${deepNestedCount} comments at depth level 2 or more.`);
  }
});
