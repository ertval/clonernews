// Post-detail controller tests pin the Track C normalization contract before route wiring lands.
// Public API under test: createPostDetailController and its load(id) behavior for story/job detail flows.
// Constraints: tests stay pure, mock getItem directly, and verify Result contracts without touching the DOM.
import { describe, expect, it, vi } from 'vitest';

import { createPostDetailController } from '../../../src/features/post-detail/post-detail.controller.js';

// Result helpers mirror the production contract so test fixtures stay concise and explicit.
const ok = (data) => ({ ok: true, data });
const err = (error) => ({ ok: false, error });

describe('post-detail controller', () => {
  it('returns a misconfigured-controller failure when getItem is missing', async () => {
    // Missing dependencies must fail cleanly so view wiring errors do not turn into thrown exceptions.
    const controller = createPostDetailController();

    const result = await controller.load(1);

    expect(result).toEqual({
      ok: false,
      error: 'Post detail controller requires a getItem use-case function.',
      reason: 'misconfigured-controller',
    });
  });

  it('rejects invalid item ids before calling getItem', async () => {
    // Early validation keeps impossible route params from leaking into the shared use-case contract.
    const getItem = vi.fn(async () => ok({ item: { id: 1, type: 'story' }, comments: [] }));
    const controller = createPostDetailController({ getItem });

    const result = await controller.load(0);

    expect(result).toEqual({
      ok: false,
      error: 'Post detail controller requires a positive integer item ID.',
      reason: 'invalid-item',
    });
    expect(getItem).not.toHaveBeenCalled();
  });

  it('normalizes story items into a story view model', async () => {
    // Story normalization should preserve optional fields and expose flags the view can branch on safely.
    const getItem = vi.fn(async () =>
      ok({
        item: {
          id: 11,
          type: 'story',
          title: 'Launch post',
          by: 'alice',
          time: 1_234,
          score: 42,
          url: 'https://example.com/story',
          text: '<p>Story text</p>',
        },
        comments: [],
      }),
    );
    const controller = createPostDetailController({ getItem });

    const result = await controller.load(11);

    expect(result).toEqual(
      expect.objectContaining({
        ok: true,
        data: expect.objectContaining({
          item: expect.objectContaining({ id: 11, type: 'story' }),
          comments: [],
          viewModel: {
            id: 11,
            type: 'story',
            title: 'Launch post',
            author: 'alice',
            time: 1_234,
            score: 42,
            url: 'https://example.com/story',
            hasUrl: true,
            text: '<p>Story text</p>',
            hasText: true,
          },
        }),
      }),
    );
    expect(getItem).toHaveBeenCalledWith(11);
  });

  it('normalizes job items with missing fields without breaking the view contract', async () => {
    // Job posts often omit urls and metadata, so the controller must supply safe fallbacks and flags.
    const getItem = vi.fn(async () =>
      ok({
        item: {
          id: 22,
          type: 'job',
          text: '<p>Now hiring</p>',
          url: '',
        },
        comments: [],
      }),
    );
    const controller = createPostDetailController({ getItem });

    const result = await controller.load(22);

    expect(result).toEqual(
      expect.objectContaining({
        ok: true,
        data: expect.objectContaining({
          item: expect.objectContaining({ id: 22, type: 'job' }),
          comments: [],
          viewModel: {
            id: 22,
            type: 'job',
            title: 'Untitled job',
            author: 'Unknown author',
            time: null,
            score: null,
            url: null,
            hasUrl: false,
            text: '<p>Now hiring</p>',
            hasText: true,
          },
        }),
      }),
    );
  });

  it('maps missing items to a not-found failure reason', async () => {
    // The view-state mapper depends on this reason to render an empty state instead of a generic error.
    const getItem = vi.fn(async () => err('Item 404 was not found.'));
    const controller = createPostDetailController({ getItem });

    const result = await controller.load(404);

    expect(result).toEqual({
      ok: false,
      error: 'Item 404 was not found.',
      reason: 'not-found',
    });
  });

  it('rejects unsupported post types for TC-3', async () => {
    // Polls and comments belong to later tickets, so the controller should fail explicitly for them here.
    const getItem = vi.fn(async () =>
      ok({
        item: {
          id: 33,
          type: 'poll',
          title: 'Unsupported for TC-3',
        },
        comments: [],
      }),
    );
    const controller = createPostDetailController({ getItem });

    const result = await controller.load(33);

    expect(result).toEqual({
      ok: false,
      error: 'Unsupported item type "poll" for TC-3 post detail.',
      reason: 'unsupported-item',
    });
  });
});
