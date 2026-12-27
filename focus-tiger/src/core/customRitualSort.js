/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Custom Rituals Library sorting (queue #16 UX follow-up).
 *
 * Pure, DOM-free view sorting for the "My Practices" list:
 *   - 'recent'    (default): newest activity first (lastUsedAt → updatedAt → createdAt)
 *   - 'most_used': highest usage / completion count first
 *   - 'name':      locale-aware A–Z by title
 *
 * Also holds the small device-local usage recorder that keeps `useCount` and
 * `lastUsedAt` on each ritual record inside the existing, already registered
 * `focus-tiger.custom-rituals.v1` library (no new storage key).
 */

import {
  readCustomRitualLibrary,
  writeCustomRitualLibrary
} from './customRitual/customRitualStore.js';

export const CUSTOM_RITUAL_LIBRARY_SORT_MODES = Object.freeze([
  'recent',
  'most_used',
  'name'
]);

export const CUSTOM_RITUAL_LIBRARY_SORT_DEFAULT = 'recent';

const COUNT_KEYS = Object.freeze([
  'useCount',
  'completedCount',
  'sessionsCompleted',
  'runCount'
]);

const RECENT_KEYS = Object.freeze(['lastUsedAt', 'updatedAt', 'createdAt']);

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * @param {unknown} raw
 * @returns {'recent' | 'most_used' | 'name'}
 */
export function normalizeCustomRitualSortMode(raw) {
  if (typeof raw !== 'string') return CUSTOM_RITUAL_LIBRARY_SORT_DEFAULT;
  const key = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (key === 'most_used' || key === 'mostused') return 'most_used';
  if (key === 'name' || key === 'title' || key === 'a_z') return 'name';
  if (key === 'recent') return 'recent';
  return CUSTOM_RITUAL_LIBRARY_SORT_DEFAULT;
}

/**
 * @param {unknown} value
 * @returns {number | null}
 */
function toEpochMs(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  if (typeof value === 'string' && value.trim()) {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

/**
 * @param {unknown} item
 * @returns {number | null}
 */
function recentTimestamp(item) {
  if (!isPlainObject(item)) return null;
  for (const key of RECENT_KEYS) {
    const ms = toEpochMs(item[key]);
    if (ms != null) return ms;
  }
  return null;
}

/**
 * @param {unknown} value
 * @returns {number | null}
 */
function toCount(value) {
  const n = typeof value === 'string' && value.trim() ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return null;
  return Math.floor(n);
}

/**
 * @param {unknown} item
 * @returns {string | null}
 */
function itemId(item) {
  if (!isPlainObject(item)) return null;
  return typeof item.id === 'string' && item.id ? item.id : null;
}

/**
 * @param {unknown} item
 * @param {{ usageCountsById?: unknown }} options
 * @returns {number}
 */
function usageCount(item, options) {
  const source = options?.usageCountsById;
  const id = itemId(item);
  if (source && id != null) {
    let raw;
    try {
      if (typeof source === 'function') raw = source(id, item);
      else if (source instanceof Map) raw = source.get(id);
      else if (isPlainObject(source) && Object.hasOwn(source, id)) raw = source[id];
    } catch {
      raw = undefined;
    }
    const fromSource = toCount(raw);
    if (fromSource != null) return fromSource;
  }
  if (isPlainObject(item)) {
    for (const key of COUNT_KEYS) {
      const n = toCount(item[key]);
      if (n != null) return n;
    }
  }
  return 0;
}

/**
 * @param {unknown} item
 * @returns {string}
 */
function titleOf(item) {
  if (!isPlainObject(item) || typeof item.title !== 'string') return '';
  return item.title.trim();
}

/**
 * @param {unknown} locale
 * @returns {string | undefined}
 */
function collatorLocale(locale) {
  if (typeof locale !== 'string' || !locale.trim()) return undefined;
  const l = locale.trim();
  if (l === 'zh') return 'zh-Hans-CN';
  if (l === 'ja') return 'ja';
  return l;
}

/**
 * Descending recent compare; undated items go last. 0 when tied.
 */
function compareRecent(a, b) {
  if (a.recent == null && b.recent == null) return 0;
  if (a.recent == null) return 1;
  if (b.recent == null) return -1;
  return b.recent - a.recent;
}

/**
 * Pure, stable sort of custom ritual library items. Never mutates `items`.
 * Malformed entries and missing fields are tolerated without throwing.
 *
 * @param {unknown} items
 * @param {unknown} [mode]
 * @param {{ locale?: string, usageCountsById?: Map<string, number> | Record<string, number> | ((id: string, item: unknown) => unknown) }} [options]
 * @returns {unknown[]}
 */
export function sortCustomRitualLibraryItems(items, mode = CUSTOM_RITUAL_LIBRARY_SORT_DEFAULT, options = {}) {
  if (!Array.isArray(items)) return [];
  const resolved = normalizeCustomRitualSortMode(mode);
  const opts = isPlainObject(options) ? options : {};
  const decorated = items.map((item, index) => ({
    item,
    index,
    recent: recentTimestamp(item),
    title: titleOf(item),
    count: resolved === 'most_used' ? usageCount(item, opts) : 0
  }));
  if (decorated.length < 2) return decorated.map((d) => d.item);

  const locale = collatorLocale(opts.locale);
  let collator;
  try {
    collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
  } catch {
    collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
  }
  const compareName = (a, b) => {
    if (!a.title && !b.title) return 0;
    if (!a.title) return 1;
    if (!b.title) return -1;
    return collator.compare(a.title, b.title);
  };

  decorated.sort((a, b) => {
    let c = 0;
    if (resolved === 'recent') {
      c = compareRecent(a, b);
    } else if (resolved === 'most_used') {
      c = b.count - a.count || compareRecent(a, b) || compareName(a, b);
    } else {
      c = compareName(a, b) || compareRecent(a, b);
    }
    return c || a.index - b.index;
  });
  return decorated.map((d) => d.item);
}

/**
 * Record one completed practice of a saved custom ritual: increments `useCount`
 * and stamps `lastUsedAt`. Stored inside the existing library record, so no new
 * storage key is introduced. Never throws; returns false when nothing changed.
 *
 * @param {unknown} ritualId
 * @param {Storage | null | undefined} [storage]
 * @param {Date | number | string} [now]
 * @returns {boolean}
 */
export function recordCustomRitualLibraryUse(ritualId, storage, now = new Date()) {
  try {
    if (typeof ritualId !== 'string' || !ritualId) return false;
    let store = storage;
    if (!store || typeof store.getItem !== 'function') {
      try {
        store = globalThis.localStorage ?? null;
      } catch {
        store = null;
      }
    }
    if (!store) return false;
    const library = readCustomRitualLibrary(store);
    const ritual = library.rituals.find((r) => r && r.id === ritualId);
    if (!ritual) return false;
    const prev = toCount(ritual.useCount) ?? 0;
    ritual.useCount = prev + 1;
    const stamp = now instanceof Date ? now : new Date(now);
    ritual.lastUsedAt = Number.isFinite(stamp.getTime())
      ? stamp.toISOString()
      : new Date().toISOString();
    writeCustomRitualLibrary(library, store);
    return true;
  } catch {
    return false;
  }
}
