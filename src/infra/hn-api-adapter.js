import { isHnItemType } from '../core/entities/item.js';

/**
 * @template T
 * @typedef {{ ok: true, data: T } | { ok: false, error: string }} Result
 */

/** @typedef {import('../core/interfaces/api-interface.js').ApiInterface} ApiInterface */
/** @typedef {import('../core/interfaces/storage-interface.js').StorageInterface} StorageInterface */

export const HN_API_BASE_URL = 'https://hacker-news.firebaseio.com/v0';
export const DEFAULT_FETCH_TIMEOUT_MS = 8000;

const FEED_ENDPOINT_BY_TYPE = Object.freeze({
  top: '/topstories.json',
  new: '/newstories.json',
  ask: '/askstories.json',
  show: '/showstories.json',
  job: '/jobstories.json',
});

const UPDATES_ENDPOINT = '/updates.json';

const FETCH_OPTIONS = Object.freeze({
  method: 'GET',
  mode: 'cors',
  credentials: 'omit',
  cache: 'no-store',
  redirect: 'follow',
  headers: Object.freeze({
    Accept: 'application/json',
  }),
});

const ok = (data) => ({ ok: true, data });
const err = (error) => ({ ok: false, error });

const isObjectRecord = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const isPositiveInteger = (value) => Number.isInteger(value) && value > 0;
const isNonNegativeInteger = (value) => Number.isInteger(value) && value >= 0;
const isInteger = (value) => Number.isInteger(value);
const isIntegerArray = (value) =>
  Array.isArray(value) && value.every((entry) => isPositiveInteger(entry));
const isJsonContentType = (value) => value.toLowerCase().includes('application/json');

const normalizeBaseUrl = (value) => {
  if (typeof value !== 'string') {
    return HN_API_BASE_URL;
  }

  const trimmedValue = value.trim();

  if (trimmedValue.length === 0) {
    return HN_API_BASE_URL;
  }

  return trimmedValue.endsWith('/') ? trimmedValue.slice(0, -1) : trimmedValue;
};

const toErrorMessage = (value) => {
  if (value instanceof Error) {
    return value.message;
  }

  if (typeof value === 'string' && value.length > 0) {
    return value;
  }

  return 'Unknown error.';
};

const isAbortError = (value) => value instanceof Error && value.name === 'AbortError';

const validateIdArray = (value, label) => {
  if (!Array.isArray(value)) {
    return err(`${label} must be an array.`);
  }

  if (!value.every((entry) => isPositiveInteger(entry))) {
    return err(`${label} must contain positive integer IDs only.`);
  }

  return ok(value);
};

const validateItemPayload = (value) => {
  if (!isObjectRecord(value)) {
    return err('Item payload must be an object.');
  }

  const item = /** @type {Record<string, unknown>} */ (value);

  if (!isPositiveInteger(item.id)) {
    return err('Item payload field "id" must be a positive integer.');
  }

  if (!isHnItemType(item.type)) {
    return err('Item payload field "type" is invalid.');
  }

  if ('by' in item && typeof item.by !== 'string') {
    return err('Item payload field "by" must be a string when provided.');
  }

  if ('time' in item && !isNonNegativeInteger(item.time)) {
    return err('Item payload field "time" must be a non-negative integer when provided.');
  }

  if ('text' in item && typeof item.text !== 'string') {
    return err('Item payload field "text" must be a string when provided.');
  }

  if ('kids' in item && !isIntegerArray(item.kids)) {
    return err('Item payload field "kids" must be an array of positive integer IDs when provided.');
  }

  if ('url' in item && typeof item.url !== 'string') {
    return err('Item payload field "url" must be a string when provided.');
  }

  if ('score' in item && !isInteger(item.score)) {
    return err('Item payload field "score" must be an integer when provided.');
  }

  if ('title' in item && typeof item.title !== 'string') {
    return err('Item payload field "title" must be a string when provided.');
  }

  if ('parts' in item && !isIntegerArray(item.parts)) {
    return err(
      'Item payload field "parts" must be an array of positive integer IDs when provided.',
    );
  }

  if ('descendants' in item && !isNonNegativeInteger(item.descendants)) {
    return err('Item payload field "descendants" must be a non-negative integer when provided.');
  }

  if ('parent' in item && !isPositiveInteger(item.parent)) {
    return err('Item payload field "parent" must be a positive integer when provided.');
  }

  const sanitizedItem = {
    id: item.id,
    type: item.type,
  };

  if (typeof item.by === 'string') {
    sanitizedItem.by = item.by;
  }

  if (typeof item.time === 'number') {
    sanitizedItem.time = item.time;
  }

  if (typeof item.text === 'string') {
    sanitizedItem.text = item.text;
  }

  if (Array.isArray(item.kids)) {
    sanitizedItem.kids = item.kids;
  }

  if (typeof item.url === 'string') {
    sanitizedItem.url = item.url;
  }

  if (typeof item.score === 'number') {
    sanitizedItem.score = item.score;
  }

  if (typeof item.title === 'string') {
    sanitizedItem.title = item.title;
  }

  if (Array.isArray(item.parts)) {
    sanitizedItem.parts = item.parts;
  }

  if (typeof item.descendants === 'number') {
    sanitizedItem.descendants = item.descendants;
  }

  if (typeof item.parent === 'number') {
    sanitizedItem.parent = item.parent;
  }

  return ok(sanitizedItem);
};

const validateUpdatesPayload = (value) => {
  if (Array.isArray(value)) {
    return validateIdArray(value, 'Updates payload');
  }

  if (!isObjectRecord(value)) {
    return err('Updates payload must be an object with an "items" array.');
  }

  if (!('items' in value)) {
    return err('Updates payload is missing the "items" field.');
  }

  return validateIdArray(value.items, 'Updates payload field "items"');
};

