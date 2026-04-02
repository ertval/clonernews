/*
 * Purpose: Render the live-data notification banner as a standalone presentation-only feature view.
 * Public API: createLiveBannerView({ onRefresh? }) -> { element, render(state), destroy() } plus LIVE_BANNER_TEST_IDS.
 * Constraints: This module owns only DOM creation and event wiring, accepts simple render state, and contains no polling or app-shell logic.
 */

import './live-banner.css';
import { createElement, setText } from '../../shared/dom-helpers.js';

// Stable test IDs define the public DOM contract for unit tests and later integration coverage.
export const LIVE_BANNER_TEST_IDS = Object.freeze({
  root: 'live-banner',
  message: 'live-banner-message',
  refreshButton: 'live-banner-refresh',
});

// Positive integer counts are the only values that should produce a visible update banner.
const isPositiveInteger = (value) => Number.isInteger(value) && value > 0;

// Hidden-state rendering is centralized so initial, invalid, and reset paths stay identical.
const applyHiddenState = ({ element, message, refreshButton }) => {
  // The feature boundary stays mounted but hidden so callers can render eagerly without stale announcements.
  element.hidden = true;
  // The live-region text is cleared so prior update counts are not re-announced accidentally.
  setText(message, '');
  // The refresh action hides alongside the banner because there is nothing actionable while hidden.
  refreshButton.hidden = true;
};

// Visible-state rendering keeps the count formatting in one place so callers only pass integers.
const applyVisibleState = ({ element, message, refreshButton }, updateCount) => {
  // The banner becomes visible only after the message has a valid actionable count.
  element.hidden = false;
  setText(
    message,
    `Newest information: ${updateCount} update${updateCount === 1 ? '' : 's'} available`,
  );
  // The refresh button becomes actionable only when new updates are present.
  refreshButton.hidden = false;
};

/**
 * @param {{ onRefresh?: () => void }} [dependencies]
 * @returns {{ element: HTMLElement, render(state?: { isVisible?: boolean, updateCount?: number } | undefined): void, destroy(): void }}
 */
export const createLiveBannerView = ({ onRefresh = () => {} } = {}) => {
  // The root section marks the feature boundary and acts as the live region announced to assistive tech.
  const element = createElement('section', {
    className: 'live-banner',
    attributes: {
      'data-testid': LIVE_BANNER_TEST_IDS.root,
      role: 'status',
      'aria-live': 'polite',
      'aria-atomic': 'true',
    },
  });

  // Message text stays in its own node so render() can update copy without touching button state.
  const message = createElement('p', {
    className: 'live-banner__message',
    attributes: {
      'data-testid': LIVE_BANNER_TEST_IDS.message,
    },
  });

  // The explicit button keeps refresh behavior keyboard-accessible and decoupled from the surrounding region.
  const refreshButton = createElement('button', {
    className: 'live-banner__refresh',
    text: 'Refresh',
    attributes: {
      type: 'button',
      'data-testid': LIVE_BANNER_TEST_IDS.refreshButton,
    },
  });

  // Click handling is injected so the view remains reusable regardless of how refresh is orchestrated later.
  const handleRefreshClick = () => {
    onRefresh();
  };

  // Static assembly happens once so later renders only flip visibility and message text.
  element.append(message, refreshButton);
  // The button listener is attached once and removed during destroy() to keep the view leak-free.
  refreshButton.addEventListener('click', handleRefreshClick);
  // The banner starts hidden because mounting it should not announce updates before polling has run.
  applyHiddenState({ element, message, refreshButton });

  return {
    element,
    // Rendering accepts simple state so polling and diff semantics stay outside the view boundary.
    render(state) {
      // Invalid or hidden state collapses to the shared hidden rendering contract.
      if (state?.isVisible !== true || !isPositiveInteger(state?.updateCount)) {
        applyHiddenState({ element, message, refreshButton });
        return;
      }

      // Valid visible state renders the formatted count and reveals the refresh action.
      applyVisibleState({ element, message, refreshButton }, state.updateCount);
    },
    // Cleanup removes the button listener so repeated mounts do not accumulate duplicate callbacks.
    destroy() {
      refreshButton.removeEventListener('click', handleRefreshClick);
    },
  };
};
