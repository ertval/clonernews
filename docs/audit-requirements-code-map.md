# clonernews Audit and Requirements Code Map

This document maps each question or requirement in docs/audit.md and docs/requirements.md to the implementation that answers it. It keeps the explanation short and focuses on the file name plus the critical snippet that proves the behavior.

## Audit Coverage

| ID | File name | Critical snippet | Why it satisfies the question |
|---|---|---|---|
| AUDIT-F-01 | src/features/feed/feed.view.js, src/main.js, src/features/post-detail/post-detail.controller.js, src/features/post-detail/post-detail.view.js | `href: toDetailHref(item.id)` / `handleRoute(route)` / `load(id)` / `renderSanitizedText(textBody, viewModel.text)` | Feed cards navigate into the routed detail view, and the detail view renders the loaded story or job without relying on unsafe HTML. |
| AUDIT-F-02 | src/features/feed/feed.view.js, src/main.js, src/features/post-detail/post-detail.controller.js, src/features/post-detail/post-detail.view.js | `href: toDetailHref(item.id)` / `handleRoute(route)` / `load(id)` / `renderSanitizedText(textBody, viewModel.text)` | Job posts follow the same route and render pipeline as story posts, so they open through the same path without special handling. |
| AUDIT-F-03 | src/features/post-detail/post-detail.controller.js, src/features/polls/poll.view.js | `if (item.type === 'poll')` / `createPollView()` / `render(viewModel)` | Poll items are detected in the controller and handed to the poll renderer, which builds the poll UI and options list. |
| AUDIT-F-04 | src/features/feed/feed.view.js, src/features/feed/feed.controller.js | `handleSentinelIntersect(entries)` / `onStateChange(items, isLoading, error, hasMore)` / `if (isLoading || !hasMorePages)` | Infinite scroll is driven by an IntersectionObserver sentinel and guarded by loading state, so extra pages load only when needed and duplicates are suppressed. |
| AUDIT-F-05 | src/core/use-cases/get-item.js, src/features/comments/comments-tree.view.js | `const depthLimit = Math.min(maxDepth, MAX_COMMENT_TREE_DEPTH)` / `const sortNodesNewestFirst = (nodes)` / `childListFragment.append(createCommentNode(...))` | The tree builder recurses with a depth cap and the view sorts and renders each level newest-first, so comments stay ordered correctly. |
| AUDIT-G-01 | src/features/feed/feed.view.js, src/features/polls/poll.view.js, src/features/post-detail/post-detail.controller.js | `FEED_TYPES = [...]` / `const createPollView = () => {` / `if (item.type === 'poll')` | The UI exposes story, job, ask, show, and poll paths, so the required post types are present and discoverable. |
| AUDIT-G-02 | src/core/use-cases/list-items.js, src/features/feed/feed.view.js | `const compareNewestFirst = (left, right)` / `const sortedItems = collectedItems.toSorted(compareNewestFirst)` | Feed results are sorted newest-first before rendering, which keeps the visible order correct. |
| AUDIT-G-03 | src/core/use-cases/get-item.js, src/features/comments/comments-tree.view.js | `const commentWithParent = { ...commentResult.data, parent: parentId }` / `data-testid: COMMENTS_TREE_TEST_IDS.parent` | Each nested comment keeps its parent ID and the view displays that value directly, so parentage is visible in the UI. |
| AUDIT-G-04 | src/core/use-cases/poll-updates.js, src/features/live-banner/live-banner.controller.js, src/features/live-banner/live-banner.view.js | `const createPayload = (...)` / `const poll = async () => {` / `render(state)` / `role: 'status'` | Updates are diffed in the core use case, pushed through a signal, and surfaced by the live banner as an accessible notification. |
| AUDIT-G-05 | src/core/use-cases/poll-updates.js, src/infra/throttle.js | `export const MIN_POLL_INTERVAL_MS = 5000` / `if (currentTimeMs - lastPollAtMs < pollIntervalMs)` / `export const throttle = (fn, ms) => {` | The live-data path enforces a 5-second minimum interval and the general throttle utility applies the same timing discipline. |
| AUDIT-B-01 | src/features/feed/feed.view.js, src/main.js | `FEED_TYPES = Object.freeze([... 'ask', 'show'])` / `bindHeaderFeedTabs()` | Ask HN and Show HN are present alongside the main story, job, and poll paths. |
| AUDIT-B-02 | src/core/use-cases/get-item.js, src/features/comments/comments-tree.view.js | `buildCommentForest(...)` / `createCommentNode(...)` / `childListFragment.append(...)` | Nested comments are built recursively and rendered as child trees, so sub-comments are implemented. |

