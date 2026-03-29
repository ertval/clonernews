// This file intentionally preserves the Track C storage contract without implementing the adapter yet.
/**
 * @returns {import('../core/interfaces/storage-interface.js').StorageInterface}
 */
export const createCacheAdapter = () => {
  // Keep the Track C contract visible without shipping the implementation early.
  throw new Error('createCacheAdapter is not implemented yet.');
};

export default createCacheAdapter;
