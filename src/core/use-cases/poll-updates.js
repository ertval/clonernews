/**
 * @template T
 * @typedef {{ ok: true, data: T } | { ok: false, error: string }} Result
 */

/** @typedef {import('../interfaces/api-interface.js').ApiInterface} ApiInterface */

/**
 * @typedef {Object} PollUpdatesPayload
 * @property {readonly number[]} newIds
 * @property {readonly number[]} currentIds
 * @property {readonly number[]} previousIds
 * @property {number} polledAtMs
 * @property {boolean} isFirstPoll
 */

/**
 * @typedef {Object} PollUpdatesSignal
 * @property {(nextValue: PollUpdatesPayload | ((currentValue: PollUpdatesPayload) => PollUpdatesPayload)) => PollUpdatesPayload} set
 * @property {(callback: (value: PollUpdatesPayload) => void) => () => void} subscribe
 */

/**
 * @typedef {Object} PollUpdatesUseCaseDependencies
 * @property {ApiInterface} api
 * @property {number=} minIntervalMs
 * @property {() => number=} nowMs
 * @property {(initialValue: PollUpdatesPayload) => PollUpdatesSignal=} createSignal
 */

/**
 * @typedef {Object} PollUpdatesUseCase
 * @property {() => Promise<Result<PollUpdatesPayload>>} poll
 * @property {(callback: (value: PollUpdatesPayload) => void) => () => void} subscribe
 */

export const MIN_POLL_INTERVAL_MS = 5000;

const ok = (data) => ({ ok: true, data });
const err = (error) => ({ ok: false, error });

const isPositiveInteger = (value) => Number.isInteger(value) && value > 0;

const toErrorMessage = (value) => {
  if (value instanceof Error && value.message.length > 0) {
    return value.message;
  }

  if (typeof value === 'string' && value.length > 0) {
    return value;
  }

  return 'Unknown error.';
};

const createFallbackSignal = (initialValue) => {
  let value = initialValue;
  const subscribers = new Set();

  return {
    set(nextValue) {
      const resolvedValue = typeof nextValue === 'function' ? nextValue(value) : nextValue;
      value = resolvedValue;

      for (const subscriber of [...subscribers]) {
        subscriber(value);
      }

      return value;
    },
    subscribe(callback) {
      if (typeof callback !== 'function') {
        return () => {};
      }

      subscribers.add(callback);

      return () => subscribers.delete(callback);
    },
  };
};

const defaultNowMs = () => {
  if (typeof Temporal !== 'undefined' && typeof Temporal.Now?.instant === 'function') {
    return Temporal.Now.instant().epochMilliseconds;
  }

  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }

  return 0;
};

const createPayload = ({ newIds, currentIds, previousIds, polledAtMs, isFirstPoll }) =>
  Object.freeze({
    newIds: Object.freeze([...newIds]),
    currentIds: Object.freeze([...currentIds]),
    previousIds: Object.freeze([...previousIds]),
    polledAtMs,
    isFirstPoll,
  });

const INITIAL_PAYLOAD = createPayload({
  newIds: [],
  currentIds: [],
  previousIds: [],
  polledAtMs: -1,
  isFirstPoll: true,
});

/**
 * @param {PollUpdatesUseCaseDependencies} dependencies
 * @returns {PollUpdatesUseCase}
 */
export const createPollUpdatesUseCase = ({
  api,
  minIntervalMs = MIN_POLL_INTERVAL_MS,
  nowMs = defaultNowMs,
  createSignal = createFallbackSignal,
} = {}) => {
  const pollIntervalMs = Math.max(minIntervalMs, MIN_POLL_INTERVAL_MS);

  const updatesSignal =
    typeof createSignal === 'function'
      ? createSignal(INITIAL_PAYLOAD)
      : createFallbackSignal(INITIAL_PAYLOAD);

  let lastPollAtMs = null;
  let previousIds = [];
  let previousIdSet = new Set();

  const poll = async () => {
    if (!api || typeof api.getUpdates !== 'function') {
      return err('Poll updates use case requires an API adapter with a getUpdates method.');
    }

    if (!isPositiveInteger(pollIntervalMs)) {
      return err('Poll interval must be a positive integer in milliseconds.');
    }

    if (typeof nowMs !== 'function') {
      return err('Poll updates use case requires a nowMs clock function.');
    }

    if (!updatesSignal || typeof updatesSignal.set !== 'function') {
      return err('Poll updates use case requires a signal with a set method.');
    }

    const currentTimeMs = nowMs();

    if (!Number.isFinite(currentTimeMs)) {
      return err('Clock function must return a finite timestamp in milliseconds.');
    }

    if (lastPollAtMs !== null && currentTimeMs - lastPollAtMs < pollIntervalMs) {
      return err(`Polling is throttled. Wait at least ${pollIntervalMs} ms between polls.`);
    }

    lastPollAtMs = currentTimeMs;

    try {
      const updatesResult = await api.getUpdates();

      if (!updatesResult.ok) {
        return err(updatesResult.error);
      }

      if (!Array.isArray(updatesResult.data)) {
        return err('Updates result payload is invalid. Expected an array of item IDs.');
      }

      if (!updatesResult.data.every((id) => isPositiveInteger(id))) {
        return err('Updates result payload contains invalid item IDs.');
      }

      const currentIds = [...updatesResult.data];
      const isFirstPoll = previousIds.length === 0;
      const newIds = currentIds.filter((id) => !previousIdSet.has(id));

      const payload = createPayload({
        newIds,
        currentIds,
        previousIds,
        polledAtMs: currentTimeMs,
        isFirstPoll,
      });

      updatesSignal.set(payload);

      previousIds = [...currentIds];
      previousIdSet = new Set(currentIds);

      return ok(payload);
    } catch (unexpectedError) {
      return err(`Failed to poll updates: ${toErrorMessage(unexpectedError)}`);
    }
  };

  const subscribe = (callback) => {
    if (!updatesSignal || typeof updatesSignal.subscribe !== 'function') {
      return () => {};
    }

    return updatesSignal.subscribe(callback);
  };

  return Object.freeze({
    poll,
    subscribe,
  });
};
