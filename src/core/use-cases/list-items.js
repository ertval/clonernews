/**
 * @template T
 * @typedef {{ ok: true, data: T } | { ok: false, error: string }} Result
 */

/** @typedef {import('../entities/item.js').HnItem} HnItem */
/** @typedef {import('../interfaces/api-interface.js').ApiInterface} ApiInterface */
/** @typedef {import('../interfaces/api-interface.js').FeedType} FeedType */

/**
 * @typedef {Object} ListItemsInput
 * @property {FeedType} type
 * @property {number=} page
 * @property {number=} limit
 */

/**
 * @typedef {Object} ListItemsOutput
 * @property {HnItem[]} items
 * @property {boolean} hasMore
 */

/**
 * @typedef {Object} ListItemsUseCaseDependencies
 * @property {ApiInterface} api
 */

/**
 * @callback ListItemsUseCase
 * @param {ListItemsInput} input
 * @returns {Promise<Result<ListItemsOutput>>}
 */

export const DEFAULT_LIST_ITEMS_LIMIT = 20;
export const ITEM_FETCH_CONCURRENCY_CAP = 6;

const FEED_TYPES = Object.freeze(['top', 'new', 'ask', 'show', 'job']);

const ok = (data) => ({ ok: true, data });
const err = (error) => ({ ok: false, error });

const isPositiveInteger = (value) => Number.isInteger(value) && value > 0;
const isFeedType = (value) => FEED_TYPES.includes(value);

const toErrorMessage = (value) => {
  if (value instanceof Error && value.message.length > 0) {
    return value.message;
  }

  if (typeof value === 'string' && value.length > 0) {
    return value;
  }

  return 'Unknown error.';
};

const compareNewestFirst = (left, right) => {
  const timeDiff = (right.time ?? 0) - (left.time ?? 0);

  if (timeDiff !== 0) {
    return timeDiff;
  }

  return right.id - left.id;
};

/**
 * @param {ListItemsUseCaseDependencies} dependencies
 * @returns {ListItemsUseCase}
 */
export const createListItemsUseCase = ({ api } = {}) => {
  /**
   * @param {ListItemsInput} input
   * @returns {Promise<Result<ListItemsOutput>>}
   */
  const execute = async ({ type, page = 1, limit = DEFAULT_LIST_ITEMS_LIMIT } = {}) => {
    if (!api || typeof api.getFeedIds !== 'function' || typeof api.getItem !== 'function') {
      return err(
        'List items use case requires an API adapter with getFeedIds and getItem methods.',
      );
    }

    if (!isFeedType(type)) {
      return err('Invalid feed type. Expected one of: top, new, ask, show, job.');
    }

    if (!isPositiveInteger(page)) {
      return err('Invalid page. Page must be a positive integer.');
    }

    if (!isPositiveInteger(limit)) {
      return err('Invalid limit. Limit must be a positive integer.');
    }
    try {
      const feedIdsResult = await api.getFeedIds(type);

      if (!feedIdsResult.ok) {
        return err(feedIdsResult.error);
      }

      if (!Array.isArray(feedIdsResult.data)) {
        return err('Feed ID result payload is invalid.');
      }

      const feedIds = feedIdsResult.data;
      const offset = (page - 1) * limit;
      const pageIds = feedIds.slice(offset, offset + limit);
      const hasMore = offset + limit < feedIds.length;

      if (pageIds.length === 0) {
        return ok({ items: [], hasMore });
      }

      let collectedItems = [];

      for (let index = 0; index < pageIds.length; index += ITEM_FETCH_CONCURRENCY_CAP) {
        const batchIds = pageIds.slice(index, index + ITEM_FETCH_CONCURRENCY_CAP);
        const batchResults = await Promise.all(batchIds.map((id) => api.getItem(id)));

        const batchItemsResult = batchResults.reduce((accumulator, itemResult, batchIndex) => {
          if (!accumulator.ok) {
            return accumulator;
          }

          const itemId = batchIds[batchIndex];

          if (!itemResult.ok) {
            return err(`Failed to fetch item ${itemId}: ${itemResult.error}`);
          }

          if (itemResult.data === null) {
            return accumulator;
          }

          return ok([...accumulator.data, itemResult.data]);
        }, ok([]));

        if (!batchItemsResult.ok) {
          return batchItemsResult;
        }

        collectedItems = [...collectedItems, ...batchItemsResult.data];
      }

      const sortedItems = collectedItems.toSorted(compareNewestFirst);
      return ok({ items: sortedItems, hasMore });
    } catch (unexpectedError) {
      return err(`Failed to list items: ${toErrorMessage(unexpectedError)}`);
    }
  };

  return execute;
};
