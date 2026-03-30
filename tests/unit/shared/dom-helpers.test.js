// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';

import {
  appendChildren,
  clearElement,
  createElement,
  createText,
  setText,
} from '../../../src/shared/dom-helpers.js';

describe('dom helpers', () => {
  it('creates elements using safe sinks', () => {
    const element = createElement('a', {
      className: 'link',
      text: 'Read more',
      attributes: {
        href: 'https://example.com',
        target: '_blank',
      },
      dataset: {
        testid: 'story-link',
      },
    });

    expect(element.tagName).toBe('A');
    expect(element.className).toBe('link');
    expect(element.textContent).toBe('Read more');
    expect(element.getAttribute('href')).toBe('https://example.com');
    expect(element.dataset.testid).toBe('story-link');
  });

  it('appends mixed children and clears content', () => {
    const element = document.createElement('div');
    const span = document.createElement('span');
    span.textContent = 'World';

    appendChildren(element, ['Hello ', createText('there '), span]);

    expect(element.textContent).toBe('Hello there World');

    setText(element, 'Reset');
    expect(element.textContent).toBe('Reset');

    clearElement(element);
    expect(element.childNodes).toHaveLength(0);
  });
});
