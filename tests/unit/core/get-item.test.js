// These tests pin the TA-3 item-tree contract so Track A can refactor recursion without breaking behavior.
// Public coverage focuses on comment-tree assembly, poll-part resolution, and Result error propagation.
// The fixture helpers normalize multiple result shapes emitted by the use case under test.
import { afterEach, describe, expect, it, vi } from 'vitest';

const USE_CASE_MODULE_PATH = '../../../src/core/use-cases/get-item.js';

const ok = (data) => ({ ok: true, data });
const err = (error) => ({ ok: false, error });

// Tree helpers accept multiple node shapes so assertions can stay stable through internal refactors.
const asArray = (value) => (Array.isArray(value) ? value : []);

// Structured cloning keeps fixture reuse safe by preventing accidental in-test mutation.
const cloneValue = (value) => {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }

  return JSON.parse(JSON.stringify(value));
};

// Node payload normalization supports legacy return envelopes without weakening assertions.
const getNodePayload = (node) => {
  if (!node || typeof node !== 'object') {
    return node;
  }

  return node.item ?? node.comment ?? node.data ?? node;
};

// Children extraction normalizes shape differences between adapter outputs and use-case tree nodes.
const getNodeChildren = (node) => {
  if (!node || typeof node !== 'object') {
    return [];
  }

  const directChildren = node.children ?? node.comments;

  if (Array.isArray(directChildren)) {
    return directChildren;
  }

  const payload = getNodePayload(node);

  if (!payload || typeof payload !== 'object') {
    return [];
  }

  const payloadChildren = payload.children ?? payload.comments;
  return asArray(payloadChildren);
};

// ID extraction centralizes node-shape handling so tree traversals stay concise.
const getNodeId = (node) => {
  const payload = getNodePayload(node);
  return payload?.id;
};

// Depth-first lookup mirrors how callers consume nested comments by ID.
const findNodeById = (nodes, targetId) => {
  for (const node of nodes) {
    if (getNodeId(node) === targetId) {
      return node;
    }

    const nestedMatch = findNodeById(getNodeChildren(node), targetId);

    if (nestedMatch) {
      return nestedMatch;
    }
  }

  return null;
};

// Flattening IDs provides a compact way to assert depth-limit behavior in the final tree.
const collectNodeIds = (nodes) => {
  const collected = [];

  for (const node of nodes) {
    const nodeId = getNodeId(node);

    if (nodeId !== undefined) {
      collected.push(nodeId);
    }

    const childIds = collectNodeIds(getNodeChildren(node));

    for (const childId of childIds) {
      collected.push(childId);
    }
  }

  return collected;
};

// Poll options can be attached in different property shapes, so extraction stays defensive.
const extractAttachedPollPartIds = (resultData) => {
  const candidateCollections = [
    resultData?.item?.parts,
    resultData?.item?.pollOptions,
    resultData?.parts,
  ];

  for (const candidate of candidateCollections) {
    if (!Array.isArray(candidate) || candidate.length === 0) {
      continue;
    }

    if (typeof candidate[0] === 'number') {
      continue;
    }

    return candidate.map((part) => part.id);
  }

  return [];
};

// Microtask flushing lets concurrency tests observe batching boundaries between Promise.all chunks.
const flushMicrotasks = async (turns = 4) => {
  for (let index = 0; index < turns; index += 1) {
    await Promise.resolve();
  }
};

// Deterministic API fixtures keep test behavior stable while still exercising real use-case flows.
const createDeterministicApi = (itemsById) => ({
  getItem: vi.fn(async (id) => {
    if (!itemsById.has(id)) {
      return err(`missing-item-${id}`);
    }

    return ok(cloneValue(itemsById.get(id)));
  }),
});

const loadGetItemFactory = async () => {
  let moduleNamespace;

  try {
    moduleNamespace = await import(USE_CASE_MODULE_PATH);
  } catch (loadError) {
    throw new Error(
      `Could not load ${USE_CASE_MODULE_PATH}. Implement TA-3 use case before running these tests.`,
      { cause: loadError },
    );
  }

  const factory =
    moduleNamespace.createGetItemUseCase ??
    moduleNamespace.createGetItem ??
    moduleNamespace.default;

  if (typeof factory !== 'function') {
    throw new Error(
      'Expected get-item module to export a factory function as createGetItemUseCase, createGetItem, or default.',
    );
  }

  return factory;
};

const createGetItemInvoker = async (api) => {
  const factory = await loadGetItemFactory();
  const useCase = factory({ api, apiAdapter: api });

  if (typeof useCase === 'function') {
    return useCase;
  }

  if (useCase && typeof useCase.execute === 'function') {
    return useCase.execute.bind(useCase);
  }

  throw new Error('Expected get-item factory to return a function or an object with execute().');
};

