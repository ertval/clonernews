import './app.css';

import { createGetItemUseCase } from './core/use-cases/get-item.js';
import { createPollUpdatesUseCase } from './core/use-cases/poll-updates.js';
import { createLiveBannerController } from './features/live-banner/live-banner.controller.js';
import { createLiveBannerView } from './features/live-banner/live-banner.view.js';
import { createPostDetailController } from './features/post-detail/post-detail.controller.js';
import {
  createLoadingPostDetailState,
  toPostDetailRenderState,
} from './features/post-detail/post-detail.render-state.js';
import { createPostDetailView } from './features/post-detail/post-detail.view.js';
import { createHnApiAdapter } from './infra/hn-api-adapter.js';
import {
  getElementById,
  isHtmlElement,
  replaceElementChildren,
  setDocumentTitle,
} from './shared/dom-helpers.js';
import { createHashRouter } from './shared/router.js';

// The app title resets on feed transitions so placeholder and detail routes share one stable baseline.
const APP_TITLE = 'clonernews';

// Production defaults for controllers and use-cases.
const createDefaultHnApiAdapter = () => createHnApiAdapter();

const createDefaultListItemsUseCase = () =>
  createListItemsUseCase({
    api: createDefaultHnApiAdapter(),
  });

const createDefaultFeedController = () =>
  createFeedController({
    listItems: createDefaultListItemsUseCase(),
  });

const createDefaultGetItemUseCase = () =>
  createGetItemUseCase({
    api: createDefaultHnApiAdapter(),
  });

const createDefaultPostDetailController = () =>
  createPostDetailController({
    getItem: createGetItemUseCase({
      api: createHnApiAdapter(),
    }),
  });

// Live polling stays behind a core use-case so shell code consumes only explicit Result-driven contracts.
const createDefaultPollUpdates = () =>
  createPollUpdatesUseCase({
    api: createHnApiAdapter(),
  });

const ok = (data) => ({ ok: true, data });

/**
 * @param {{
 *   featureContainer?: HTMLElement | null,
 *   router?: ReturnType<typeof createHashRouter>,
 *   feedController?: ReturnType<typeof createDefaultFeedController>,
 *   createFeedViewImpl?: typeof createFeedView,
 *   postDetailController?: { load(id: number): Promise<{ ok: true, data: object } | { ok: false, error: string, reason?: string }> },
 *   pollUpdates?: { poll(): Promise<{ ok: true, data: object } | { ok: false, error: string }>, subscribe(callback: (payload: object) => void): () => void },
 *   createPostDetailViewImpl?: typeof createPostDetailView,
 *   createLiveBannerViewImpl?: typeof createLiveBannerView,
 *   createLiveBannerControllerImpl?: typeof createLiveBannerController,
 * }=} dependencies
 * @returns {{ start(): void, stop(): void }}
 */
export const createApp = ({
  featureContainer = getElementById('app').querySelector('.app-feature'),
  router = createHashRouter(),
  feedController = createDefaultFeedController(),
  createFeedViewImpl = createFeedView,
  postDetailController = createDefaultPostDetailController(),
  createPostDetailViewImpl = createPostDetailView,
  pollUpdates = createDefaultPollUpdates(),
  createLiveBannerViewImpl = createLiveBannerView,
  createLiveBannerControllerImpl = createLiveBannerController,
} = {}) => {
  // Missing feature container prevents routing logic from crashing; graceful degradation for tests.
  if (!isHtmlElement(featureContainer)) {
    return {
      start() {},
      stop() {},
    };
  }

  let currentView = null;
  let currentLiveBannerView = null;
  let currentLiveBannerController = null;
  let unsubscribeRoute = null;
  let activeRouteToken = 0;

  // The refresh callback currently only acknowledges updates because feed-data hydration stays owned by Track B.
  const refreshFeed = async () => ok(undefined);

  // Banner teardown is centralized so route transitions never leak timers or button listeners.
  const clearLiveBanner = () => {
    currentLiveBannerController?.unmount?.();
    currentLiveBannerController = null;
    currentLiveBannerView?.destroy?.();
    currentLiveBannerView = null;
  };

  // Active feature views own listeners, so they are destroyed before route content is replaced.
  const clearCurrentView = () => {
    clearLiveBanner();
    currentView?.destroy?.();
    currentView = null;
  };

  // Banner wiring stays scoped to feed rendering so detail routes do not keep polling in the background.
  const createFeedBanner = () => {
    let bannerControllerRef = null;

    const bannerView = createLiveBannerViewImpl({
      onRefresh: () => {
        void bannerControllerRef?.refresh();
      },
    });

    bannerControllerRef = createLiveBannerControllerImpl({
      pollUpdates,
      view: bannerView,
      onRefresh: refreshFeed,
    });

    return {
      view: bannerView,
      controller: bannerControllerRef,
    };
  };

  // Feed rendering is intentionally tiny because Track B still owns the final feed shell and state restoration.
  const renderFeedRoute = () => {
    activeRouteToken += 1;
    clearCurrentView();
    setDocumentTitle(APP_TITLE);

    const feedBanner = createFeedBanner();
    currentLiveBannerView = feedBanner.view;
    currentLiveBannerController = feedBanner.controller;

    replaceElementChildren(root, feedBanner.view.element);

    if (feedPlaceholderTemplate !== null) {
      root.append(cloneDomNode(feedPlaceholderTemplate));
    }

    feedBanner.controller.mount();
  };

  // Item rendering mounts the feature skeleton immediately, then hydrates it once the controller resolves.
  const renderItemRoute = async (itemId) => {
    const routeToken = activeRouteToken + 1;
    activeRouteToken = routeToken;
    clearCurrentView();

    const view = createPostDetailViewImpl({
      onBack: () => {
        router.navigate('/');
      },
    });

    currentView = view;
    replaceElementChildren(featureContainer, view.element);
    view.render(createLoadingPostDetailState());

    const loadResult = await postDetailController.load(itemId);

    // Stale async results are ignored so rapid route changes do not repaint an outdated detail screen.
    if (routeToken !== activeRouteToken || currentView !== view) {
      return;
    }

    const renderState = toPostDetailRenderState(loadResult);
    view.render(renderState);
    setDocumentTitle(
      renderState.status === 'success'
        ? `${renderState.data.viewModel.title} · ${APP_TITLE}`
        : APP_TITLE,
    );
  };

  // Route composition stays thin by mapping the shared router contract directly to feed or detail rendering.
  const handleRoute = (route) => {
    if (route?.name === 'item' && Number.isInteger(route.params?.id)) {
      void renderItemRoute(route.params.id);
      return;
    }

    renderFeedRoute();
  };

  return {
    // Startup renders the initial route once and then subscribes to later routechange events.
    start() {
      setDocumentTitle(APP_TITLE);
      const initialRoute = router.start();
      unsubscribeRoute = router.subscribe((event) => {
        handleRoute(event.detail);
      });
      handleRoute(initialRoute);
    },
    // Stop removes route listeners and active view listeners so tests and future hot reloads clean up safely.
    stop() {
      activeRouteToken += 1;
      unsubscribeRoute?.();
      unsubscribeRoute = null;
      router.stop();
      clearCurrentView();
    },
  };
};

// The browser entrypoint auto-starts, while tests import createApp directly and control startup themselves.
if (import.meta.env.MODE !== 'test') {
  createApp().start();
}
