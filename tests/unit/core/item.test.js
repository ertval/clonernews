import { describe, expect, it } from 'vitest';

import {
  HN_ITEM_FIELD_NAMES,
  HN_ITEM_TYPES,
  isHnItemType,
} from '../../../src/core/entities/item.js';

describe('hn item entity', () => {
  it('exposes the expected item types', () => {
    expect(HN_ITEM_TYPES).toEqual(['story', 'job', 'poll', 'pollopt', 'comment']);
    expect(isHnItemType('story')).toBe(true);
    expect(isHnItemType('unknown')).toBe(false);
  });

  it('lists the expected HN field names', () => {
    expect(HN_ITEM_FIELD_NAMES).toContain('title');
    expect(HN_ITEM_FIELD_NAMES).toContain('parent');
  });
});
