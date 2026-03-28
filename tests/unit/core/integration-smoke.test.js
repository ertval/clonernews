import { afterEach, describe, expect, it, vi } from 'vitest';

import { createListItemsUseCase } from '../../../src/core/use-cases/list-items.js';
import { createPollUpdatesUseCase } from '../../../src/core/use-cases/poll-updates.js';
import { createHnApiAdapter } from '../../../src/infra/hn-api-adapter.js';

const HN_API_PATH_PREFIX = '/v0';

const createJsonResponse = (payload, options = {}) => {
  const status = options.status ?? 200;
  const contentType = options.contentType ?? 'application/json; charset=utf-8';

  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get(name) {
        return name.toLowerCase() === 'content-type' ? contentType : null;
      },
    },
    json: vi.fn(async () => payload),
  };
};

const createStoryItem = ({ id, time }) => ({
  id,
  type: 'story',
  time,
  title: `Story ${id}`,
  by: `user-${id}`,
});

const itemPath = (id) => `${HN_API_PATH_PREFIX}/item/${id}.json`;
const topStoriesPath = `${HN_API_PATH_PREFIX}/topstories.json`;
const updatesPath = `${HN_API_PATH_PREFIX}/updates.json`;

const createQueuedFetchMock = (queuedPayloadsByPath) => {
  const queueByPath = new Map(
    Object.entries(queuedPayloadsByPath).map(([path, payloads]) => [path, [...payloads]]),
  );

  return vi.fn(async (input) => {
    const requestPath = new URL(String(input)).pathname;
    const queue = queueByPath.get(requestPath);

    if (!queue || queue.length === 0) {
      throw new Error(`Unexpected fetch request for ${requestPath}.`);
    }

    const nextPayload = queue.shift();
    return createJsonResponse(nextPayload);
  });
};

const getRequestedPaths = (fetchFn) =>
  fetchFn.mock.calls.map(([input]) => new URL(String(input)).pathname);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('integration smoke: adapter + use-cases', () => {
  it('fresh load fetches feed ids, batch-fetches items, and returns sorted newest-first output', async () => {
    const fetchFn = createQueuedFetchMock({
      [topStoriesPath]: [[11, 12, 13, 14]],
      [itemPath(11)]: [createStoryItem({ id: 11, time: 100 })],
      [itemPath(12)]: [createStoryItem({ id: 12, time: 500 })],
      [itemPath(13)]: [createStoryItem({ id: 13, time: 300 })],
      [itemPath(14)]: [createStoryItem({ id: 14, time: 500 })],
    });

    const api = createHnApiAdapter({ fetchFn });
    const listItems = createListItemsUseCase({ api });

    const result = await listItems({ type: 'top', page: 1, limit: 4 });

    expect(result).toEqual(expect.objectContaining({ ok: true }));
    expect(result.data.hasMore).toBe(false);
    expect(result.data.items.map((item) => item.id)).toEqual([14, 12, 13, 11]);

    const requestedPaths = getRequestedPaths(fetchFn);
    expect(requestedPaths.filter((path) => path === topStoriesPath)).toHaveLength(1);
    expect(
      requestedPaths.filter((path) => path.startsWith(`${HN_API_PATH_PREFIX}/item/`)),
    ).toHaveLength(4);
  });

  it('second load reuses adapter cache so item network fetches are not repeated', async () => {
    const ids = [21, 22, 23];
    const fetchFn = createQueuedFetchMock({
      [topStoriesPath]: [ids, ids],
      [itemPath(21)]: [createStoryItem({ id: 21, time: 400 })],
      [itemPath(22)]: [createStoryItem({ id: 22, time: 300 })],
      [itemPath(23)]: [createStoryItem({ id: 23, time: 200 })],
    });

    const api = createHnApiAdapter({ fetchFn });
    const listItems = createListItemsUseCase({ api });

    const firstResult = await listItems({ type: 'top', page: 1, limit: 3 });
    const secondResult = await listItems({ type: 'top', page: 1, limit: 3 });

    expect(firstResult).toEqual(expect.objectContaining({ ok: true }));
    expect(secondResult).toEqual(expect.objectContaining({ ok: true }));
    expect(secondResult.data.items.map((item) => item.id)).toEqual([21, 22, 23]);

    const requestedPaths = getRequestedPaths(fetchFn);
    expect(requestedPaths.filter((path) => path === topStoriesPath)).toHaveLength(2);
    expect(requestedPaths.filter((path) => path === itemPath(21))).toHaveLength(1);
    expect(requestedPaths.filter((path) => path === itemPath(22))).toHaveLength(1);
    expect(requestedPaths.filter((path) => path === itemPath(23))).toHaveLength(1);
  });

  it('computes live-update diffs correctly across two poll cycles', async () => {
    const fetchFn = createQueuedFetchMock({
      [updatesPath]: [{ items: [301, 302, 303] }, { items: [302, 303, 304, 305] }],
    });

    const api = createHnApiAdapter({ fetchFn });
    let now = 1_000_000;

    const pollUpdates = createPollUpdatesUseCase({
      api,
      nowMs: () => now,
      minIntervalMs: 5_000,
    });

    const firstResult = await pollUpdates.poll();
    now += 5_000;
    const secondResult = await pollUpdates.poll();

    expect(firstResult).toEqual(expect.objectContaining({ ok: true }));
    expect(firstResult.data.isFirstPoll).toBe(true);
    expect(firstResult.data.newIds).toEqual([301, 302, 303]);
    expect(firstResult.data.currentIds).toEqual([301, 302, 303]);
    expect(firstResult.data.previousIds).toEqual([]);

    expect(secondResult).toEqual(expect.objectContaining({ ok: true }));
    expect(secondResult.data.isFirstPoll).toBe(false);
    expect(secondResult.data.newIds).toEqual([304, 305]);
    expect(secondResult.data.currentIds).toEqual([302, 303, 304, 305]);
    expect(secondResult.data.previousIds).toEqual([301, 302, 303]);

    const requestedPaths = getRequestedPaths(fetchFn);
    expect(requestedPaths.filter((path) => path === updatesPath)).toHaveLength(2);
  });
});
