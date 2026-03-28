import { afterEach, describe, expect, it, vi } from 'vitest';

const USE_CASE_MODULE_PATH = '../../../src/core/use-cases/poll-updates.js';

const ok = (data) => ({ ok: true, data });
const err = (error) => ({ ok: false, error });

const createManualClock = (initialMs = 0) => {
  let nowMs = initialMs;

  return {
    now: () => nowMs,
    advance: (deltaMs) => {
      nowMs += deltaMs;
      return nowMs;
    },
  };
};

const createQueuedUpdatesApi = (results) => {
  let cursor = 0;

  return {
    getUpdates: vi.fn(async () => {
      const safeIndex = Math.min(cursor, Math.max(results.length - 1, 0));
      cursor += 1;
      return results[safeIndex];
    }),
  };
};

const createSignalHarness = (initialValue = []) => {
  let value = initialValue;
  const subscribers = new Set();
  const emissions = [];

  const signal = {
    get: () => value,
    set: (nextValue) => {
      const resolvedValue = typeof nextValue === 'function' ? nextValue(value) : nextValue;

      if (Object.is(resolvedValue, value)) {
        return value;
      }

      value = resolvedValue;
      emissions.push(resolvedValue);

      for (const subscriber of [...subscribers]) {
        subscriber(resolvedValue);
      }

      return value;
    },
    subscribe: (callback) => {
      subscribers.add(callback);
      return () => {
        subscribers.delete(callback);
      };
    },
  };

  const createSignal = vi.fn((seedValue = initialValue) => {
    value = seedValue;
    return signal;
  });

  return {
    createSignal,
    signal,
    emissions,
  };
};

const loadPollUpdatesFactory = async () => {
  let moduleNamespace;

  try {
    moduleNamespace = await import(USE_CASE_MODULE_PATH);
  } catch (loadError) {
    throw new Error(
      `Could not load ${USE_CASE_MODULE_PATH}. Implement TA-4 use case before running these tests.`,
      { cause: loadError },
    );
  }

  const factory =
    moduleNamespace.createPollUpdatesUseCase ??
    moduleNamespace.createPollUpdates ??
    moduleNamespace.default;

  if (typeof factory !== 'function') {
    throw new Error(
      'Expected poll-updates module to export a factory function as createPollUpdatesUseCase, createPollUpdates, or default.',
    );
  }

  return factory;
};

const toPollInvoker = (useCase) => {
  if (typeof useCase === 'function') {
    return useCase;
  }

  if (!useCase || typeof useCase !== 'object') {
    throw new Error('Expected poll-updates factory to return a function or an object.');
  }

  const candidateMethodNames = ['poll', 'execute', 'run', 'tick', 'pollOnce', 'checkForUpdates'];

  for (const methodName of candidateMethodNames) {
    if (typeof useCase[methodName] === 'function') {
      return useCase[methodName].bind(useCase);
    }
  }

  throw new Error(
    'Expected poll-updates use case to expose one of: poll, execute, run, tick, pollOnce, checkForUpdates.',
  );
};

const createPollUpdatesHarness = async ({
  api,
  clock = createManualClock(1_000_000),
  minIntervalMs = 5_000,
} = {}) => {
  const factory = await loadPollUpdatesFactory();
  const signalHarness = createSignalHarness([]);
  const callbackEmissions = [];

  const captureEmission = (payload) => {
    callbackEmissions.push(payload);
  };

  const useCase = factory({
    api,
    apiAdapter: api,
    now: clock.now,
    getNow: clock.now,
    nowMs: clock.now,
    timeSource: clock.now,
    clock: {
      now: clock.now,
    },
    minIntervalMs,
    throttleMs: minIntervalMs,
    pollIntervalMs: minIntervalMs,
    createSignal: signalHarness.createSignal,
    signal: signalHarness.signal,
    updatesSignal: signalHarness.signal,
    onUpdate: captureEmission,
    onDiff: captureEmission,
    emit: captureEmission,
    notify: captureEmission,
  });

  return {
    clock,
    poll: toPollInvoker(useCase),
    signalHarness,
    callbackEmissions,
    useCase,
  };
};

const DIFF_CANDIDATE_KEYS = Object.freeze([
  'diffIds',
  'changedIds',
  'addedIds',
  'newIds',
  'updateIds',
  'diff',
  'updates',
  'ids',
  'items',
  'data',
]);

const isIntegerIdArray = (value) =>
  Array.isArray(value) && value.every((entry) => Number.isInteger(entry));

const extractDiffIds = (value) => {
  if (isIntegerIdArray(value)) {
    return value;
  }

  const queue = [value];
  const visited = new Set();

  while (queue.length > 0) {
    const currentValue = queue.shift();

    if (isIntegerIdArray(currentValue)) {
      return currentValue;
    }

    if (!currentValue || typeof currentValue !== 'object' || visited.has(currentValue)) {
      continue;
    }

    visited.add(currentValue);

    for (const key of DIFF_CANDIDATE_KEYS) {
      if (key in currentValue) {
        queue.push(currentValue[key]);
      }
    }
  }

  return null;
};

