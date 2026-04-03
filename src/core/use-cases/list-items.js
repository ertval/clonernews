// This use case turns a feed type plus pagination inputs into a sorted page of Hacker News items.
// The public API is the createListItemsUseCase factory, which returns an async executor that always resolves to a Result object.
// The implementation stays pure by depending only on the injected API contract and by avoiding DOM or fetch access.

/**
 * @template T
 * @typedef {{ ok: true, data: T } | { ok: false, error: string }} Result
 */

/** @typedef {import('../entities/item.js').HnItem} HnItem */
/** @typedef {import('../interfaces/api-interface.js').ApiInterface} ApiInterface */
/** @typedef {import('../interfaces/api-interface.js').FeedType} FeedType */
/** @typedef {FeedType | 'poll' | 'updated'} AppFeedType */

/**
 * @typedef {Object} ListItemsInput
 * @property {AppFeedType} type
 * @property {number=} page
 * @property {number=} limit
 */

/**
 * @typedef {Object} ListItemsOutput
 * @property {Array<HnItem & { isRecentlyUpdated?: boolean }>} items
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

const FEED_TYPES = Object.freeze(['top', 'new', 'ask', 'show', 'job', 'poll', 'updated']);
const API_FEED_TYPES = Object.freeze(['top', 'new', 'ask', 'show', 'job']);
const POLL_SCAN_LIMIT = 200;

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

const compareOldestFirst = (left, right) => {
  const timeDiff = (left.time ?? 0) - (right.time ?? 0);

  if (timeDiff !== 0) {
    return timeDiff;
  }

  return left.id - right.id;
};

const compareTopRanking = (left, right) => {
  const scoreDiff = (right.score ?? 0) - (left.score ?? 0);

  if (scoreDiff !== 0) {
    return scoreDiff;
  }

  return compareNewestFirst(left, right);
};

const getUpdatesIds = async (api) => {
  if (typeof api.getUpdates !== 'function') {
    return [];
  }

  const updatesResult = await api.getUpdates();

  if (!updatesResult.ok || !Array.isArray(updatesResult.data)) {
    return [];
  }

  return updatesResult.data;
};

const annotateUpdated = (item, updatedIds) => ({
  ...item,
  isRecentlyUpdated: updatedIds.has(item.id),
});

const fetchItemsByIds = async ({ ids, api, updatedIds }) => {
  let collectedItems = [];

  for (let index = 0; index < ids.length; index += ITEM_FETCH_CONCURRENCY_CAP) {
    const batchIds = ids.slice(index, index + ITEM_FETCH_CONCURRENCY_CAP);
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

      return ok([...accumulator.data, annotateUpdated(itemResult.data, updatedIds)]);
    }, ok([]));

    if (!batchItemsResult.ok) {
      return batchItemsResult;
    }

    collectedItems = [...collectedItems, ...batchItemsResult.data];
  }

  return ok(collectedItems);
};

const collectPollIds = async ({ api, updatesIds, requiredCount }) => {
  const seenIds = new Set();
  const candidateIds = [];

  const appendUniqueIds = (ids) => {
    for (const id of ids) {
      if (seenIds.has(id)) {
        continue;
      }

      seenIds.add(id);
      candidateIds.push(id);
    }
  };

  appendUniqueIds(updatesIds.slice(0, POLL_SCAN_LIMIT));

  for (const feedType of ['top', 'new']) {
    const feedIdsResult = await api.getFeedIds(feedType);

    if (!feedIdsResult.ok || !Array.isArray(feedIdsResult.data)) {
      continue;
    }

    appendUniqueIds(feedIdsResult.data.slice(0, POLL_SCAN_LIMIT));
  }

  const pollIds = [];

  for (
    let index = 0;
    index < candidateIds.length && pollIds.length < requiredCount;
    index += ITEM_FETCH_CONCURRENCY_CAP
  ) {
    const batchIds = candidateIds.slice(index, index + ITEM_FETCH_CONCURRENCY_CAP);
    const batchResults = await Promise.all(batchIds.map((id) => api.getItem(id)));

    for (const batchResult of batchResults) {
      if (!batchResult.ok || batchResult.data === null) {
        continue;
      }

      if (batchResult.data.type !== 'poll') {
        continue;
      }

      pollIds.push(batchResult.data.id);

      if (pollIds.length >= requiredCount) {
        break;
      }
    }
  }

  return pollIds;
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
  const execute = async (input) => {
    if (!api || typeof api.getFeedIds !== 'function' || typeof api.getItem !== 'function') {
      return err(
        'List items use case requires an API adapter with getFeedIds and getItem methods.',
      );
    }

    if (input === null || typeof input !== 'object' || Array.isArray(input)) {
      return err('List items use case expects an input object.');
    }

    const { type, page = 1, limit = DEFAULT_LIST_ITEMS_LIMIT } = input;

    if (!isFeedType(type)) {
      return err('Invalid feed type. Expected one of: top, new, ask, show, job, poll, updated.');
    }

    if (!isPositiveInteger(page)) {
      return err('Invalid page. Page must be a positive integer.');
    }

    if (!isPositiveInteger(limit)) {
      return err('Invalid limit. Limit must be a positive integer.');
    }

    try {
      const updatesIdsArray = await getUpdatesIds(api);
      const updatedIds = new Set(updatesIdsArray);

      if (type === 'updated') {
        const offset = (page - 1) * limit;
        const pageIds = updatesIdsArray.slice(offset, offset + limit);
        const hasMore = offset + limit < updatesIdsArray.length;

        if (pageIds.length === 0) {
          return ok({ items: [], hasMore });
        }

        const updatedItemsResult = await fetchItemsByIds({
          ids: pageIds,
          api,
          updatedIds,
        });

        if (!updatedItemsResult.ok) {
          return updatedItemsResult;
        }

        return ok({ items: updatedItemsResult.data, hasMore });
      }

      if (type === 'poll') {
        const offset = (page - 1) * limit;
        const requiredCount = offset + limit + 1;
        const pollIds = await collectPollIds({
          api,
          updatesIds: updatesIdsArray,
          requiredCount,
        });
        const hasMore = pollIds.length > offset + limit;
        const pageIds = pollIds.slice(offset, offset + limit);

        if (pageIds.length === 0) {
          return ok({ items: [], hasMore });
        }

        const pollItemsResult = await fetchItemsByIds({
          ids: pageIds,
          api,
          updatedIds,
        });

        if (!pollItemsResult.ok) {
          return pollItemsResult;
        }

        return ok({ items: pollItemsResult.data.toSorted(compareNewestFirst), hasMore });
      }

      if (!API_FEED_TYPES.includes(type)) {
        return err('Invalid feed type. Expected one of: top, new, ask, show, job, poll, updated.');
      }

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

      const pageItemsResult = await fetchItemsByIds({
        ids: pageIds,
        api,
        updatedIds,
      });

      if (!pageItemsResult.ok) {
        return pageItemsResult;
      }

      const comparator =
        type === 'top' ? compareTopRanking : type === 'new' ? compareOldestFirst : compareNewestFirst;
      const sortedItems = pageItemsResult.data.toSorted(comparator);

      return ok({ items: sortedItems, hasMore });
    } catch (unexpectedError) {
      return err(`Failed to list items: ${toErrorMessage(unexpectedError)}`);
    }
  };

  return execute;
};
