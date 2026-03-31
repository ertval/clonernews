/*
 * Purpose: Configure Playwright so end-to-end checks only target dedicated e2e specs.
 * Public API: Playwright Test config used by the `playwright test` CLI command.
 */

import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.js',
  fullyParallel: false,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
});