## Requirements Coverage

| Requirement | File name | Critical snippet | How the code achieves it |
|---|---|---|---|
| Handle stories, jobs, and polls | src/core/use-cases/list-items.js, src/features/feed/feed.view.js, src/features/post-detail/post-detail.controller.js, src/features/polls/poll.view.js | `const FEED_TYPES = Object.freeze(['top', 'new', 'ask', 'show', 'job'])` / `const createPollView = () => {` | The feed accepts the required feed types and the detail layer routes poll items into the poll renderer. |
| Render comments with the proper parent post | src/core/use-cases/get-item.js, src/features/comments/comments-tree.view.js | `parent: parentId` / `data-testid: COMMENTS_TREE_TEST_IDS.parent` | The tree builder attaches the parent ID to every nested comment and the view prints it. |
| Order posts and comments newest to oldest | src/core/use-cases/list-items.js, src/features/comments/comments-tree.view.js | `toSorted(compareNewestFirst)` / `sortNodesNewestFirst(nodes)` | Sorting happens before rendering in both the feed and the comment tree, so both stay newest-first. |
| Load more only when needed | src/features/feed/feed.view.js, src/features/feed/feed.controller.js | `IntersectionObserver` / `if (isLoading || !hasMorePages)` | Infinite scroll is sentinel-driven and guarded by loading flags, so extra requests are avoided. |
| Present the newest information every 5 seconds or more | src/core/use-cases/poll-updates.js, src/features/live-banner/live-banner.view.js | `MIN_POLL_INTERVAL_MS = 5000` / `role: 'status'` / `aria-live: 'polite'` | The poller throttles updates to at least 5 seconds and the banner announces them accessibly. |
| Avoid overloading the API | src/infra/hn-api-adapter.js, src/infra/cache-adapter.js, src/core/use-cases/list-items.js, src/core/use-cases/get-item.js | `FETCH_OPTIONS` / `validateItemPayload(value)` / `createCacheAdapter()` / `ITEM_FETCH_CONCURRENCY_CAP = 6` | The adapter validates and caches responses, and the core use cases cap concurrency so requests stay bounded. |
| Keep routing stable on static hosting | src/shared/router.js, src/main.js | `createHashRouter()` / `handleRoute(route)` / `clearCurrentRoute()` | The app uses hash routing and tears down the previous route before mounting the next one. |
| Sanitize API HTML before rendering | src/features/post-detail/post-detail.view.js, src/features/comments/comments-tree.view.js, src/features/polls/poll.view.js, src/shared/dom-helpers.js | `DOMPurify.sanitize(...)` / `createElement(...)` / `textContent` | Rich text is sanitized before insertion, while plain text goes through safe text sinks. |
| Keep relative time labels consistent | src/shared/time-format.js, src/features/feed/feed.view.js, src/features/post-detail/post-detail.view.js | `formatRelativeTime(value)` | A shared Temporal-based formatter is used everywhere the UI shows time. |
| Keep the live UI reactive without a framework | src/shared/signals.js, src/features/live-banner/live-banner.controller.js, src/main.js | `createSignal(initialValue)` / `subscribe(callback)` / `pollUpdates` | The notification state is handled with a small signal primitive instead of a global framework store. |

## Short Read

- If you want the shortest proof for a question, use the file name plus the critical snippet column.
- The main guarantees come from the core and infra layers: sorting, recursion limits, throttling, caching, and request caps.
- The UI layers mainly mount those core behaviors and keep the DOM safe.