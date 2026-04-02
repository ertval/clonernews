/*
 * Purpose: Manage feed view state and coordinate tab switching with the list-items use-case.
 * Public API: createFeedController({ listItems, container }) returns { render, mount, unmount }.
 * Implementation notes: Tracks active feed type, manages loading state, handles API errors gracefully.
 */

/**
 * @template T
 * @typedef {{ ok: true, data: T } | { ok: false, error: string }} Result
 */

/**
 * @typedef {Object} FeedControllerDependencies
 * @property {(input: {type: string, page?: number, limit?: number}) => Promise<Result<{items: any[], hasMore: boolean}>>} listItems
 * @property {HTMLElement} container
 */

/**
 * @typedef {Object} FeedController
 * @property {(tabType: string) => Promise<void>} switchTab
 * @property {() => void} mount
 * @property {() => void} unmount
 */

const FEED_TYPES = Object.freeze(['top', 'new', 'job', 'ask', 'show']);
const DEFAULT_PAGE_SIZE = 20;

/**
 * @param {FeedControllerDependencies} dependencies
 * @returns {FeedController}
 */
export const createFeedController = ({ listItems, container }) => {
  // Track current feed type and abort controller across tab switches.
  let currentFeedType = 'top';
  let currentAbortController = null;
  // Track the current request ID so we can ignore stale responses.
  let currentRequestId = 0;

  // Validate dependencies on wiring to fail fast.
  if (typeof listItems !== 'function') {
    throw new Error('Feed controller requires a listItems function.');
  }

  if (!container || typeof container.querySelector !== 'function') {
    throw new Error('Feed controller requires a valid container element.');
  }

  /**
   * Fetch items for the given feed type and dispatch render callback.
   * @param {string} feedType
   * @param {(items: any[], isLoading: boolean, error?: string) => void} onStateChange
   * @returns {Promise<void>}
   */
  const fetchFeedItems = async (feedType, onStateChange) => {
    // Cancel any in-flight request before starting a new one.
    if (currentAbortController) {
      currentAbortController.abort();
    }

    // Increment request ID so stale responses are ignored if a newer request is already in flight.
    currentRequestId += 1;
    const requestId = currentRequestId;

    currentAbortController = new AbortController();
    onStateChange([], true);

    try {
      const result = await listItems({
        type: feedType,
        page: 1,
        limit: DEFAULT_PAGE_SIZE,
      });

      // Ignore stale responses if a newer request has already been initiated.
      if (requestId !== currentRequestId) {
        return;
      }

      if (!result.ok) {
        onStateChange([], false, result.error);
        return;
      }

      onStateChange(result.data.items, false);
    } catch (error) {
      // Ignore errors from aborted or stale requests.
      if (requestId !== currentRequestId) {
        return;
      }

      const errorMsg = error instanceof Error ? error.message : 'Failed to load feed.';
      onStateChange([], false, errorMsg);
    }
  };

  /**
   * Switch to a new feed tab and trigger a fetch.
   * @param {string} feedType
   * @param {(items: any[], isLoading: boolean, error?: string) => void} onStateChange
   * @returns {Promise<void>}
   */
  const switchTab = async (feedType, onStateChange) => {
    if (!FEED_TYPES.includes(feedType)) {
      return;
    }

    currentFeedType = feedType;
    await fetchFeedItems(feedType, onStateChange);
  };

  /**
   * Mount the controller and initialize the default feed.
   * @param {(items: any[], isLoading: boolean, error?: string) => void} onStateChange
   * @returns {void}
   */
  const mount = (onStateChange) => {
    fetchFeedItems(currentFeedType, onStateChange);
  };

  /**
   * Unmount and cancel any pending requests.
   * @returns {void}
   */
  const unmount = () => {
    if (currentAbortController) {
      currentAbortController.abort();
    }
  };

  return {
    switchTab,
    mount,
    unmount,
  };
};

export default createFeedController;
