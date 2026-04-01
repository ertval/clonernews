/*
 * Purpose: Normalize Track A's getItem use-case output into a small story/job detail payload for the view layer.
 * Public API: createPostDetailController({ getItem }) -> { load(id) }.
 * Constraints: This module stays pure, performs no DOM work, and leaves HTML sanitization to the view.
 */

/** @typedef {import('../../core/entities/item.js').HnItem} HnItem */

/**
 * @typedef {'invalid-item' | 'not-found' | 'unsupported-item' | 'load-error' | 'misconfigured-controller'} PostDetailLoadFailureReason
 */

/**
 * @typedef {{ ok: true, data: PostDetailLoadOutput } | { ok: false, error: string, reason: PostDetailLoadFailureReason }} PostDetailLoadResult
 */

/**
 * @typedef {Object} PostDetailTreeNode
 * @property {HnItem} item
 * @property {PostDetailTreeNode[]} comments
 */

/**
 * @typedef {'story' | 'job'} SupportedPostDetailType
 */

/**
 * @typedef {Object} PostDetailViewModel
 * @property {number} id
 * @property {SupportedPostDetailType} type
 * @property {string} title
 * @property {string} author
 * @property {number | null} time
 * @property {number | null} score
 * @property {string | null} url
 * @property {boolean} hasUrl
 * @property {string} text
 * @property {boolean} hasText
 */

/**
 * @typedef {Object} PostDetailLoadOutput
 * @property {HnItem} item
 * @property {PostDetailTreeNode[]} comments
 * @property {PostDetailViewModel} viewModel
 */

/**
 * @typedef {Object} PostDetailControllerDependencies
 * @property {(id: number) => Promise<{ ok: true, data: { item: HnItem, comments: PostDetailTreeNode[] } } | { ok: false, error: string }>} getItem
 */

// Local Result helpers keep the controller contract aligned with the rest of the project without throwing.
const ok = (data) => ({ ok: true, data });
const err = (error, reason = 'load-error') => ({ ok: false, error, reason });

// Positive integer validation fails early so the use-case contract is consumed deliberately.
const isPositiveInteger = (value) => Number.isInteger(value) && value > 0;

// TC-3 only covers story and job detail pages, so later ticket types are rejected here on purpose.
const isSupportedPostDetailType = (value) => value === 'story' || value === 'job';

// The controller recognizes Track A's stable not-found message so the UI can render a dedicated empty state.
const isNotFoundError = (value) => /^Item \d+ was not found\.$/.test(value);

// Nullable string normalization keeps the view free from repetitive undefined and empty-string checks.
const toOptionalString = (value) =>
  typeof value === 'string' && value.trim().length > 0 ? value : null;

// Fallback labels keep incomplete API payloads renderable without inventing new runtime branches in the view.
const toDisplayString = (value, fallback) =>
  typeof value === 'string' && value.trim().length > 0 ? value : fallback;

/**
 * @param {HnItem & { type: SupportedPostDetailType }} item
 * @param {string} fallbackTitle
 * @returns {PostDetailViewModel}
 */
const toBaseViewModel = (item, fallbackTitle) => {
  const url = toOptionalString(item.url);
  const text = typeof item.text === 'string' ? item.text : '';

  return {
    id: item.id,
    type: item.type,
    title: toDisplayString(item.title, fallbackTitle),
    author: toDisplayString(item.by, 'Unknown author'),
    time: Number.isInteger(item.time) ? item.time : null,
    score: Number.isInteger(item.score) ? item.score : null,
    url,
    hasUrl: url !== null,
    text,
    hasText: text.trim().length > 0,
  };
};

/**
 * @param {HnItem & { type: 'story' }} item
 * @returns {PostDetailViewModel}
 */
const toStoryViewModel = (item) => toBaseViewModel(item, 'Untitled story');

/**
 * @param {HnItem & { type: 'job' }} item
 * @returns {PostDetailViewModel}
 */
const toJobViewModel = (item) => toBaseViewModel(item, 'Untitled job');

/**
 * @param {HnItem & { type: SupportedPostDetailType }} item
 * @returns {PostDetailViewModel}
 */
const toViewModel = (item) => {
  if (item.type === 'story') {
    return toStoryViewModel(item);
  }

  return toJobViewModel(item);
};

/**
 * @param {PostDetailControllerDependencies=} dependencies
 * @returns {{ load(id: number): Promise<PostDetailLoadResult> }}
 */
export const createPostDetailController = ({ getItem } = {}) => {
  // Dependency validation keeps the controller honest about its reliance on Track A's use-case.
  if (typeof getItem !== 'function') {
    return {
      load: async () =>
        err(
          'Post detail controller requires a getItem use-case function.',
          'misconfigured-controller',
        ),
    };
  }

  return {
    // Loading remains the only public action for now so the view can stay dumb and data-driven.
    async load(id) {
      if (!isPositiveInteger(id)) {
        return err('Post detail controller requires a positive integer item ID.', 'invalid-item');
      }

      const getItemResult = await getItem(id);

      if (!getItemResult.ok) {
        return err(
          getItemResult.error,
          isNotFoundError(getItemResult.error) ? 'not-found' : 'load-error',
        );
      }

      const { item, comments } = getItemResult.data;

      if (!isSupportedPostDetailType(item.type)) {
        return err(
          `Unsupported item type "${item.type}" for TC-3 post detail.`,
          'unsupported-item',
        );
      }

      return ok({
        item,
        comments,
        viewModel: toViewModel(item),
      });
    },
  };
};
