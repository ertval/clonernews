const ROUTE_EVENT = 'routechange';

const normalizeHash = (value) => {
  if (!value || value === '#') {
    return '/';
  }

  return value.startsWith('#') ? value.slice(1) || '/' : value;
};

const parseRoute = (hash) => {
  const path = normalizeHash(hash).replace(/^\/?/, '/');

  if (path === '/' || path === '') {
    return {
      name: 'feed',
      path: '/',
      params: {},
    };
  }

  const itemMatch = path.match(/^\/item\/(\d+)$/);

  if (itemMatch) {
    return {
      name: 'item',
      path: `/item/${itemMatch[1]}`,
      params: {
        id: Number(itemMatch[1]),
      },
    };
  }

  return {
    name: 'not-found',
    path,
    params: {},
  };
};

export const createHashRouter = ({ target = window } = {}) => {
  let lastEmittedHash = null;

  const emitRoute = (hash = target.location.hash, force = false) => {
    const normalizedHash = normalizeHash(hash);

    if (!force && normalizedHash === lastEmittedHash) {
      return parseRoute(normalizedHash);
    }

    lastEmittedHash = normalizedHash;
    const route = parseRoute(normalizedHash);

    target.dispatchEvent(
      new CustomEvent(ROUTE_EVENT, {
        detail: route,
      }),
    );

    return route;
  };

  const handleHashChange = () => {
    emitRoute(target.location.hash);
  };

  return {
    start() {
      target.addEventListener('hashchange', handleHashChange);
      return emitRoute(target.location.hash, true);
    },
    stop() {
      target.removeEventListener('hashchange', handleHashChange);
    },
    navigate(path) {
      const nextHash = path.startsWith('#') ? path : `#${path.startsWith('/') ? path : `/${path}`}`;
      target.location.hash = nextHash;
      return emitRoute(nextHash, true);
    },
    getCurrentRoute() {
      return parseRoute(target.location.hash);
    },
    subscribe(handler) {
      target.addEventListener(ROUTE_EVENT, handler);
      return () => target.removeEventListener(ROUTE_EVENT, handler);
    },
    parseRoute,
  };
};
