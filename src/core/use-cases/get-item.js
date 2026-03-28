/**
 * @template T
 * @typedef {{ ok: true, data: T } | { ok: false, error: string }} Result
 */

/** @typedef {import('../entities/item.js').HnItem} HnItem */
/** @typedef {import('../interfaces/api-interface.js').ApiInterface} ApiInterface */

/**
 * @typedef {Omit<HnItem, 'parts'> & { parts?: HnItem[] }} ItemWithResolvedParts
 */

/**
 * @typedef {Object} TreeNode
 * @property {HnItem} item
 * @property {TreeNode[]} comments
 */

/**
 * @typedef {Object} GetItemOutput
 * @property {ItemWithResolvedParts} item
 * @property {TreeNode[]} comments
 */

/**
 * @typedef {Object} GetItemUseCaseDependencies
 * @property {ApiInterface} api
 * @property {number=} maxDepth
 */

/**
 * @callback GetItemUseCase
 * @param {number} id
 * @returns {Promise<Result<GetItemOutput>>}
 */

export const MAX_COMMENT_TREE_DEPTH = 5;
export const DEFAULT_GET_ITEM_MAX_DEPTH = MAX_COMMENT_TREE_DEPTH;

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

const compareNewestFirstItems = (left, right) => {
  const timeDiff = (right.time ?? 0) - (left.time ?? 0);

  if (timeDiff !== 0) {
    return timeDiff;
  }

  return right.id - left.id;
};

const compareNewestFirstNodes = (left, right) => compareNewestFirstItems(left.item, right.item);

/**
 * @param {ApiInterface} api
 * @param {number} id
 * @param {string} itemLabel
 * @returns {Promise<Result<HnItem | null>>}
 */
const fetchItemById = async (api, id, itemLabel) => {
  const itemResult = await api.getItem(id);

  if (!itemResult.ok) {
    return err(`Failed to fetch ${itemLabel} ${id}: ${itemResult.error}`);
  }

  return ok(itemResult.data);
};

/**
 * @param {GetItemUseCaseDependencies=} dependencies
 * @returns {GetItemUseCase}
 */
export const createGetItemUseCase = ({ api, maxDepth = DEFAULT_GET_ITEM_MAX_DEPTH } = {}) => {
  if (!api || typeof api.getItem !== 'function') {
    return async () => err('Get item use case requires an API adapter with a getItem method.');
  }

  if (!isPositiveInteger(maxDepth)) {
    return async () => err('Invalid max depth. maxDepth must be a positive integer.');
  }

  const depthLimit = Math.min(maxDepth, MAX_COMMENT_TREE_DEPTH);

  /**
   * @param {number[]} commentIds
   * @param {number} parentId
   * @param {number} depth
   * @returns {Promise<Result<TreeNode[]>>}
   */
  const buildCommentForest = async (commentIds, parentId, depth) => {
    if (!Array.isArray(commentIds) || commentIds.length === 0 || depth > depthLimit) {
      return ok([]);
    }

    const commentNodeResults = await Promise.all(
      commentIds.map(async (commentId) => {
        const commentResult = await fetchItemById(api, commentId, 'comment');

        if (!commentResult.ok) {
          return commentResult;
        }

        if (commentResult.data === null) {
          return ok(null);
        }

        const commentWithParent = {
          ...commentResult.data,
          parent: parentId,
        };

        if (depth >= depthLimit || !Array.isArray(commentWithParent.kids)) {
          return ok({
            item: commentWithParent,
            comments: [],
          });
        }

        const nestedCommentsResult = await buildCommentForest(
          commentWithParent.kids,
          commentWithParent.id,
          depth + 1,
        );

        if (!nestedCommentsResult.ok) {
          return nestedCommentsResult;
        }

        return ok({
          item: commentWithParent,
          comments: nestedCommentsResult.data,
        });
      }),
    );

    const commentsResult = commentNodeResults.reduce((accumulator, nodeResult) => {
      if (!accumulator.ok) {
        return accumulator;
      }

      if (!nodeResult.ok) {
        return nodeResult;
      }

      if (nodeResult.data === null) {
        return accumulator;
      }

      return ok([...accumulator.data, nodeResult.data]);
    }, ok([]));

    if (!commentsResult.ok) {
      return commentsResult;
    }

    return ok(commentsResult.data.toSorted(compareNewestFirstNodes));
  };

  /**
   * @param {number} id
   * @returns {Promise<Result<GetItemOutput>>}
   */
  const execute = async (id) => {
    if (!isPositiveInteger(id)) {
      return err('Invalid item ID. Item ID must be a positive integer.');
    }

    try {
      const rootItemResult = await fetchItemById(api, id, 'item');

      if (!rootItemResult.ok) {
        return rootItemResult;
      }

      if (rootItemResult.data === null) {
        return err(`Item ${id} was not found.`);
      }

      const rootItem = rootItemResult.data;

      const pollPartsResult = Array.isArray(rootItem.parts)
        ? await Promise.all(
            rootItem.parts.map((partId) => fetchItemById(api, partId, 'poll option')),
          )
        : [];

      const resolvedPartsResult = pollPartsResult.reduce((accumulator, partResult) => {
        if (!accumulator.ok) {
          return accumulator;
        }

        if (!partResult.ok) {
          return partResult;
        }

        if (partResult.data === null) {
          return accumulator;
        }

        return ok([...accumulator.data, partResult.data]);
      }, ok([]));

      if (!resolvedPartsResult.ok) {
        return err(resolvedPartsResult.error);
      }

      const commentsResult = await buildCommentForest(rootItem.kids ?? [], rootItem.id, 1);

      if (!commentsResult.ok) {
        return commentsResult;
      }

      const itemWithResolvedParts = Array.isArray(rootItem.parts)
        ? {
            ...rootItem,
            parts: resolvedPartsResult.data,
          }
        : {
            ...rootItem,
          };

      return ok({
        item: itemWithResolvedParts,
        comments: commentsResult.data,
      });
    } catch (unexpectedError) {
      return err(`Failed to get item ${id}: ${toErrorMessage(unexpectedError)}`);
    }
  };

  return execute;
};
