import { Temporal } from '@js-temporal/polyfill';

const DEFAULT_TTL_MS = 60_000;

const ok = (data) => ({ ok: true, data });

const getNowEpochMilliseconds = () => Temporal.Now.instant().epochMilliseconds;

export const createCacheAdapter = ({ ttlMs = DEFAULT_TTL_MS } = {}) => {
  const store = new Map();

  const set = async (key, value) => {
    const expiresAt = getNowEpochMilliseconds() + ttlMs;
    //set here is the built-in method for JS maps (Ik confusing)
    store.set(key, {
      value,
      expiresAt,
    });

    return ok(undefined);
  };
  //Fetches fresh entries
  const get = async (key) => {
    const entry = getFreshEntry(key);
    return ok(entry?.value);
  };
  //Returns status of entry
  const has = async (key) => {
    const entry = getFreshEntry(key);
    return ok(entry !== undefined);
  };
  //Deletes single entry in store
  const invalidate = async (key) => {
    store.delete(key);
    return ok(undefined);
  };
  //Clears Store
  const clear = async () => {
    store.clear();
    return ok(undefined);
  };

  //Helper that allows for only fresh entries to be returned
  const getFreshEntry = (key) => {
    const entry = store.get(key);

    if (entry === undefined) {
      return undefined;
    }

    if (entry.expiresAt < getNowEpochMilliseconds()) {
      store.delete(key);
      return undefined;
    }

    return entry;
  };

  return {
    get,
    set,
    has,
    invalidate,
    clear,
  };
};

export default createCacheAdapter;