// Scenario runner centralizes factory wiring so individual tests stay focused on behavior assertions.
const runGetItem = async ({ api, id }) => {
  const getItem = await createGetItemInvoker(api);
  return getItem(id);
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('get-item use case', () => {
  it('returns story comments as a newest-to-oldest tree at each depth level', async () => {
    const storyAndComments = new Map([
      [
        10,
        {
          id: 10,
          type: 'story',
          time: 1_000,
          title: 'Story root',
          kids: [101, 102, 103],
        },
      ],
      [
        101,
        {
          id: 101,
          type: 'comment',
          time: 100,
          text: 'oldest top-level',
          kids: [1011, 1012],
        },
      ],
      [
        102,
        {
          id: 102,
          type: 'comment',
          time: 300,
          text: 'newest top-level',
          kids: [1021, 1022],
        },
      ],
      [
        103,
        {
          id: 103,
          type: 'comment',
          time: 200,
          text: 'middle top-level',
          kids: [],
        },
      ],
      [
        1011,
        {
          id: 1011,
          type: 'comment',
          time: 10,
          text: 'oldest nested under 101',
          kids: [],
        },
      ],
      [
        1012,
        {
          id: 1012,
          type: 'comment',
          time: 40,
          text: 'newest nested under 101',
          kids: [],
        },
      ],
      [
        1021,
        {
          id: 1021,
          type: 'comment',
          time: 50,
          text: 'older nested under 102',
          kids: [],
        },
      ],
      [
        1022,
        {
          id: 1022,
          type: 'comment',
          time: 70,
          text: 'newer nested under 102',
          kids: [],
        },
      ],
    ]);

    const api = createDeterministicApi(storyAndComments);
    const result = await runGetItem({ api, id: 10 });

    expect(result).toEqual(
      expect.objectContaining({
        ok: true,
        data: expect.objectContaining({
          item: expect.objectContaining({ id: 10, type: 'story' }),
          comments: expect.any(Array),
        }),
      }),
    );

    const levelOne = asArray(result.data.comments);
    expect(levelOne.map((node) => getNodeId(node))).toEqual([102, 103, 101]);

    const under102 = getNodeChildren(findNodeById(levelOne, 102));
    const under101 = getNodeChildren(findNodeById(levelOne, 101));

    expect(under102.map((node) => getNodeId(node))).toEqual([1022, 1021]);
    expect(under101.map((node) => getNodeId(node))).toEqual([1012, 1011]);
  });

  it('returns a job post with no comments', async () => {
    const jobOnlyItems = new Map([
      [
        20,
        {
          id: 20,
          type: 'job',
          time: 2_000,
          title: 'Remote JS role',
          text: 'Now hiring',
        },
      ],
    ]);

    const api = createDeterministicApi(jobOnlyItems);
    const result = await runGetItem({ api, id: 20 });

    expect(result).toEqual(
      expect.objectContaining({
        ok: true,
        data: expect.objectContaining({
          item: expect.objectContaining({ id: 20, type: 'job' }),
          comments: [],
        }),
      }),
    );
    expect(api.getItem).toHaveBeenCalledTimes(1);
    expect(api.getItem).toHaveBeenCalledWith(20);
  });

  it('returns a poll with fetched poll options attached', async () => {
    const pollAndParts = new Map([
      [
        30,
        {
          id: 30,
          type: 'poll',
          time: 3_000,
          title: 'Favorite runtime?',
          parts: [301, 302],
          kids: [],
        },
      ],
      [
        301,
        {
          id: 301,
          type: 'pollopt',
          time: 3_100,
          text: 'Node.js',
          score: 10,
        },
      ],
      [
        302,
        {
          id: 302,
          type: 'pollopt',
          time: 3_200,
          text: 'Deno',
          score: 8,
        },
      ],
    ]);

    const api = createDeterministicApi(pollAndParts);
    const result = await runGetItem({ api, id: 30 });

    expect(result).toEqual(
      expect.objectContaining({
        ok: true,
        data: expect.objectContaining({
          item: expect.objectContaining({ id: 30, type: 'poll' }),
          comments: expect.any(Array),
        }),
      }),
    );

    expect(api.getItem).toHaveBeenCalledWith(301);
    expect(api.getItem).toHaveBeenCalledWith(302);

    const attachedPartIds = extractAttachedPollPartIds(result.data);
    expect(attachedPartIds).toEqual(expect.arrayContaining([301, 302]));
    expect(attachedPartIds).toHaveLength(2);
  });

  it('never exceeds 6 concurrent in-flight comment fetches', async () => {
    const rootId = 60;
    const topLevelCommentIds = Array.from({ length: 6 }, (_, index) => 601 + index);
    const childCommentIdsByParent = new Map(
      topLevelCommentIds.map((parentId, parentIndex) => [
        parentId,
        Array.from({ length: 6 }, (_, childIndex) => 701 + parentIndex * 6 + childIndex),
      ]),
    );
    const pendingResolves = [];
    let inFlight = 0;
    let maxInFlight = 0;

    const api = {
      getItem: vi.fn((id) => {
        if (id === rootId) {
          return Promise.resolve(
            ok({
              id: rootId,
              type: 'story',
              time: 6_000,
              title: 'Concurrency root',
              kids: topLevelCommentIds,
            }),
          );
        }

        const nestedKids = childCommentIdsByParent.get(id) ?? [];

        return new Promise((resolve) => {
          inFlight += 1;
          maxInFlight = Math.max(maxInFlight, inFlight);

          pendingResolves.push(() => {
            inFlight -= 1;
            resolve(
              ok({
                id,
                type: 'comment',
                time: id,
                kids: nestedKids,
              }),
            );
          });
        });
      }),
    };

    const getItem = await createGetItemInvoker(api);
    const resultPromise = getItem(rootId);

    await flushMicrotasks();
    expect(maxInFlight).toBeLessThanOrEqual(6);

    // Releasing pending requests in waves simulates deep-tree expansion under load.
    let releasedCount = 0;
    const expectedResolvedRequests = 42;

    for (
      let iteration = 0;
      iteration < 200 && releasedCount < expectedResolvedRequests;
      iteration += 1
    ) {
      await flushMicrotasks();
      for (const release of pendingResolves.splice(0, pendingResolves.length)) {
        release();
        releasedCount += 1;
      }
    }

    const result = await resultPromise;

    expect(result).toEqual(expect.objectContaining({ ok: true }));
    expect(result.data.comments).toHaveLength(6);
    expect(releasedCount).toBe(expectedResolvedRequests);
    expect(maxInFlight).toBe(6);
  });

  it('enforces a strict comment recursion max depth of 5', async () => {
    const deepChainItems = new Map([
      [
        40,
        {
          id: 40,
          type: 'story',
          time: 4_000,
          title: 'Deep thread root',
          kids: [401],
        },
      ],
      [401, { id: 401, type: 'comment', time: 410, kids: [402] }],
      [402, { id: 402, type: 'comment', time: 420, kids: [403] }],
      [403, { id: 403, type: 'comment', time: 430, kids: [404] }],
      [404, { id: 404, type: 'comment', time: 440, kids: [405] }],
      [405, { id: 405, type: 'comment', time: 450, kids: [406] }],
      [406, { id: 406, type: 'comment', time: 460, kids: [] }],
    ]);

    const api = createDeterministicApi(deepChainItems);
    const result = await runGetItem({ api, id: 40 });

    expect(result).toEqual(expect.objectContaining({ ok: true }));

    const calledIds = api.getItem.mock.calls.map(([id]) => id);
    expect(calledIds).not.toContain(406);

    const treeIds = collectNodeIds(asArray(result.data.comments));
    expect(treeIds).toContain(405);
    expect(treeIds).not.toContain(406);
  });

  it('attaches the correct parent id to each nested comment level', async () => {
    const nestedComments = new Map([
      [
        50,
        {
          id: 50,
          type: 'story',
          time: 5_000,
          title: 'Parent mapping story',
          kids: [501],
        },
      ],
      [
        501,
        {
          id: 501,
          type: 'comment',
          time: 510,
          text: 'first level',
          kids: [502],
        },
      ],
      [
        502,
        {
          id: 502,
          type: 'comment',
          time: 520,
          text: 'second level',
          kids: [503],
        },
      ],
      [
        503,
        {
          id: 503,
          type: 'comment',
          time: 530,
          text: 'third level',
          kids: [],
        },
      ],
    ]);

    const api = createDeterministicApi(nestedComments);
    const result = await runGetItem({ api, id: 50 });

    expect(result).toEqual(expect.objectContaining({ ok: true }));

    const comments = asArray(result.data.comments);
    const firstLevel = getNodePayload(findNodeById(comments, 501));
    const secondLevel = getNodePayload(findNodeById(comments, 502));
    const thirdLevel = getNodePayload(findNodeById(comments, 503));

    expect(firstLevel).toEqual(expect.objectContaining({ id: 501, parent: 50 }));
    expect(secondLevel).toEqual(expect.objectContaining({ id: 502, parent: 501 }));
    expect(thirdLevel).toEqual(expect.objectContaining({ id: 503, parent: 502 }));
  });
});