const expectSuccessfulDiff = (result, expectedIds) => {
  if (result && typeof result === 'object' && 'ok' in result) {
    expect(result.ok).toBe(true);
  }

  const extractedDiffIds = extractDiffIds(result);

  expect(extractedDiffIds).not.toBeNull();
  expect(extractedDiffIds).toEqual(expectedIds);
};

const collectSignalEmissions = (useCase, signalHarness) => {
  const observedValues = [];
  const unsubscribeCallbacks = [];

  const registerSubscriber = (candidate) => {
    if (!candidate || typeof candidate.subscribe !== 'function') {
      return;
    }

    const unsubscribe = candidate.subscribe((nextValue) => {
      observedValues.push(nextValue);
    });

    if (typeof unsubscribe === 'function') {
      unsubscribeCallbacks.push(unsubscribe);
    }
  };

  registerSubscriber(signalHarness.signal);

  if (useCase && typeof useCase === 'object') {
    registerSubscriber(useCase);

    const candidateSignalKeys = ['signal', 'updatesSignal', 'diffSignal', 'updates', 'state'];

    for (const key of candidateSignalKeys) {
      registerSubscriber(useCase[key]);
    }
  }

  return {
    observedValues,
    dispose: () => {
      for (const unsubscribe of unsubscribeCallbacks) {
        unsubscribe();
      }
    },
  };
};

const toUniqueDiffArrays = (values) => {
  const uniqueSerializedValues = new Set();
  const uniqueDiffArrays = [];

  for (const value of values) {
    const extractedDiffIds = extractDiffIds(value);

    if (!extractedDiffIds) {
      continue;
    }

    const serialized = JSON.stringify(extractedDiffIds);

    if (uniqueSerializedValues.has(serialized)) {
      continue;
    }

    uniqueSerializedValues.add(serialized);
    uniqueDiffArrays.push(extractedDiffIds);
  }

  return uniqueDiffArrays;
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('poll-updates use case', () => {
  it('returns all update IDs as the diff on the first poll', async () => {
    const api = createQueuedUpdatesApi([ok([901, 902, 903])]);
    const clock = createManualClock(10_000);
    const { poll } = await createPollUpdatesHarness({ api, clock });

    const result = await poll();

    expect(api.getUpdates).toHaveBeenCalledTimes(1);
    expectSuccessfulDiff(result, [901, 902, 903]);
  });

  it('returns only new IDs as the diff on the second poll', async () => {
    const api = createQueuedUpdatesApi([ok([11, 12, 13]), ok([12, 13, 14, 15])]);
    const clock = createManualClock(20_000);
    const { poll } = await createPollUpdatesHarness({ api, clock });

    const firstResult = await poll();
    clock.advance(5_000);
    const secondResult = await poll();

    expectSuccessfulDiff(firstResult, [11, 12, 13]);
    expect(api.getUpdates).toHaveBeenCalledTimes(2);
    expectSuccessfulDiff(secondResult, [14, 15]);
  });

  it('enforces a minimum 5-second throttle between network polls', async () => {
    const api = createQueuedUpdatesApi([ok([71, 72]), ok([71, 72, 73])]);
    const clock = createManualClock(30_000);
    const { poll } = await createPollUpdatesHarness({ api, clock, minIntervalMs: 5_000 });

    await poll();

    clock.advance(4_999);
    await poll();

    expect(api.getUpdates).toHaveBeenCalledTimes(1);

    clock.advance(1);
    const boundaryResult = await poll();

    expect(api.getUpdates).toHaveBeenCalledTimes(2);
    expectSuccessfulDiff(boundaryResult, [73]);
  });

  it('emits update information through signal-style channels when polling', async () => {
    const api = createQueuedUpdatesApi([ok([201, 202]), ok([201, 202, 203])]);
    const clock = createManualClock(40_000);
    const harness = await createPollUpdatesHarness({ api, clock });
    const collector = collectSignalEmissions(harness.useCase, harness.signalHarness);

    try {
      const firstResult = await harness.poll();
      clock.advance(5_000);
      const secondResult = await harness.poll();

      expectSuccessfulDiff(firstResult, [201, 202]);
      expectSuccessfulDiff(secondResult, [203]);
    } finally {
      collector.dispose();
    }

    const emittedDiffs = toUniqueDiffArrays([
      ...harness.signalHarness.emissions,
      ...collector.observedValues,
      ...harness.callbackEmissions,
    ]);

    expect(emittedDiffs).toEqual(expect.arrayContaining([[201, 202], [203]]));
  });

  it('propagates errors when getUpdates fails', async () => {
    const api = createQueuedUpdatesApi([err('updates-fetch-failed')]);
    const clock = createManualClock(50_000);
    const { poll } = await createPollUpdatesHarness({ api, clock });

    const result = await poll();

    expect(api.getUpdates).toHaveBeenCalledTimes(1);
    expect(result).toEqual(expect.objectContaining({ ok: false }));
    expect(String(result.error)).toMatch(/updates-fetch-failed/i);
  });
});
