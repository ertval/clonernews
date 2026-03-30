import { Temporal } from '@js-temporal/polyfill';
import { describe, expect, it } from 'vitest';

import { formatRelativeTime } from '../../../src/shared/time-format.js';

describe('time format', () => {
  it('formats a recent past timestamp', () => {
    const now = Temporal.Instant.from('2026-03-28T12:00:00Z');
    const tenMinutesAgo = Temporal.Instant.from('2026-03-28T11:50:00Z');

    expect(formatRelativeTime(tenMinutesAgo, now)).toBe('10 minutes ago');
  });

  it('formats a future timestamp', () => {
    const now = Temporal.Instant.from('2026-03-28T12:00:00Z');
    const inTwoHours = Temporal.Instant.from('2026-03-28T14:00:00Z');

    expect(formatRelativeTime(inTwoHours, now)).toBe('in 2 hours');
  });
});
