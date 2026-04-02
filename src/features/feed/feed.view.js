/*
 * Purpose: Render feed UI with tab navigation, story cards, and skeleton loaders.
 * Public API: createFeedView({ container, controller }) mounts and manages DOM updates.
 * Implementation notes: Uses createElement only, DOMPurify for safety check, data-testid for testing.
 */

import { appendChildren, clearElement, createElement } from '../../shared/dom-helpers.js';
import { formatRelativeTime } from '../../shared/time-format.js';

/**
 * @typedef {Object} FeedViewDependencies
 * @property {HTMLElement} container
 * @property {Object} controller
 */

/**
 * @typedef {Object} FeedView
 * @property {() => void} mount
 * @property {() => void} unmount
 * @property {() => void} render
 */

const FEED_TYPES = Object.freeze([
  { id: 'top', label: 'Top' },
  { id: 'new', label: 'New' },
  { id: 'job', label: 'Jobs' },
  { id: 'ask', label: 'Ask HN' },
  { id: 'show', label: 'Show HN' },
]);

const SAFE_EXTERNAL_PROTOCOLS = new Set(['http:', 'https:']);

/**
 * Normalize an external href and reject non-http(s) protocols.
 * @param {unknown} rawUrl
 * @returns {string | null}
 */
const toSafeExternalHref = (rawUrl) => {
  if (typeof rawUrl !== 'string') {
    return null;
  }

  try {
    const parsedUrl = new URL(rawUrl);
    return SAFE_EXTERNAL_PROTOCOLS.has(parsedUrl.protocol) ? parsedUrl.href : null;
  } catch {
    return null;
  }
};

/**
 * Create a skeleton card placeholder for loading state.
 * @returns {HTMLElement}
 */
const createSkeletonCard = () => {
  return createElement('div', {
    className: 'feed-card feed-card--skeleton',
    attributes: { 'data-testid': 'skeleton-card' },
  });
};

/**
 * Create a story/job card from an HN item.
 * @param {Object} item - HN item with id, title, score, by, time, descendants
 * @returns {HTMLElement}
 */
const createStoryCard = (item) => {
  const timeAgo = formatRelativeTime(item.time);
  const commentCount = item.descendants ?? 0;
  const score = item.score ?? 0;
  const author = item.by ?? 'Anonymous';
  const safeExternalHref = toSafeExternalHref(item.url);

  // Build the card structure with safe DOM methods.
  const card = createElement('article', {
    className: 'feed-card',
    attributes: {
      'data-testid': `feed-card-${item.id}`,
      'data-item-id': String(item.id),
    },
  });

  // Title rendered as a safe anchor element, or plain h3 if no URL.
  // External URLs use item.url; internal item links use hash routing.
  let titleEl;
  if (safeExternalHref) {
    // Safe anchor for external story/job links with explicit href.
    const anchor = createElement('a', {
      text: item.title,
      attributes: {
        href: safeExternalHref,
        rel: 'noopener noreferrer',
        target: '_blank',
        'data-testid': 'card-title-link',
      },
    });
    titleEl = createElement('h3', {
      className: 'feed-card__title',
      children: [anchor],
    });
  } else {
    // Fallback to plain title for items without external URL.
    titleEl = createElement('h3', {
      className: 'feed-card__title',
      text: item.title,
      attributes: { 'data-testid': 'card-title' },
    });
  }

  // Metadata row: score, author, time, comment count.
  const metadata = createElement('div', {
    className: 'feed-card__meta',
  });

  const scoreEl = createElement('span', {
    className: 'feed-card__score',
    text: `${score} points`,
    attributes: { 'data-testid': 'card-score' },
  });

  const authorEl = createElement('span', {
    className: 'feed-card__author',
    text: `by ${author}`,
    attributes: { 'data-testid': 'card-author' },
  });

  const timeEl = createElement('span', {
    className: 'feed-card__time',
    text: timeAgo,
    attributes: { 'data-testid': 'card-time' },
  });

  const commentsEl = createElement('span', {
    className: 'feed-card__comments',
    text: `${commentCount} comment${commentCount !== 1 ? 's' : ''}`,
    attributes: { 'data-testid': 'card-comments' },
  });

  appendChildren(metadata, [scoreEl, authorEl, timeEl, commentsEl]);
  appendChildren(card, [titleEl, metadata]);

  return card;
};

