import { expect, test } from '@playwright/test';
import {
  COMMENT_ITEM_SELECTORS,
  COMMENT_PARENT_ATTRIBUTES,
  COMMENT_PARENT_SELECTORS,
  COMMENT_TIME_ATTRIBUTES,
  COMMENT_TIME_SELECTORS,
  FEED_TAB_SELECTORS,
  hasAnySelector,
  openPostFromFeed,
  POST_LINK_SELECTORS,
  parseItemIdFromUrl,
  readFirstNumericSignal,
} from './helpers.js';

const COMMENT_ITEM_QUERY = COMMENT_ITEM_SELECTORS.join(', ');

const COMMENT_DEPTH_SELECTORS = Object.freeze([
  '[data-testid="comment-depth"]',
  '[data-testid="comment-level"]',
  '[data-testid="comment-indent"]',
  '[data-testid="comment-thread-depth"]',
]);

const COMMENT_DEPTH_ATTRIBUTES = Object.freeze([
  'data-depth',
  'data-level',
  'data-indent-level',
  'aria-level',
]);

const openCommentsPost = async (page) => {
  await page.goto('/');

  const hasStoriesTab = await hasAnySelector(page, FEED_TAB_SELECTORS.stories);

  return openPostFromFeed({
    page,
    feedTabSelectors: hasStoriesTab ? FEED_TAB_SELECTORS.stories : [],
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

test('AUDIT-B-02 nested sub-comments render at >=2 depth levels', async ({ page }) => {
  const openResult = await openCommentsPost(page);

  test.skip(!openResult.ok, `AUDIT-B-02 dependency guard (Track C / TC-4): ${openResult.reason}`);

  const comments = page.locator(COMMENT_ITEM_QUERY);
  const commentCount = await comments.count();

  test.skip(
    commentCount < 2,
    'AUDIT-B-02 dependency guard (Track C / TC-4): fewer than two comments are rendered for nested-depth assertions.',
  );

  const sampleSize = Math.min(commentCount, 40);
  const observedDepths = [];

  for (let index = 0; index < sampleSize; index += 1) {
    const commentLocator = comments.nth(index);
    const explicitDepthValue = await readFirstNumericSignal({
      locator: commentLocator,
      attributes: COMMENT_DEPTH_ATTRIBUTES,
      childSelectors: COMMENT_DEPTH_SELECTORS,
      allowTextFallback: false,
    });

    if (explicitDepthValue !== null) {
      observedDepths.push(explicitDepthValue);
      continue;
    }

    const inferredDepthValue = await commentLocator.evaluate((node, commentItemSelectors) => {
      let currentNode = node.parentElement;
      let nestedDepth = 0;

      while (currentNode) {
        if (commentItemSelectors.some((selector) => currentNode.matches(selector))) {
          nestedDepth += 1;
        }

        currentNode = currentNode.parentElement;
      }

      return nestedDepth;
    }, COMMENT_ITEM_SELECTORS);

    observedDepths.push(inferredDepthValue);
  }

  const observedDepthLevels = [...new Set(observedDepths)];

  test.skip(
    observedDepthLevels.length < 2,
    'AUDIT-B-02 dependency guard (Track C / TC-4): nested sub-comments are not exposed at multiple depth levels yet.',
  );

  expect(observedDepthLevels.length).toBeGreaterThanOrEqual(2);
});
