// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';

import { createHashRouter } from '../../../src/shared/router.js';

describe('router', () => {
  it('parses the root and item routes', () => {
    const router = createHashRouter();

    expect(router.parseRoute('#/')).toEqual({
      name: 'feed',
      path: '/',
      params: {},
    });

    expect(router.parseRoute('#/item/42')).toEqual({
      name: 'item',
      path: '/item/42',
      params: { id: 42 },
    });
  });

  it('emits routechange when navigating', () => {
    const router = createHashRouter();
    const routes = [];

    const stopListening = router.subscribe((event) => {
      routes.push(event.detail);
    });

    router.start();
    router.navigate('/item/9');
    router.navigate('/');
    stopListening();
    router.stop();

    expect(routes.at(-1)).toEqual({
      name: 'feed',
      path: '/',
      params: {},
    });
    expect(routes.some((route) => route.name === 'item' && route.params.id === 9)).toBe(true);
  });
});