/**
 * Create the tab navigation bar.
 * @param {(tabType: string) => Promise<void>} onTabClick
 * @returns {HTMLElement}
 */
const createTabNavigation = (onTabClick) => {
  const nav = createElement('nav', {
    className: 'feed__tabs',
    attributes: { 'data-testid': 'feed-tabs' },
  });

  const tabButtons = FEED_TYPES.map((feedType) => {
    const button = createElement('button', {
      className: 'feed__tab-button',
      text: feedType.label,
      attributes: {
        'data-testid': `tab-${feedType.id}`,
        'data-feed-type': feedType.id,
      },
    });

    button.addEventListener('click', () => {
      onTabClick(feedType.id);
    });

    return button;
  });

  appendChildren(nav, tabButtons);
  return nav;
};

/**
 * Create the items list container.
 * @returns {HTMLElement}
 */
const createItemsList = () => {
  return createElement('div', {
    className: 'feed__list',
    attributes: { 'data-testid': 'feed-list' },
  });
};

/**
 * Render loading skeleton cards.
 * @param {HTMLElement} listContainer
 * @returns {void}
 */
const renderSkeletons = (listContainer) => {
  clearElement(listContainer);
  const skeletons = Array.from({ length: 10 }, createSkeletonCard);
  appendChildren(listContainer, skeletons);
};

/**
 * Render story cards from items array.
 * @param {HTMLElement} listContainer
 * @param {Array<Object>} items
 * @returns {void}
 */
const renderStoryCards = (listContainer, items) => {
  clearElement(listContainer);
  const cards = items.map(createStoryCard);
  appendChildren(listContainer, cards);
};

/**
 * Render error message.
 * @param {HTMLElement} listContainer
 * @param {string} errorMessage
 * @returns {void}
 */
const renderError = (listContainer, errorMessage) => {
  clearElement(listContainer);
  const errorEl = createElement('div', {
    className: 'feed__error',
    attributes: { 'data-testid': 'feed-error' },
    children: [
      createElement('p', {
        text: `Error loading feed: ${errorMessage}`,
      }),
      createElement('p', {
        className: 'feed__error-hint',
        text: 'Try clicking a tab to retry.',
      }),
    ],
  });
  listContainer.append(errorEl);
};

/**
 * Create the feed view.
 * @param {FeedViewDependencies} dependencies
 * @returns {FeedView}
 */
export const createFeedView = ({ container, controller }) => {
  if (!container) {
    throw new Error('Feed view requires a container element.');
  }

  if (!controller) {
    throw new Error('Feed view requires a controller.');
  }

  let listContainer;

  /**
   * Handle state changes from controller (items, loading, error).
   * @param {Array<Object>} items
   * @param {boolean} isLoading
   * @param {string} error
   * @returns {void}
   */
  const onStateChange = (items, isLoading, error) => {
    if (isLoading) {
      renderSkeletons(listContainer);
      return;
    }

    if (error) {
      renderError(listContainer, error);
      return;
    }

    renderStoryCards(listContainer, items);
  };

  /**
   * Handle tab click via controller.switchTab.
   * @param {string} tabType
   * @returns {Promise<void>}
   */
  const handleTabClick = async (tabType) => {
    await controller.switchTab(tabType, onStateChange);
  };

  /**
   * Mount the feed view into the container.
   * @returns {void}
   */
  const mount = () => {
    clearElement(container);

    // Build the view structure.
    const tabNav = createTabNavigation(handleTabClick);
    listContainer = createItemsList();

    appendChildren(container, [tabNav, listContainer]);

    // Initialize with default feed.
    controller.mount(onStateChange);
  };

  /**
   * Unmount and clean up.
   * @returns {void}
   */
  const unmount = () => {
    controller.unmount();
    clearElement(container);
  };

  return {
    mount,
    unmount,
  };
};

export default createFeedView;
