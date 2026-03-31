# 🌊 clonernews

> A polished, vanilla JavaScript Hacker News client with a feature-first architecture, strong UI foundations, and a strict safety posture.

## ✨ What this is

`clonernews` is a static Hacker News app built with Vite and plain JavaScript. The codebase is structured around clean boundaries so the domain stays pure, the infrastructure stays focused on I/O, and the UI stays accessible and easy to extend.

## 🎨 Design direction

The visual direction is deliberate: a dark, editorial-style canvas, warm accents, expressive typography, and lightweight motion. The goal is to feel sharp and readable instead of generic or overfitted to a framework.

## Start Here From Zero

If you are opening this repo fresh, use this order:

1. Install Node.js and npm.
2. Run `npm ci` from the repository root to install the exact locked dependencies.
3. Read [AGENTS.md](AGENTS.md) and [docs/README.md](docs/README.md) before changing code.
4. Start the app with `npm run dev`.

## Scripts And Workflow

Use these scripts as the working loop for this repo:

- `npm run dev` starts the Vite dev server.
- `npm run check` runs Biome checks.
- `npm test` runs the Vitest suite.
- `npm run test:e2e` runs Playwright checks.
- `npm run build` creates the production bundle.
- `npm run preview` serves the production build locally.
- `npm run ci:guards` runs the repository guard scripts.
- `npm run ci:quality` runs the full quality gate: check, guards, unit tests, e2e, and build.
- `npm run ci:policy -- --file docs/pr-messages/<name>.md` validates the PR template and architecture boundaries.
- `npm run ci:all -- --file docs/pr-messages/<name>.md` runs both quality and policy gates.

Suggested workflow:

1. Make changes in `src/features/`, `src/infra/`, or `src/core/` as appropriate.
2. Run `npm run check` and `npm test` while iterating.
3. Run `npm run ci:quality` before asking for review.
4. Keep the repo rules in mind: use vanilla JavaScript only, keep `src/core/` pure, keep I/O in `src/infra/`, and keep UI work inside `src/features/`.

## 🧱 Architecture

- `src/core/` for pure entities and use cases.
- `src/infra/` for adapters and runtime I/O.
- `src/shared/` for reusable UI primitives.
- `src/features/` for feature-local views and controllers.

## 📚 Documentation

- Start here for contribution flow, reading order, and templates: [docs/README.md](docs/README.md)
- Team operating model and PR discipline: [docs/agentic-workflow-guide.md](docs/agentic-workflow-guide.md)
- Work breakdown, tracks, and dependencies: [docs/implementation-plan.md](docs/implementation-plan.md)
- Live ticket status and ownership: [docs/tickets.md](docs/tickets.md)

## 🚧 Phase 0 status

The shared kick-off, initial infra layer, and core styling foundation are in place:

- Project config is in place.
- Core contract files exist.
- Shared utilities are implemented and tested.
- HN API adapter, cache adapter, throttle utility, and core use-cases are implemented and test-backed.
- The starter UI, typography system, and design tokens are wired into the bootstrap shell.

## 🔎 Notes

- HN API HTML fields will be sanitized before insertion in later feature work.
- Hash routing is used so the app can run cleanly on GitHub Pages.
- The implementation plan and ticket tracker remain the source of truth for remaining work.

## 📌 Next steps

1. Build feed/detail/comments/poll feature views and the app shell wiring.
2. Finish the integration smoke tests and audit traceability matrix.
3. Expand audit coverage and finalize the deployment workflow.