const createMemoryCache = () => {
  const store = new Map();

  return Object.freeze({
    get: async (key) => (store.has(key) ? ok(store.get(key)) : ok(undefined)),
    set: async (key, value) => {
      store.set(key, value);
      return ok(undefined);
    },
    has: async (key) => ok(store.has(key)),
    invalidate: async (key) => {
      store.delete(key);
      return ok(undefined);
    },
    clear: async () => {
      store.clear();
      return ok(undefined);
    },
  });
};

const readJsonResponse = async ({ fetchFn, url, endpointLabel, timeoutMs, allowNotFound }) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetchFn(url, { ...FETCH_OPTIONS, signal: controller.signal });

    if (allowNotFound && response.status === 404) {
      return ok(null);
    }

    if (!response.ok) {
      return err(`Request to ${endpointLabel} failed with status ${response.status}.`);
    }

    const contentType = response.headers.get('content-type') ?? '';

    if (!isJsonContentType(contentType)) {
      return err(`Request to ${endpointLabel} returned unsupported content type "${contentType}".`);
    }

    try {
      return ok(await response.json());
    } catch (parseError) {
      return err(
        `Request to ${endpointLabel} returned malformed JSON: ${toErrorMessage(parseError)}`,
      );
    }
  } catch (requestError) {
    if (isAbortError(requestError)) {
      return err(`Request to ${endpointLabel} timed out after ${timeoutMs}ms.`);
    }

    return err(`Request to ${endpointLabel} failed: ${toErrorMessage(requestError)}`);
  } finally {
    clearTimeout(timeoutId);
  }
};

const safeCacheGet = async (cache, key) => {
  try {
    const cacheResult = await cache.get(key);

    if (!cacheResult.ok) {
      return ok(undefined);
    }

    return ok(cacheResult.data);
  } catch {
    return ok(undefined);
  }
};

const safeCacheSet = async (cache, key, value) => {
  try {
    await cache.set(key, value);
  } catch {
    // Cache write failures should not break successful API reads.
  }
};

const getFeedEndpoint = (type) => {
  if (typeof type !== 'string') {
    return undefined;
  }

  return FEED_ENDPOINT_BY_TYPE[type];
};

/**
 * @param {Object} [options]
 * @param {string=} options.baseUrl
 * @param {number=} options.timeoutMs
 * @param {typeof fetch=} options.fetchFn
 * @param {StorageInterface=} options.cache
 * @returns {ApiInterface}
 */
export const createHnApiAdapter = (options = {}) => {
  const baseUrl = normalizeBaseUrl(options.baseUrl);
  const timeoutMs = isPositiveInteger(options.timeoutMs)
    ? options.timeoutMs
    : DEFAULT_FETCH_TIMEOUT_MS;
  const fetchFn = options.fetchFn ?? globalThis.fetch?.bind(globalThis);
  const cache = options.cache ?? createMemoryCache();

  if (typeof fetchFn !== 'function') {
    const fetchUnavailable = async () => err('Global fetch is not available in this environment.');

    return Object.freeze({
      getItem: fetchUnavailable,
      getFeedIds: fetchUnavailable,
      getUpdates: fetchUnavailable,
    });
  }

  const getItem = async (id) => {
    if (!isPositiveInteger(id)) {
      return err('Item ID must be a positive integer.');
    }

    const cachedValueResult = await safeCacheGet(cache, id);

    if (cachedValueResult.ok && cachedValueResult.data !== undefined) {
      if (cachedValueResult.data === null) {
        return ok(null);
      }

      const validatedCachedItem = validateItemPayload(cachedValueResult.data);

      if (validatedCachedItem.ok) {
        return validatedCachedItem;
      }
    }

    const endpoint = `/item/${id}.json`;
    const itemResponse = await readJsonResponse({
      fetchFn,
      url: `${baseUrl}${endpoint}`,
      endpointLabel: endpoint,
      timeoutMs,
      allowNotFound: true,
    });

    if (!itemResponse.ok) {
      return itemResponse;
    }

    if (itemResponse.data === null) {
      await safeCacheSet(cache, id, null);
      return ok(null);
    }

    const validatedItem = validateItemPayload(itemResponse.data);

    if (!validatedItem.ok) {
      return validatedItem;
    }

    await safeCacheSet(cache, id, validatedItem.data);
    return ok(validatedItem.data);
  };

  const getFeedIds = async (type) => {
    const endpoint = getFeedEndpoint(type);

    if (endpoint === undefined) {
      return err('Feed type must be one of: top, new, ask, show, job.');
    }

    const feedResponse = await readJsonResponse({
      fetchFn,
      url: `${baseUrl}${endpoint}`,
      endpointLabel: endpoint,
      timeoutMs,
      allowNotFound: false,
    });

    if (!feedResponse.ok) {
      return feedResponse;
    }

    return validateIdArray(feedResponse.data, `Feed payload for "${type}"`);
  };

  const getUpdates = async () => {
    const updatesResponse = await readJsonResponse({
      fetchFn,
      url: `${baseUrl}${UPDATES_ENDPOINT}`,
      endpointLabel: UPDATES_ENDPOINT,
      timeoutMs,
      allowNotFound: false,
    });

    if (!updatesResponse.ok) {
      return updatesResponse;
    }

    return validateUpdatesPayload(updatesResponse.data);
  };

  return Object.freeze({
    getItem,
    getFeedIds,
    getUpdates,
  });
};

export default createHnApiAdapter;
