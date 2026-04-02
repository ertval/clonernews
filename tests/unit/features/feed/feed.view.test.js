// @vitest-environment jsdom

/*
 * Purpose: Verify feed-view card title links enforce safe external URL protocols.
 * Public API: createFeedView mount behavior and rendered data-testid DOM contract.
 * Notes: Tests keep controller mocks minimal so URL trust-boundary behavior is isolated.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createFeedView } from '../../../../src/features/feed/feed.view.js';

// Mock IntersectionObserver for mount tests.
beforeEach(() => {
  global.IntersectionObserver = vi.fn(() => ({
    observe: vi.fn(),
    disconnect: vi.fn(),
    unobserve: vi.fn(),
  }));
});

// Test-id lookup is centralized so assertions target the same public selectors used by e2e tests.
const getByTestId = (root, testId) => root.querySelector(`[data-testid="${testId}"]`);

// Controller factory keeps the view test focused on rendering outcomes rather than use-case plumbing.
const createControllerMock = (items) => {
  return {
    // Mount callback simulates an already-resolved feed so the view renders cards synchronously in the test.
    // New signature: onStateChange(items, isLoading, error, hasMore)
    mount: vi.fn((onStateChange) => {
      onStateChange(items, false, undefined, true);
    }),
    // Tab switching returns a resolved promise because the view click handler awaits this method.
    switchTab: vi.fn(async (_tabType, onStateChange) => {
      onStateChange(items, false, undefined, true);
    }),
    // Unmount exists for API completeness and to keep teardown assertions available if needed later.
    unmount: vi.fn(),
  };
};

describe('feed view url safety', () => {
  it('renders a detail link plus safe external source anchor when the item url uses https', () => {
    const container = document.createElement('section');
    const controller = createControllerMock([
      { id: 1, title: 'Safe story', url: 'https://example.com/path', by: 'alice', time: 0 },
    ]);

    const view = createFeedView({ container, controller });
    view.mount();

    const detailLink = getByTestId(container, 'post-link');
    const sourceLink = getByTestId(container, 'card-title-link');

    expect(detailLink?.getAttribute('href')).toBe('#/item/1');
    expect(sourceLink?.getAttribute('href')).toBe('https://example.com/path');

    view.unmount();
  });

  it('hides the external source link when the item url uses an unsafe protocol', () => {
    const container = document.createElement('section');
    const controller = createControllerMock([
      { id: 2, title: 'Unsafe story', url: 'javascript:alert(1)', by: 'bob', time: 0 },
    ]);

    const view = createFeedView({ container, controller });
    view.mount();

    const detailLink = getByTestId(container, 'post-link');
    const sourceLink = getByTestId(container, 'card-title-link');

    expect(detailLink?.getAttribute('href')).toBe('#/item/2');
    expect(sourceLink).toBeNull();

    view.unmount();
  });
});
