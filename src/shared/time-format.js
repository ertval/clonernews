import { Temporal } from '@js-temporal/polyfill';

const relativeTimeFormatter = new Intl.RelativeTimeFormat('en', {
  numeric: 'auto',
});

const timeUnits = [
  { unit: 'year', seconds: 60 * 60 * 24 * 365 },
  { unit: 'month', seconds: 60 * 60 * 24 * 30 },
  { unit: 'day', seconds: 60 * 60 * 24 },
  { unit: 'hour', seconds: 60 * 60 },
  { unit: 'minute', seconds: 60 },
  { unit: 'second', seconds: 1 },
];

const toInstant = (value) => {
  if (value instanceof Temporal.Instant) {
    return value;
  }

  if (typeof value === 'number') {
    return Temporal.Instant.fromEpochMilliseconds(value * 1000);
  }

  if (typeof value === 'string') {
    return Temporal.Instant.from(value);
  }

  throw new TypeError('Expected an epoch second number, ISO string, or Temporal.Instant.');
};

/**
 * Formats an HN timestamp as relative time.
 *
 * @param {number | string | Temporal.Instant} value
 * @param {Temporal.Instant=} now
 * @returns {string}
 */
export const formatRelativeTime = (value, now = Temporal.Now.instant()) => {
  const instant = toInstant(value);
  const differenceInSeconds = Math.trunc(
    (now.epochMilliseconds - instant.epochMilliseconds) / 1000,
  );

  if (differenceInSeconds === 0) {
    return 'now';
  }

  const absoluteDifference = Math.abs(differenceInSeconds);

  for (const { unit, seconds } of timeUnits) {
    if (absoluteDifference >= seconds || unit === 'second') {
      const amount = -Math.trunc(differenceInSeconds / seconds);

      return relativeTimeFormatter.format(amount, unit);
    }
  }

  return 'now';
};
