// @vitest-environment jsdom

// Post-detail view tests verify the DOM skeleton, state rendering, and sanitizer-backed text insertion.
// Public API under test: createPostDetailView, POST_DETAIL_TEST_IDS, and render-state integration at the DOM level.
// Constraints: tests stay within jsdom, use stable data-testid hooks, and avoid coupling to future route wiring.
import { describe, expect, it, vi } from 'vitest';

import {
  createErrorPostDetailState,
  createLoadingPostDetailState,
  createNotFoundPostDetailState,
  createSuccessPostDetailState,
} from '../../../src/features/post-detail/post-detail.render-state.js';
import {
  createPostDetailView,
  POST_DETAIL_TEST_IDS,
} from '../../../src/features/post-detail/post-detail.view.js';

// Data-testid lookup keeps assertions aligned with the feature's public DOM contract.
const getByTestId = (root, testId) => root.querySelector(`[data-testid="${testId}"]`);

describe('post-detail view', () => {
  it('renders the loading skeleton with optional sections hidden', () => {
    // Loading should mount the base structure immediately without exposing stale optional content.
    const view = createPostDetailView();

    view.render(createLoadingPostDetailState());

    expect(getByTestId(view.element, POST_DETAIL_TEST_IDS.title)?.textContent).toBe(
      'Loading post…',
    );
    expect(getByTestId(view.element, POST_DETAIL_TEST_IDS.status)?.textContent).toBe(
      'Fetching post details…',
    );
    expect(getByTestId(view.element, POST_DETAIL_TEST_IDS.urlSection)?.hidden).toBe(true);
    expect(getByTestId(view.element, POST_DETAIL_TEST_IDS.textSection)?.hidden).toBe(true);

    view.destroy();
  });

  it('calls onBack when the back button is clicked', () => {
    // The back callback is the view's only interaction responsibility before route wiring is added.
    const onBack = vi.fn();
    const view = createPostDetailView({ onBack });
    const backButton = getByTestId(view.element, POST_DETAIL_TEST_IDS.backButton);

    backButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(onBack).toHaveBeenCalledTimes(1);

    view.destroy();
  });

  it('falls back to the feed route when no custom back callback is provided', () => {
    // Returning to #/ is the smallest stable navigation target until Track B preserves feed tab and scroll state.
    window.location.hash = '#/item/42';
    const view = createPostDetailView();
    const backButton = getByTestId(view.element, POST_DETAIL_TEST_IDS.backButton);

    backButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(window.location.hash).toBe('#/');

    view.destroy();
  });

  it('renders a story success state with a safe link and sanitized HTML text', () => {
    // Story rendering should keep plain fields on text sinks while sanitizing only the API text field.
    const view = createPostDetailView();
    const state = createSuccessPostDetailState({
      viewModel: {
        id: 5,
        type: 'story',
        title: 'Fish &amp; Chips',
        author: 'alice',
        time: null,
        score: 7,
        url: 'https://example.com/story',
        hasUrl: true,
        text: '<p>Hello <strong>world</strong></p><img src="x" onerror="alert(1)"><script>boom()</script>',
        hasText: true,
      },
    });

    view.render(state);

    const title = getByTestId(view.element, POST_DETAIL_TEST_IDS.title);
    const metadata = getByTestId(view.element, POST_DETAIL_TEST_IDS.metadata);
    const urlSection = getByTestId(view.element, POST_DETAIL_TEST_IDS.urlSection);
    const urlLink = getByTestId(view.element, POST_DETAIL_TEST_IDS.urlLink);
    const textSection = getByTestId(view.element, POST_DETAIL_TEST_IDS.textSection);
    const textBody = getByTestId(view.element, POST_DETAIL_TEST_IDS.textBody);
    const sanitizedImage = textBody?.querySelector('img');

    expect(title?.textContent).toBe('Fish & Chips');
    expect(metadata?.textContent).toBe('alice • 7 points');
    expect(view.element.dataset.postType).toBe('story');
    expect(urlSection?.hidden).toBe(false);
    expect(urlLink?.textContent).toBe('https://example.com/story');
    expect(urlLink?.getAttribute('href')).toBe('https://example.com/story');
    expect(textSection?.hidden).toBe(false);
    expect(textBody?.querySelector('strong')?.textContent).toBe('world');
    expect(textBody?.querySelector('script')).toBeNull();
    expect(sanitizedImage?.getAttribute('onerror')).toBeNull();

    view.destroy();
  });

  it('renders a job success state without breaking when the url is missing', () => {
    // Job posts often rely on their body text, so the missing-url case must stay visually stable.
    const view = createPostDetailView();
    const state = createSuccessPostDetailState({
      viewModel: {
        id: 6,
        type: 'job',
        title: 'Remote role',
        author: 'team',
        time: null,
        score: null,
        url: null,
        hasUrl: false,
        text: '<p>Now hiring</p>',
        hasText: true,
      },
    });

    view.render(state);

    const metadata = getByTestId(view.element, POST_DETAIL_TEST_IDS.metadata);
    const urlSection = getByTestId(view.element, POST_DETAIL_TEST_IDS.urlSection);
    const textSection = getByTestId(view.element, POST_DETAIL_TEST_IDS.textSection);
    const textBody = getByTestId(view.element, POST_DETAIL_TEST_IDS.textBody);

    expect(view.element.dataset.postType).toBe('job');
    expect(metadata?.textContent).toBe('team');
    expect(urlSection?.hidden).toBe(true);
    expect(textSection?.hidden).toBe(false);
    expect(textBody?.textContent).toContain('Now hiring');

    view.destroy();
  });

  it('keeps the url section hidden when the provided url is unsafe', () => {
    // Unsafe protocols must never reach href even when the controller marks the field as present.
    const view = createPostDetailView();
    const state = createSuccessPostDetailState({
      viewModel: {
        id: 7,
        type: 'story',
        title: 'Unsafe url story',
        author: 'alice',
        time: null,
        score: null,
        url: 'javascript:alert(1)',
        hasUrl: true,
        text: '',
        hasText: false,
      },
    });

    view.render(state);

    const urlSection = getByTestId(view.element, POST_DETAIL_TEST_IDS.urlSection);
    const urlLink = getByTestId(view.element, POST_DETAIL_TEST_IDS.urlLink);

    expect(urlSection?.hidden).toBe(true);
    expect(urlLink?.getAttribute('href')).toBe('#');

    view.destroy();
  });

  it('renders not-found and error states with the correct fallback copy', () => {
    // These states should reuse the skeleton while clearing any previous success-specific content.
    const view = createPostDetailView();

    view.render(createNotFoundPostDetailState('Missing item'));

    expect(getByTestId(view.element, POST_DETAIL_TEST_IDS.title)?.textContent).toBe(
      'Post unavailable',
    );
    expect(getByTestId(view.element, POST_DETAIL_TEST_IDS.status)?.textContent).toBe(
      'Missing item',
    );

    view.render(createErrorPostDetailState('Network timeout'));

    expect(getByTestId(view.element, POST_DETAIL_TEST_IDS.title)?.textContent).toBe(
      'Unable to load post',
    );
    expect(getByTestId(view.element, POST_DETAIL_TEST_IDS.status)?.textContent).toBe(
      'Network timeout',
    );
    expect(getByTestId(view.element, POST_DETAIL_TEST_IDS.urlSection)?.hidden).toBe(true);
    expect(getByTestId(view.element, POST_DETAIL_TEST_IDS.textSection)?.hidden).toBe(true);

    view.destroy();
  });
});
