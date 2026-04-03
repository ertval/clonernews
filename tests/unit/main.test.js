// @vitest-environment jsdom

// Main-app tests pin the route wiring between the shared router contract and the feed/detail/live-banner features.
// Public API under test: createApp start/stop behavior for feed and item routes.
// Constraints: tests inject fake router, controller, and view dependencies so no network or real shell code runs.
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../../src/main.js';

// Route fixtures stay tiny so each test can focus on one transition contract at a time.
const feedRoute = {
  name: 'feed',
  path: '/',
  params: {},
};

const newFeedRoute = {
  name: 'feed',
  path: '/feed/new',
  params: { type: 'new' },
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

// Test container creation mirrors the app shell structure without depending on index.html.
const createTestContainer = () => {
  const app = document.createElement('div');
  app.id = 'app';

  const featureContainer = document.createElement('div');
  featureContainer.className = 'app-feature';

  const bootScreen = document.createElement('main');
  bootScreen.className = 'boot-screen';
  bootScreen.dataset.testid = 'boot-screen';
  bootScreen.textContent = 'Boot screen';

  featureContainer.append(bootScreen);
  app.append(featureContainer);
  document.body.replaceChildren(app);

  return featureContainer;
};

// Feed harness keeps app-shell tests deterministic by avoiding the real feed implementation.
const createFeedHarness = () => {
  const mount = vi.fn();
  const unmount = vi.fn();
  const selectTab = vi.fn(async () => {});
  const refresh = vi.fn(async () => {});

  const createFeedViewImpl = vi.fn(({ container }) => {
    const element = document.createElement('section');
    element.dataset.testid = 'feed-view';

    mount.mockImplementation(() => {
      container.replaceChildren(element);
    });

    unmount.mockImplementation(() => {
      element.remove();
    });

    return { mount, unmount, selectTab, refresh };
  });

  return {
    createFeedViewImpl,
    feedController: {
      switchTab: vi.fn(),
      mount: vi.fn(),
      unmount: vi.fn(),
      loadMorePage: vi.fn(),
    },
    mount,
    refresh,
    selectTab,
    unmount,
  };
};

// Banner harness keeps app-shell tests deterministic by avoiding real poll timers and network adapters.
const createLiveBannerHarness = () => {
  const mount = vi.fn();
  const unmount = vi.fn();
  const refresh = vi.fn(async () => ({ ok: true, data: undefined }));
  const destroy = vi.fn();

  return {
    createLiveBannerViewImpl: vi.fn(() => {
      const element = document.createElement('section');
      element.dataset.testid = 'live-banner';
      return {
        element,
        render: vi.fn(),
        destroy,
      };
    }),
    createLiveBannerControllerImpl: vi.fn(() => ({
      mount,
      unmount,
      refresh,
    })),
    pollUpdates: {
      poll: vi.fn(async () => ({ ok: true, data: {} })),
      subscribe: vi.fn(() => () => {}),
    },
    destroy,
    mount,
    refresh,
    unmount,
  };
};

describe('main app route wiring', () => {
  it('mounts the post-detail flow when the initial route is an item', async () => {
    // Initial item routes should render loading first, then the mapped success state once data arrives.
    const featureContainer = createTestContainer();
    const feedHarness = createFeedHarness();
    const liveBannerHarness = createLiveBannerHarness();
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
      feedController: feedHarness.feedController,
      createFeedViewImpl: feedHarness.createFeedViewImpl,
      postDetailController: { load },
      createPostDetailViewImpl,
      pollUpdates: liveBannerHarness.pollUpdates,
      createLiveBannerViewImpl: liveBannerHarness.createLiveBannerViewImpl,
      createLiveBannerControllerImpl: liveBannerHarness.createLiveBannerControllerImpl,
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
    expect(featureContainer.querySelector('[data-testid="fake-detail-view"]')).not.toBeNull();
    expect(feedHarness.mount).not.toHaveBeenCalled();
    expect(liveBannerHarness.mount).not.toHaveBeenCalled();

    app.stop();
  });

  it('mounts the feed view and live banner when the initial route is feed', async () => {
    // Feed routes should compose the banner above the feed content and mount both pieces together.
    const featureContainer = createTestContainer();
    const feedHarness = createFeedHarness();
    const liveBannerHarness = createLiveBannerHarness();
    const router = createFakeRouter(feedRoute);

    const app = createApp({
      featureContainer,
      router,
      feedController: feedHarness.feedController,
      createFeedViewImpl: feedHarness.createFeedViewImpl,
      pollUpdates: liveBannerHarness.pollUpdates,
      createLiveBannerViewImpl: liveBannerHarness.createLiveBannerViewImpl,
      createLiveBannerControllerImpl: liveBannerHarness.createLiveBannerControllerImpl,
    });

    app.start();
    await flushMicrotasks();

    expect(feedHarness.createFeedViewImpl).toHaveBeenCalledTimes(1);
    expect(feedHarness.mount).toHaveBeenCalledTimes(1);
    expect(liveBannerHarness.createLiveBannerControllerImpl).toHaveBeenCalledTimes(1);
    expect(liveBannerHarness.mount).toHaveBeenCalledTimes(1);
    expect(featureContainer.querySelector('[data-testid="app-feed-route"]')).not.toBeNull();
    expect(featureContainer.querySelector('[data-testid="app-feed-banner"]')).not.toBeNull();
    expect(featureContainer.querySelector('[data-testid="feed-view"]')).not.toBeNull();
    expect(featureContainer.querySelector('[data-testid="live-banner"]')).not.toBeNull();

    app.stop();

    expect(feedHarness.unmount).toHaveBeenCalledTimes(1);
    expect(liveBannerHarness.unmount).toHaveBeenCalledTimes(1);
    expect(liveBannerHarness.destroy).toHaveBeenCalledTimes(1);
  });

  it('hydrates feed route type from URL so refresh keeps the selected tab', async () => {
    const featureContainer = createTestContainer();
    const feedHarness = createFeedHarness();
    const liveBannerHarness = createLiveBannerHarness();
    const router = createFakeRouter(newFeedRoute);

    const app = createApp({
      featureContainer,
      router,
      feedController: feedHarness.feedController,
      createFeedViewImpl: feedHarness.createFeedViewImpl,
      pollUpdates: liveBannerHarness.pollUpdates,
      createLiveBannerViewImpl: liveBannerHarness.createLiveBannerViewImpl,
      createLiveBannerControllerImpl: liveBannerHarness.createLiveBannerControllerImpl,
    });

    app.start();
    await flushMicrotasks();

    expect(feedHarness.mount).toHaveBeenCalledTimes(1);
    expect(feedHarness.selectTab).toHaveBeenCalledWith('new');

    app.stop();
  });

  it('switches from detail to feed by unmounting the detail view and mounting the feed shell', async () => {
    // Routing from item to feed should clean up the detail view before the banner and feed are mounted.
    const featureContainer = createTestContainer();
    const feedHarness = createFeedHarness();
    const liveBannerHarness = createLiveBannerHarness();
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

    const app = createApp({
      featureContainer,
      router,
      feedController: feedHarness.feedController,
      createFeedViewImpl: feedHarness.createFeedViewImpl,
      postDetailController: { load },
      createPostDetailViewImpl,
      pollUpdates: liveBannerHarness.pollUpdates,
      createLiveBannerViewImpl: liveBannerHarness.createLiveBannerViewImpl,
      createLiveBannerControllerImpl: liveBannerHarness.createLiveBannerControllerImpl,
    });

    app.start();
    await flushMicrotasks();

    router.emit(feedRoute);
    await flushMicrotasks();

    expect(destroy).toHaveBeenCalledTimes(1);
    expect(feedHarness.mount).toHaveBeenCalledTimes(1);
    expect(liveBannerHarness.mount).toHaveBeenCalledTimes(1);
    expect(featureContainer.querySelector('[data-testid="app-feed-route"]')).not.toBeNull();
    expect(featureContainer.querySelector('[data-testid="feed-view"]')).not.toBeNull();
    expect(featureContainer.querySelector('[data-testid="live-banner"]')).not.toBeNull();

    app.stop();

    expect(feedHarness.unmount).toHaveBeenCalledTimes(1);
    expect(liveBannerHarness.unmount).toHaveBeenCalledTimes(1);
    expect(liveBannerHarness.destroy).toHaveBeenCalledTimes(1);
  });

  it('lets sticky header tabs route from detail and apply the selected feed tab', async () => {
    // Header tabs must remain interactive on detail routes and carry the chosen feed type into feed mount.
    document.body.innerHTML = `
      <div id="app">
        <header>
          <button type="button" data-feed-type="top" data-testid="feed-tab-top">Top</button>
          <button type="button" data-feed-type="new" data-testid="feed-tab-new">New</button>
          <button type="button" data-feed-type="job" data-testid="feed-tab-jobs">Jobs</button>
          <button type="button" data-feed-type="poll" data-testid="feed-tab-polls">Polls</button>
          <button type="button" data-feed-type="ask" data-testid="feed-tab-ask">Ask HN</button>
          <button type="button" data-feed-type="show" data-testid="feed-tab-show">Show HN</button>
          <button type="button" data-feed-type="updated" data-testid="feed-tab-updated">Updated</button>
        </header>
        <div class="app-feature"></div>
      </div>
    `;

    const featureContainer = document.querySelector('.app-feature');
    const feedHarness = createFeedHarness();
    const liveBannerHarness = createLiveBannerHarness();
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

    const app = createApp({
      featureContainer,
      router,
      feedController: feedHarness.feedController,
      createFeedViewImpl: feedHarness.createFeedViewImpl,
      postDetailController: { load },
      pollUpdates: liveBannerHarness.pollUpdates,
      createLiveBannerViewImpl: liveBannerHarness.createLiveBannerViewImpl,
      createLiveBannerControllerImpl: liveBannerHarness.createLiveBannerControllerImpl,
    });

    app.start();
    await flushMicrotasks();

    const newTab = document.querySelector('[data-testid="feed-tab-new"]');
    newTab?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(router.navigate).toHaveBeenCalledWith('/feed/new');

    router.emit(newFeedRoute);
    await flushMicrotasks();

    expect(feedHarness.mount).toHaveBeenCalledTimes(1);
    expect(feedHarness.selectTab).toHaveBeenCalledWith('new');

    app.stop();
  });

  it('wires live-banner refresh to an active feed refresh callback', async () => {
    // Refreshing from the banner must trigger a real feed reload instead of only clearing banner state.
    const featureContainer = createTestContainer();
    const feedHarness = createFeedHarness();
    const liveBannerHarness = createLiveBannerHarness();
    const router = createFakeRouter(feedRoute);

    const app = createApp({
      featureContainer,
      router,
      feedController: feedHarness.feedController,
      createFeedViewImpl: feedHarness.createFeedViewImpl,
      pollUpdates: liveBannerHarness.pollUpdates,
      createLiveBannerViewImpl: liveBannerHarness.createLiveBannerViewImpl,
      createLiveBannerControllerImpl: liveBannerHarness.createLiveBannerControllerImpl,
    });

    app.start();
    await flushMicrotasks();

    const liveBannerControllerDependencies =
      liveBannerHarness.createLiveBannerControllerImpl.mock.calls[0]?.[0];

    const refreshResult = await liveBannerControllerDependencies?.onRefresh?.();
    const secondRefreshResult = await liveBannerControllerDependencies?.onRefresh?.();

    expect(refreshResult).toEqual({ ok: true, data: undefined });
    expect(secondRefreshResult).toEqual({ ok: true, data: undefined });
    expect(feedHarness.refresh).toHaveBeenCalledTimes(2);

    app.stop();
  });
});
