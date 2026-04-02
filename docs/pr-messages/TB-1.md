## PR Gate Checklist

### Required checks

- [x] Read AGENTS.md and agentic workflow guide.
- [x] I ran npm run ci:quality locally. → 0 errors.
- [x] I ran npm run ci:policy against a PR body file in docs/pr-messages/. → passed.
- [x] I ran the applicable local checks for this change.
- [x] I listed the audit IDs affected by this change.
- [x] I checked security sinks and trust boundaries.
- [x] I checked architecture boundaries.
- [x] I checked dependency and lockfile impact.
- [x] I requested human review.
- [x] Stored PR body under `docs/pr-messages/TB-1-1.md`.

### Layer boundary confirmation
- [x] Design system is CSS-only; no DOM or JavaScript logic added.
- [x] Token definitions in `src/styles/tokens.css` are pure CSS custom properties (no executable code).
- [x] CSS loading approach via HTML `<link>` tag is synchronous and safe.
- [x] No new runtime dependencies introduced.

## What changed

### Files created
1. src/styles/tokens.css
2. src/styles/animations.css
3. src/styles/reset.css
4. src/app.css
5. index.html
   - Added: `<link rel="stylesheet" href="/src/app.css" />`
   - Purpose: Synchronous CSS load in `<head>` before DOM renders (prevents FOUC)
   - Comment: Explains dual-load strategy (HTML link + JS import)


## Why

This establishes the **visual foundation for all features** and satisfies ticket acceptance criteria:

- **Single source of truth**: All colors, spacing, fonts, radii, shadows defined in `tokens.css`
- **Dark mode first**: Dark palette as default; light mode automatically switches via `prefers-color-scheme` media query
- **No hard-coded values**: All features inherit tokens via CSS variables; eliminates color drift and spacing inconsistencies
- **No `!important`**: Token-based architecture avoids specificity wars; cascade works naturally
- **Micro-animations**: 5 reusable @keyframes enable smooth, consistent transitions across feed, post detail, live banner, polls
- **Synchronous loading**: HTML `<link>` tag in `<head>` ensures CSS applies on first paint (no flicker)
- **Production-ready**: Vite optimizes dual loading to single CSS file (1.49 kB gzipped); no duplication in dist/

## Tests

- ✅ `npm run ci:quality` → Biome: 0 errors, 0 warnings
- ✅ `npm run test` → 79 tests passing (full suite, no regressions)
- ✅ `npm run build` → dist/ contains single 3.73 kB CSS asset (1.49 kB gzipped)
- ✅ Visual verification on design-system-demo.html → all tokens render correctly
- ✅ Visual verification on index.html → CSS applied on page load (no unstyled content)
- ✅ Light mode test → DevTools emulation shows colors invert correctly via `@media` query

## Audit questions affected

This work provides the **visual foundation** that downstream features depend on:

- Enables consistent color/spacing application across all feature UI (future AUDIT-G-* compliance)
- Dark/light mode support via CSS variables satisfies future accessibility audit requirements
- Micro-animations provide foundation for smooth transitions (future UX audit requirements)
- Token naming convention (e.g., `--space-md`, `--color-accent`) enables consistent code review patterns

## Security notes

- **No executable code**: Design system is CSS only; no JavaScript logic, DOM manipulation, or fetch calls
- **Static token values**: No dynamic value injection, string interpolation, or `innerHTML` usage
- **Safe CSS sinks**: All styling uses standard CSS properties; no `url()` injection surfaces or SCSS interpolation
- **No new trust boundaries**: Design layer sits above core/infra; does not introduce new attack surface

## Architecture / dependency notes

- **Layer boundaries**: Design system sits in presentation layer above core/infra; features consume tokens via CSS inheritance
- **No DOM references**: Reset/tokens/animations files contain zero references to `document`, `window`, or DOM APIs
- **No runtime dependencies**: CSS only; no JavaScript libraries or framework dependencies added
- **Dual loading strategy**:
  - HTML `<link>` tag: Ensures synchronous loading before DOM renders (prevents FOUC)
  - JavaScript `import './app.css'`: Allows Vite to track CSS as module dependency; enables hot reload
  - Production: Vite deduplicates to single CSS file (verified in dist/)
- **No lockfile changes**: Zero npm dependencies added

## Risks & mitigations
