// @vitest-environment jsdom

// Main-app tests pin the thin route wiring between the shared router contract and the feed/post-detail features.
// Public API under test: createApp start/stop behavior for feed and item routes.
// Constraints: tests inject fake router/controller/view/feedView dependencies so no network or real shell code runs.
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../../src/main.js';

// Route fixtures stay tiny so each test can focus on one transition contract at a time.
const feedRoute = {
  name: 'feed',
  path: '/',
  params: {},
};

const itemRoute = {
  name: 'item',
  path: '/item/42',
  params: { id: 42 },
};

// Microtask flushing lets async route hydration settle before DOM assertions run.
const flushMicrotasks = async (turns = 4) => {
  for (let index = 0; index < turns; index += 1) {
    await Promise.resolve();
  }
};

// A tiny fake router keeps the tests focused on composition instead of real hashchange behavior.
const createFakeRouter = (initialRoute = feedRoute) => {
  let routeHandler = null;

  return {
    start: vi.fn(() => initialRoute),
    stop: vi.fn(),
    navigate: vi.fn(),
    subscribe: vi.fn((handler) => {
      routeHandler = handler;
      return () => {
        routeHandler = null;
      };
    }),
    emit(route) {
      routeHandler?.({ detail: route });
    },
  };
};

// Test container setup creates the app structure with feature container for routing.
const createTestContainer = () => {
  const app = document.createElement('div');
  app.id = 'app';

  const header = document.createElement('header');
  header.className = 'app-header';

  const main = document.createElement('main');
  main.className = 'app-main';

  const featureContainer = document.createElement('div');
  featureContainer.className = 'app-feature';

  main.append(featureContainer);
  app.append(header, main);
  document.body.replaceChildren(app);

  return featureContainer;
};

describe('main app route wiring', () => {
  it('mounts the post-detail flow when the initial route is an item', async () => {
    // Initial item routes should render loading first, then the mapped success state once data arrives.
    const featureContainer = createTestContainer();
    const router = createFakeRouter(itemRoute);
    const load = vi.fn(async () => ({
      ok: true,
      data: {
        item: { id: 42, type: 'story' },
        comments: [],
        viewModel: {
          id: 42,
          type: 'story',
          title: 'Route-wired story',
          author: 'alice',
          time: null,
          score: 5,
          url: null,
          hasUrl: false,
          text: '',
          hasText: false,
        },
      },
    }));
    const render = vi.fn();
    const destroy = vi.fn();
    const createPostDetailViewImpl = vi.fn(() => {
      const element = document.createElement('section');
      element.dataset.testid = 'fake-detail-view';
      return { element, render, destroy };
    });

    const app = createApp({
      featureContainer,
      router,
      postDetailController: { load },
      createPostDetailViewImpl,
    });

    app.start();
    await flushMicrotasks();

    expect(load).toHaveBeenCalledWith(42);
    expect(createPostDetailViewImpl).toHaveBeenCalledTimes(1);
    expect(render).toHaveBeenNthCalledWith(1, { status: 'loading' });
    expect(render).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        status: 'success',
        data: expect.objectContaining({
          viewModel: expect.objectContaining({
            title: 'Route-wired story',
          }),
        }),
      }),
    );
    expect(featureContainer.firstElementChild?.dataset.testid).toBe('fake-detail-view');

    app.stop();
  });

  it('mounts the feed view when routing to the feed route', async () => {
    // Feed routes should mount the feed view with the controller.
    const featureContainer = createTestContainer();
    const router = createFakeRouter(feedRoute);
    const mount = vi.fn();
    const unmount = vi.fn();
    const createFeedViewImpl = vi.fn(() => ({
      mount,
      unmount,
    }));

    const app = createApp({
      featureContainer,
      router,
      createFeedViewImpl,
    });

    app.start();
    await flushMicrotasks();

    expect(createFeedViewImpl).toHaveBeenCalledTimes(1);
    expect(mount).toHaveBeenCalledTimes(1);

    app.stop();
  });

  it('switches from detail to feed by unmounting detail and mounting feed', async () => {
    // Routing from item to feed should clean up the detail view and mount the feed.
    const featureContainer = createTestContainer();
    const router = createFakeRouter(itemRoute);
    const load = vi.fn(async () => ({
      ok: true,
      data: {
        item: { id: 42, type: 'job' },
        comments: [],
        viewModel: {
          id: 42,
          type: 'job',
          title: 'Route-wired job',
          author: 'team',
          time: null,
          score: null,
          url: null,
          hasUrl: false,
          text: '',
          hasText: false,
        },
      },
    }));
    const destroy = vi.fn();
    const createPostDetailViewImpl = vi.fn(() => {
      const element = document.createElement('section');
      element.dataset.testid = 'fake-detail-view';
      return {
        element,
        render: vi.fn(),
        destroy,
      };
    });

    const feedMount = vi.fn();
    const createFeedViewImpl = vi.fn(() => ({
      mount: feedMount,
      unmount: vi.fn(),
    }));

    const app = createApp({
      featureContainer,
      router,
      postDetailController: { load },
      createPostDetailViewImpl,
      createFeedViewImpl,
    });

    app.start();
    await flushMicrotasks();

    // Now route back to feed
    router.emit(feedRoute);
    await flushMicrotasks();

    expect(destroy).toHaveBeenCalledTimes(1);
    expect(feedMount).toHaveBeenCalledTimes(1); // mounted once when routing to feed

    app.stop();
  });
});
