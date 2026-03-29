// Vite is kept minimal here because the app is a static SPA with a custom base path and test config.
// Public API: default Vite config export for dev server, build base path, and Vitest options.
// Constraints: configuration stays framework-agnostic and keeps tests deterministic in Node by default.
import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages serves this repository from a subpath, so asset URLs must be rooted accordingly.
  base: '/clonernews/',
  // Vitest stays colocated with Vite so the same workspace config drives both build and test runs.
  test: {
    // Node is enough for these adapter and entity tests, while jsdom is reserved for DOM-specific cases.
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.js'],
    clearMocks: true,
  },
});
