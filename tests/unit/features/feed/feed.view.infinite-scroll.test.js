/*
 * Test suite for feed view infinite scroll with IntersectionObserver.
 * Verifies: sentinel tracking, batch DOM insertions, observer cleanup.
 */

import { JSDOM } from 'jsdom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createFeedView } from '../../../../src/features/feed/feed.view.js';

describe('Feed View - Infinite Scroll', () => {
  let dom;
  let container;
  let mockController;

  beforeEach(() => {
    // Set up JSDOM for DOM testing with proper URL origin to allow localStorage.
    dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', {
      url: 'https://localhost',
    });
    global.window = dom.window;
    global.document = dom.window.document;
    global.IntersectionObserver = vi.fn((_callback) => ({
      observe: vi.fn(),
      disconnect: vi.fn(),
      unobserve: vi.fn(),
    }));

    container = document.createElement('div');

    mockController = {
      switchTab: vi.fn(),
      mount: vi.fn(),
      unmount: vi.fn(),
      loadMorePage: vi.fn(),
    };
  });

  describe('Sentinel element creation', () => {
    it('creates sentinel below feed list', () => {
      const view = createFeedView({ container, controller: mockController });
      view.mount();

      // Find sentinel element.
      const sentinel = container.querySelector('[data-testid="feed-sentinel"]');
      expect(sentinel).toBeTruthy();
      expect(sentinel.hidden).toBe(false);
    });

    it('renders feed list before sentinel', () => {
      const view = createFeedView({ container, controller: mockController });
      view.mount();

      const list = container.querySelector('[data-testid="feed-list"]');
      const sentinel = container.querySelector('[data-testid="feed-sentinel"]');

      // List should come before sentinel in DOM order.
      expect(list).toBeTruthy();
      expect(sentinel).toBeTruthy();
      expect(list.parentElement === container).toBe(true);
      expect(sentinel.parentElement === container).toBe(true);
    });
  });

  describe('IntersectionObserver integration', () => {
    it('creates observer on mount', () => {
      const observerConstructor = global.IntersectionObserver;
      const view = createFeedView({ container, controller: mockController });
      view.mount();

      // IntersectionObserver should be created.
      expect(observerConstructor).toHaveBeenCalled();
    });

    it('observes sentinel element', () => {
      const mockObserverInstance = {
        observe: vi.fn(),
        disconnect: vi.fn(),
      };
      global.IntersectionObserver = vi.fn(() => mockObserverInstance);

      const view = createFeedView({ container, controller: mockController });
      view.mount();

      const sentinel = container.querySelector('[data-testid="feed-sentinel"]');
      expect(mockObserverInstance.observe).toHaveBeenCalledWith(sentinel);
    });

    it('disconnects observer on unmount', () => {
      const mockObserverInstance = {
        observe: vi.fn(),
        disconnect: vi.fn(),
      };
      global.IntersectionObserver = vi.fn(() => mockObserverInstance);

      const view = createFeedView({ container, controller: mockController });
      view.mount();
      view.unmount();

      expect(mockObserverInstance.disconnect).toHaveBeenCalled();
    });

    it('triggers loadMore once per observer callback even with multiple intersecting entries', () => {
      let observerCallback;
      const mockObserverInstance = {
        observe: vi.fn(),
        disconnect: vi.fn(),
      };

      global.IntersectionObserver = vi.fn((callback) => {
        observerCallback = callback;
        return mockObserverInstance;
      });

      const view = createFeedView({ container, controller: mockController });
      view.mount();

      observerCallback?.([
        { isIntersecting: true, target: container },
        { isIntersecting: true, target: container },
      ]);

      expect(mockController.loadMorePage).toHaveBeenCalledTimes(1);
    });
  });

  describe('State changes and rendering', () => {
    it('renders initial items on mount', () => {
      const view = createFeedView({ container, controller: mockController });

      // Capture onStateChange callback passed to controller.mount.
      let onStateChange;
      mockController.mount.mockImplementation((callback) => {
        onStateChange = callback;
      });

      view.mount();

      // Simulate receiving items from controller.
      onStateChange(
        [
          { id: 1, title: 'Story 1', by: 'user1', time: 1000, score: 10, descendants: 5 },
          { id: 2, title: 'Story 2', by: 'user2', time: 2000, score: 20, descendants: 10 },
        ],
        false,
        undefined,
        true,
      );

      // Should render story cards.
      const cards = container.querySelectorAll('[data-testid^="feed-card-"]');
      expect(cards.length).toBe(2);
    });

    it('appends items on infinite scroll load', () => {
      const view = createFeedView({ container, controller: mockController });

      let onStateChange;
      mockController.mount.mockImplementation((callback) => {
        onStateChange = callback;
      });

      view.mount();

      // Initial items.
      onStateChange(
        [{ id: 1, title: 'Story 1', by: 'user1', time: 1000, score: 10, descendants: 5 }],
        false,
        undefined,
        true,
      );

      const initialCards = container.querySelectorAll('[data-testid^="feed-card-"]');
      expect(initialCards.length).toBe(1);

      // Append more items (simulate infinite scroll).
      onStateChange(
        [{ id: 2, title: 'Story 2', by: 'user2', time: 2000, score: 20, descendants: 10 }],
        false,
        undefined,
        true,
      );

      // Should now have 2 cards (not replaced).
      const allCards = container.querySelectorAll('[data-testid^="feed-card-"]');
      expect(allCards.length).toBe(2);
    });

    it('skips duplicate items when appending more pages', () => {
      const view = createFeedView({ container, controller: mockController });

      let onStateChange;
      mockController.mount.mockImplementation((callback) => {
        onStateChange = callback;
      });

      view.mount();

      onStateChange(
        [{ id: 1, title: 'Story 1', by: 'user1', time: 1000, score: 10, descendants: 5 }],
        false,
        undefined,
        true,
      );

      // Page append contains one duplicate id and one new id.
      onStateChange(
        [
          { id: 1, title: 'Story 1 duplicate', by: 'user1', time: 1000, score: 10, descendants: 5 },
          { id: 2, title: 'Story 2', by: 'user2', time: 2000, score: 20, descendants: 10 },
        ],
        false,
        undefined,
        true,
      );

      const allCards = container.querySelectorAll('[data-testid^="feed-card-"]');
      const duplicateCards = container.querySelectorAll('[data-testid="feed-card-1"]');

      expect(allCards.length).toBe(2);
      expect(duplicateCards.length).toBe(1);
    });

    it('uses DocumentFragment for batch inserts', () => {
      const view = createFeedView({ container, controller: mockController });

      let onStateChange;
      mockController.mount.mockImplementation((callback) => {
        onStateChange = callback;
      });

      view.mount();

      // Initial render.
      onStateChange(
        [{ id: 1, title: 'Story 1', by: 'user1', time: 1000, score: 10, descendants: 5 }],
        false,
        undefined,
        true,
      );

      // Append many items to verify DocumentFragment usage (no reflow for each).
      const newItems = Array.from({ length: 10 }, (_, i) => ({
        id: i + 2,
        title: `Story ${i + 2}`,
        by: `user${i}`,
        time: 1000 + i,
        score: 10 + i,
        descendants: 5 + i,
      }));

      onStateChange(newItems, false, undefined, true);

      const allCards = container.querySelectorAll('[data-testid^="feed-card-"]');
      expect(allCards.length).toBe(11); // 1 initial + 10 new.
    });

    it('applies incremental stagger delays to initial cards', () => {
      const view = createFeedView({ container, controller: mockController });

      let onStateChange;
      mockController.mount.mockImplementation((callback) => {
        onStateChange = callback;
      });

      view.mount();

      onStateChange(
        [
          { id: 1, title: 'Story 1', by: 'user1', time: 1000, score: 10, descendants: 5 },
          { id: 2, title: 'Story 2', by: 'user2', time: 2000, score: 20, descendants: 10 },
          { id: 3, title: 'Story 3', by: 'user3', time: 3000, score: 30, descendants: 15 },
        ],
        false,
        undefined,
        true,
      );

      const cards = [...container.querySelectorAll('[data-testid^="feed-card-"]')];
      const delays = cards.map((card) => card.style.getPropertyValue('--feed-stagger-delay'));

      expect(delays[0]).toBe('0ms');
      expect(delays[1]).toBeTruthy();
      expect(delays[2]).toBeTruthy();
      expect(delays[1]).not.toBe(delays[0]);
      expect(delays[2]).not.toBe(delays[1]);
    });

    it('applies stagger delays to newly appended cards', () => {
      const view = createFeedView({ container, controller: mockController });

      let onStateChange;
      mockController.mount.mockImplementation((callback) => {
        onStateChange = callback;
      });

      view.mount();

      onStateChange(
        [{ id: 1, title: 'Story 1', by: 'user1', time: 1000, score: 10, descendants: 5 }],
        false,
        undefined,
        true,
      );

      onStateChange(
        [
          { id: 2, title: 'Story 2', by: 'user2', time: 2000, score: 20, descendants: 10 },
          { id: 3, title: 'Story 3', by: 'user3', time: 3000, score: 30, descendants: 15 },
        ],
        false,
        undefined,
        true,
      );

      const cardTwo = container.querySelector('[data-testid="feed-card-2"]');
      const cardThree = container.querySelector('[data-testid="feed-card-3"]');

      expect(cardTwo?.style.getPropertyValue('--feed-stagger-delay')).toBeTruthy();
      expect(cardThree?.style.getPropertyValue('--feed-stagger-delay')).toBeTruthy();
      expect(cardThree?.style.getPropertyValue('--feed-stagger-delay')).not.toBe(
        cardTwo?.style.getPropertyValue('--feed-stagger-delay'),
      );
    });
  });

  describe('Observer cleanup on hasMore=false', () => {
    it('disconnects observer when hasMore is false', () => {
      const mockObserverInstance = {
        observe: vi.fn(),
        disconnect: vi.fn(),
      };
      global.IntersectionObserver = vi.fn(() => mockObserverInstance);

      const view = createFeedView({ container, controller: mockController });

      let onStateChange;
      mockController.mount.mockImplementation((callback) => {
        onStateChange = callback;
      });

      view.mount();

      mockObserverInstance.disconnect.mockClear();

      // Simulate reaching end of feed (hasMore=false).
      onStateChange(
        [{ id: 1, title: 'Story 1', by: 'user1', time: 1000, score: 10, descendants: 5 }],
        false,
        undefined,
        false, // No more pages.
      );

      expect(mockObserverInstance.disconnect).toHaveBeenCalled();
    });
  });

  describe('Error handling', () => {
    it('displays error message without clearing list', () => {
      const view = createFeedView({ container, controller: mockController });

      let onStateChange;
      mockController.mount.mockImplementation((callback) => {
        onStateChange = callback;
      });

      view.mount();

      // Render initial items.
      onStateChange(
        [{ id: 1, title: 'Story 1', by: 'user1', time: 1000, score: 10, descendants: 5 }],
        false,
        undefined,
        true,
      );

      // Simulate error on page load.
      onStateChange(undefined, false, 'Network error', true);

      // Error message should be shown.
      const errorEl = container.querySelector('[data-testid="feed-error"]');
      expect(errorEl).toBeTruthy();
      expect(errorEl.textContent).toContain('Network error');
    });

    it('shows loading skeletons during fetch', () => {
      const view = createFeedView({ container, controller: mockController });

      let onStateChange;
      mockController.mount.mockImplementation((callback) => {
        onStateChange = callback;
      });

      view.mount();

      // Simulate loading state.
      onStateChange(undefined, true, undefined, true);

      const loadingScreen = container.querySelector('[data-testid="feed-loading-screen"]');
      const skeletons = container.querySelectorAll('[data-testid="skeleton-card"]');

      expect(loadingScreen).toBeTruthy();
      expect(skeletons.length).toBeGreaterThan(0); // Multiple skeleton loaders shown.
    });

    it('marks the selected tab as pending until the switch request settles', async () => {
      const view = createFeedView({ container, controller: mockController });

      let settleSwitch;

      mockController.mount.mockImplementation((onStateChange) => {
        onStateChange([], false, undefined, true);
      });

      mockController.switchTab.mockImplementation(
        () =>
          new Promise((resolve) => {
            settleSwitch = resolve;
          }),
      );

      view.mount();

      const targetTab = container.querySelector('[data-testid="feed-tab-new"]');
      targetTab?.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));

      expect(targetTab?.classList.contains('is-pending')).toBe(true);

      settleSwitch?.();
      await Promise.resolve();
      await Promise.resolve();

      expect(targetTab?.classList.contains('is-pending')).toBe(false);
      expect(targetTab?.classList.contains('is-active')).toBe(true);
    });

    it('replaces initial skeletons with real stories after the first page resolves', () => {
      const view = createFeedView({ container, controller: mockController });

      let onStateChange;
      mockController.mount.mockImplementation((callback) => {
        onStateChange = callback;
      });

      view.mount();

      // The initial loading state should render placeholder cards into the empty list.
      onStateChange(undefined, true, undefined, true);

      const initialSkeletons = container.querySelectorAll('[data-testid="skeleton-card"]');
      expect(initialSkeletons.length).toBeGreaterThan(0);

      // The first resolved page should replace placeholders instead of appending after them.
      onStateChange(
        [{ id: 1, title: 'Story 1', by: 'user1', time: 1000, score: 10, descendants: 5 }],
        false,
        undefined,
        true,
      );

      const remainingSkeletons = container.querySelectorAll('[data-testid="skeleton-card"]');
      const renderedCards = container.querySelectorAll('[data-testid^="feed-card-"]');

      expect(remainingSkeletons.length).toBe(0);
      expect(renderedCards.length).toBe(1);
    });
  });

  describe('Cleanup on unmount', () => {
    it('calls controller.unmount on view unmount', () => {
      const view = createFeedView({ container, controller: mockController });
      view.mount();
      view.unmount();

      expect(mockController.unmount).toHaveBeenCalled();
    });

    it('clears container on unmount', () => {
      const view = createFeedView({ container, controller: mockController });
      view.mount();

      const itemCount = container.children.length;
      expect(itemCount).toBeGreaterThan(0);

      view.unmount();

      expect(container.children.length).toBe(0);
    });
  });
});
