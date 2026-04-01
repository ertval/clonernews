import './app.css';

import { createGetItemUseCase } from './core/use-cases/get-item.js';
import { createPostDetailController } from './features/post-detail/post-detail.controller.js';
import {
  createLoadingPostDetailState,
  toPostDetailRenderState,
} from './features/post-detail/post-detail.render-state.js';
import { createPostDetailView } from './features/post-detail/post-detail.view.js';
import { createHnApiAdapter } from './infra/hn-api-adapter.js';
import { getElementById, replaceElementChildren, setDocumentTitle } from './shared/dom-helpers.js';
import { createHashRouter } from './shared/router.js';

// The app title resets on feed transitions so placeholder and detail routes share one stable baseline.
const APP_TITLE = 'clonernews';

// Shared boot content becomes the temporary feed surface until Track B lands the real feed implementation.
const cloneNode = (node) => (node instanceof Node ? node.cloneNode(true) : null);

// The production controller wires Track A's use-case and infra adapter into the Track C detail feature.
const createDefaultPostDetailController = () =>
  createPostDetailController({
    getItem: createGetItemUseCase({
      api: createHnApiAdapter(),
    }),
  });

/**
 * @param {{
 *   root?: HTMLElement | null,
 *   router?: ReturnType<typeof createHashRouter>,
 *   postDetailController?: { load(id: number): Promise<{ ok: true, data: object } | { ok: false, error: string, reason?: string }> },
 *   createPostDetailViewImpl?: typeof createPostDetailView,
 * }=} dependencies
 * @returns {{ start(): void, stop(): void }}
 */
export const createApp = ({
  root = getElementById('app'),
  router = createHashRouter(),
  postDetailController = createDefaultPostDetailController(),
  createPostDetailViewImpl = createPostDetailView,
} = {}) => {
  // Missing roots are tolerated so tests and partial shells can import the module without crashing.
  if (!(root instanceof HTMLElement)) {
    return {
      start() {},
      stop() {},
    };
  }

  // The initial shell doubles as the temporary feed route until Track B replaces it with the real feed UI.
  const feedPlaceholderTemplate = cloneNode(root.firstElementChild);
  let currentView = null;
  let unsubscribeRoute = null;
  let activeRouteToken = 0;

  // Active feature views own listeners, so they are destroyed before route content is replaced.
  const clearCurrentView = () => {
    currentView?.destroy?.();
    currentView = null;
  };

  // Feed rendering is intentionally tiny because Track B still owns the final feed shell and state restoration.
  const renderFeedRoute = () => {
    activeRouteToken += 1;
    clearCurrentView();
    setDocumentTitle(APP_TITLE);

    if (feedPlaceholderTemplate !== null) {
      replaceElementChildren(root, cloneNode(feedPlaceholderTemplate));
      return;
    }

    replaceElementChildren(root);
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
    replaceElementChildren(root, view.element);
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
