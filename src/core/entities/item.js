// Core item contracts stay pure so feature and infra layers can validate Hacker News payloads consistently.
/**
 * @typedef {'story' | 'job' | 'poll' | 'pollopt' | 'comment'} HnItemType
 */

/**
 * @typedef {Object} HnItem
 * @property {number} id
 * @property {HnItemType} type
 * @property {string=} by
 * @property {number=} time
 * @property {string=} text
 * @property {number[]=} kids
 * @property {string=} url
 * @property {number=} score
 * @property {string=} title
 * @property {number[]=} parts
 * @property {number=} descendants
 * @property {number=} parent
 */

/**
 * @typedef {ReadonlyArray<'id' | 'type' | 'by' | 'time' | 'text' | 'kids' | 'url' | 'score' | 'title' | 'parts' | 'descendants' | 'parent'>} HnItemFieldNames
 */

export const HN_ITEM_TYPES = Object.freeze(['story', 'job', 'poll', 'pollopt', 'comment']);

export const HN_ITEM_FIELD_NAMES = Object.freeze([
  'id',
  'type',
  'by',
  'time',
  'text',
  'kids',
  'url',
  'score',
  'title',
  'parts',
  'descendants',
  'parent',
]);

export const isHnItemType = (value) => HN_ITEM_TYPES.includes(value);
