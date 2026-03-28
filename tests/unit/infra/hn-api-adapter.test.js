import { afterEach, describe, expect, it, vi } from 'vitest';

import { createHnApiAdapter } from '../../../src/infra/hn-api-adapter.js';

const createAbortError = () => {
  if (typeof DOMException === 'function') {
    return new DOMException('The operation was aborted.', 'AbortError');
  }

  const error = new Error('The operation was aborted.');
  error.name = 'AbortError';
  return error;
};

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

const expectOkResult = (result) => {
  expect(result).toHaveProperty('ok', true);
  expect(result).toHaveProperty('data');
};

const expectErrorResult = (result, messagePattern) => {
  expect(result).toHaveProperty('ok', false);
  expect(result).toHaveProperty('error');
  expect(String(result.error)).toMatch(messagePattern);
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('hn api adapter', () => {
  it('returns ok data for a successful item response', async () => {
    const item = {
      by: 'dhouston',
      id: 8863,
      score: 111,
      time: 1175714200,
      title: 'My YC app: Dropbox - Throw away your USB drive',
      type: 'story',
      url: 'http://www.getdropbox.com/u/2/screencast.html',
    };

    const fetchFn = vi.fn(async () => createJsonResponse(item));
    const adapter = createHnApiAdapter({ fetchFn });
    const result = await adapter.getItem(8863);

    expectOkResult(result);
    expect(result.data).toEqual(item);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(String(fetchFn.mock.calls[0][0])).toMatch(/\/item\/8863\.json/);
    expect(fetchFn.mock.calls[0][1]).toEqual(
      expect.objectContaining({ signal: expect.any(Object) }),
    );
  });

  it('returns an error result when request times out', async () => {
    vi.useFakeTimers();

    const fetchFn = vi.fn((_, init = {}) => {
      return new Promise((_, reject) => {
        const signal = init.signal;

        if (signal?.aborted) {
          reject(createAbortError());
          return;
        }

        signal?.addEventListener(
          'abort',
          () => {
            reject(createAbortError());
          },
          { once: true },
        );
      });
    });

    const adapter = createHnApiAdapter({ fetchFn });
    const resultPromise = adapter.getItem(12345);

    await vi.advanceTimersByTimeAsync(8100);
    const result = await resultPromise;

    expectErrorResult(result, /timed out|timeout|abort/i);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('returns an error result for malformed feed response payloads', async () => {
    const fetchFn = vi.fn(async () => createJsonResponse({ not: 'an-array' }));
    const adapter = createHnApiAdapter({ fetchFn });
    const result = await adapter.getFeedIds('top');

    expectErrorResult(result, /array|payload/i);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(String(fetchFn.mock.calls[0][0])).toMatch(/\/topstories\.json/);
  });

  it('returns an error result for non-ok status responses like 404', async () => {
    const fetchFn = vi.fn(async () => createJsonResponse({ error: 'Not Found' }, { status: 404 }));
    const adapter = createHnApiAdapter({ fetchFn });
    const result = await adapter.getFeedIds('job');

    expectErrorResult(result, /404|status/i);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('returns an error result when fetch rejects with a network failure', async () => {
    const fetchFn = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });

    const adapter = createHnApiAdapter({ fetchFn });
    const result = await adapter.getFeedIds('new');

    expectErrorResult(result, /failed to fetch|network/i);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('returns an error result when the request is explicitly aborted', async () => {
    const fetchFn = vi.fn(async () => {
      throw createAbortError();
    });

    const adapter = createHnApiAdapter({ fetchFn });
    const result = await adapter.getUpdates();

    expectErrorResult(result, /timed out|abort/i);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('uses cached data for repeated item lookups and skips the second network call', async () => {
    const item = {
      by: 'cache-user',
      id: 1001,
      score: 10,
      time: 1700000000,
      title: 'Cached item',
      type: 'story',
      url: 'https://example.com/cached',
    };

    const fetchFn = vi.fn(async () => createJsonResponse(item));
    const adapter = createHnApiAdapter({ fetchFn });
    const firstResult = await adapter.getItem(1001);
    const secondResult = await adapter.getItem(1001);

    expectOkResult(firstResult);
    expectOkResult(secondResult);
    expect(firstResult.data).toEqual(item);
    expect(secondResult.data).toEqual(item);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});
