/*
 * Purpose: Guard the static landing page contract so root-index regressions are caught without browser runtime.
 * Public API under test: root index.html markup for welcome shell and app-entry call-to-action.
 * Constraints: assertions stay string-based to keep the test fast and independent from jsdom behavior.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

// The root landing file is intentionally static, so reading it directly is the most stable contract check.
const readRootLandingHtml = () => {
  const landingPath = resolve(process.cwd(), 'index.html');
  return readFileSync(landingPath, 'utf8');
};

describe('root landing page contract', () => {
  it('includes a welcome shell and a visible open-app CTA', () => {
    // The welcome shell gives users a distinct intro route before entering the SPA runtime.
    const landingHtml = readRootLandingHtml();

    expect(landingHtml).toMatch(/data-testid="welcome-root"/);
    expect(landingHtml).toMatch(/data-testid="welcome-open-app"/);
  });

  it('routes the open-app CTA to the app feed hash entrypoint', () => {
    // The CTA target must include the SPA hash route so both dev and preview land on feed consistently.
    const landingHtml = readRootLandingHtml();

    expect(landingHtml).toMatch(/href="\/clonernews\/clonernews\/index\.html#\/"/);
  });
});
