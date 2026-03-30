import { describe, expect, it } from 'vitest';

import { createComputed, createEffect, createSignal } from '../../../src/shared/signals.js';

describe('signals', () => {
  it('updates a signal value through get and set', () => {
    const count = createSignal(1);

    expect(count.get()).toBe(1);

    count.set(3);

    expect(count.get()).toBe(3);
  });

  it('re-runs effects when dependencies change', () => {
    const count = createSignal(1);
    const values = [];

    createEffect(() => {
      values.push(count.get());
    });

    count.set(2);

    expect(values).toEqual([1, 2]);
  });

  it('derives computed values from signals', () => {
    const count = createSignal(2);
    const doubled = createComputed(() => count.get() * 2);

    expect(doubled.get()).toBe(4);

    count.set(5);

    expect(doubled.get()).toBe(10);
  });
});
