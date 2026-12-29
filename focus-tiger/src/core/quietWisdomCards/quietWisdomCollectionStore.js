/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T153-K2c — private, local Quiet Wisdom Cards collection.
 *
 * Stores only words the user explicitly confirmed. Default storage is memory.
 * No persistent storage key is registered here; later wiring supplies an adapter.
 */

import { isInnerMirrorCrisis } from '../innerMirror/innerMirrorCrisis.js';

/** @typedef {'4:5' | '16:10'} QuietWisdomAspect */
/** @typedef {{ id: string, text: string, createdAt: string, aspect: QuietWisdomAspect }} QuietWisdomCollectionRecord */
/**
 * Keyless adapter. read() returns a serialized JSON array, or null when empty.
 * write() persists a serialized JSON array; returning false signals failure.
 * @typedef {{ read: () => string | null | undefined, write: (value: string) => void | boolean }} QuietWisdomCollectionAdapter
 */

export const QUIET_WISDOM_COLLECTION_ASPECTS = Object.freeze(['4:5', '16:10']);

const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

/** @param {unknown} value */
function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** @param {unknown} value */
function isAspect(value) {
  return value === '4:5' || value === '16:10';
}

/**
 * @param {unknown} value
 * @param {boolean} [allowOtherInput]
 * @returns {string | null}
 */
function toIso(value, allowOtherInput = false) {
  try {
    let ms = NaN;
    if (typeof value === 'string' && ISO_TIME.test(value)) ms = Date.parse(value);
    else if (allowOtherInput && typeof value === 'number') ms = value;
    else if (allowOtherInput && value instanceof Date) ms = value.getTime();
    if (!Number.isFinite(ms)) return null;
    const iso = new Date(ms).toISOString();
    return ISO_TIME.test(iso) ? iso : null;
  } catch {
    return null;
  }
}

/** @returns {QuietWisdomCollectionAdapter} */
export function createMemoryQuietWisdomCollectionAdapter() {
  /** @type {string | null} */
  let value = null;
  return {
    read() {
      return value;
    },
    write(next) {
      value = next;
    }
  };
}

/**
 * Wrap a Storage-like adapter using a key supplied by later wiring.
 * This module never chooses or registers a persistent key itself.
 * @param {{ getItem: (key: string) => string | null, setItem: (key: string, value: string) => void }} storage
 * @param {string} storageKey
 * @returns {QuietWisdomCollectionAdapter}
 */
export function createQuietWisdomCollectionStorageAdapter(storage, storageKey) {
  const valid =
    Boolean(storage) &&
    typeof storage.getItem === 'function' &&
    typeof storage.setItem === 'function' &&
    typeof storageKey === 'string' &&
    storageKey.trim().length > 0;
  return {
    read() {
      if (!valid) throw new Error('storage-unavailable');
      return storage.getItem(storageKey);
    },
    write(value) {
      if (!valid) throw new Error('storage-unavailable');
      storage.setItem(storageKey, value);
    }
  };
}

/**
 * @param {unknown} raw
 * @returns {QuietWisdomCollectionRecord | null}
 */
function readRecord(raw) {
  if (!isObject(raw)) return null;
  const row = /** @type {any} */ (raw);
  if (
    (Object.prototype.hasOwnProperty.call(row, 'confirmed') && row.confirmed !== true) ||
    (Object.prototype.hasOwnProperty.call(row, 'userConfirmed') && row.userConfirmed !== true)
  ) {
    return null;
  }
  if (typeof row.id !== 'string' || !row.id.trim()) return null;
  if (typeof row.text !== 'string' || !row.text.trim()) return null;
  if (!isAspect(row.aspect)) return null;
  const createdAt = toIso(row.createdAt);
  if (!createdAt) return null;
  return { id: row.id.trim(), text: row.text.trim(), createdAt, aspect: row.aspect };
}

function generateId() {
  try {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
      return 'qw-' + globalThis.crypto.randomUUID();
    }
  } catch {
    /* use fallback */
  }
  return 'qw-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
}

/** @param {string} reason */
function fail(reason) {
  return { ok: false, reason };
}

/**
 * Create a private collection.
 *
 * checkCrisis is an optional additional check. It can only restrict further;
 * the shared isInnerMirrorCrisis guard always runs and cannot be disabled.
 *
 * @param {{
 *   storage?: QuietWisdomCollectionAdapter,
 *   now?: () => Date | number | string,
 *   createId?: () => string,
 *   locale?: string,
 *   checkCrisis?: (input: { text: string }) => boolean
 * }} [options]
 */
export function createQuietWisdomCollectionStore(options = {}) {
  const opts = options || {};
  const storage =
    opts.storage === undefined ? createMemoryQuietWisdomCollectionAdapter() : opts.storage;
  const now = typeof opts.now === 'function' ? opts.now : () => Date.now();
  const createId = typeof opts.createId === 'function' ? opts.createId : generateId;

  /**
   * 'crisis' and 'unknown' are both excluded from every output.
   * @param {string} text
   * @returns {'safe' | 'crisis' | 'unknown'}
   */
  function safety(text) {
    try {
      const result = isInnerMirrorCrisis({
        text,
        locale: typeof opts.locale === 'string' ? opts.locale : 'en'
      });
      if (result === true) return 'crisis';
      if (result !== false) return 'unknown';
      if (opts.checkCrisis !== undefined) {
        const extra = opts.checkCrisis({ text });
        if (extra === true) return 'crisis';
        if (extra !== false) return 'unknown';
      }
      return 'safe';
    } catch {
      return 'unknown';
    }
  }

  /** @param {QuietWisdomCollectionRecord} record */
  function recordSafety(record) {
    const text = safety(record.text);
    if (text === 'crisis') return 'crisis';
    const id = safety(record.id);
    if (id === 'crisis') return 'crisis';
    if (text !== 'safe' || id !== 'safe') return 'unknown';
    return 'safe';
  }

  function load() {
    /** @type {string | null | undefined} */
    let raw;
    try {
      if (!storage || typeof storage.read !== 'function') {
        return { available: false, records: /** @type {QuietWisdomCollectionRecord[]} */ ([]) };
      }
      raw = storage.read();
    } catch {
      return { available: false, records: /** @type {QuietWisdomCollectionRecord[]} */ ([]) };
    }
    /** @type {QuietWisdomCollectionRecord[]} */
    const records = [];
    try {
      if (typeof raw === 'string' && raw.length > 0) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const seen = new Set();
          for (const item of parsed) {
            const record = readRecord(item);
            if (!record || seen.has(record.id)) continue;
            seen.add(record.id);
            records.push(record);
          }
        }
      }
    } catch {
      records.length = 0;
    }
    return { available: true, records: sortNewest(records) };
  }

  /** @param {QuietWisdomCollectionRecord[]} records */
  function visible(records) {
    return records.filter((record) => recordSafety(record) === 'safe');
  }

  /**
   * Drop known crisis records on mutation. Keep records temporarily hidden by a
   * failed check so a transient failure cannot erase the user's own words.
   * @param {QuietWisdomCollectionRecord[]} records
   */
  function retain(records) {
    return records.filter((record) => recordSafety(record) !== 'crisis');
  }

  /** @param {QuietWisdomCollectionRecord[]} records */
  function persist(records) {
    try {
      if (!storage || typeof storage.write !== 'function') return false;
      return storage.write(JSON.stringify(sortNewest(records))) !== false;
    } catch {
      return false;
    }
  }

  /**
   * Save words confirmed by the user. Edited words require the same confirmation.
   * Accepts `aspect`, or the modal snapshot field `aspectRatio`.
   *
   * @param {{
   *   text: string,
   *   aspect?: QuietWisdomAspect,
   *   aspectRatio?: QuietWisdomAspect,
   *   confirmed?: boolean,
   *   userConfirmed?: boolean,
   *   id?: string,
   *   createdAt?: string | number | Date,
   *   semanticCrisis?: boolean,
   *   route?: string
   * }} input
   */
  function save(input) {
    try {
      if (!isObject(input)) return fail('unconfirmed');
      const confirmed =
        input.confirmed === true || input.userConfirmed === true;
      if (
        !confirmed ||
        (input.confirmed !== undefined && input.confirmed !== true) ||
        (input.userConfirmed !== undefined && input.userConfirmed !== true)
      ) {
        return fail('unconfirmed');
      }
      const text = typeof input.text === 'string' ? input.text.trim() : '';
      if (!text) return fail('empty_text');

      let aspect = input.aspect;
      if (input.aspectRatio !== undefined) {
        if (aspect !== undefined && aspect !== input.aspectRatio) {
          return fail('invalid_aspect');
        }
        aspect = input.aspectRatio;
      }
      if (aspect === undefined) aspect = '4:5';
      if (!isAspect(aspect)) return fail('invalid_aspect');

      if (input.semanticCrisis !== undefined || input.route !== undefined) {
        const routed = isInnerMirrorCrisis({
          text,
          semanticCrisis: input.semanticCrisis === true,
          route: input.route
        });
        if (routed === true) return fail('crisis_blocked');
        if (routed !== false) return fail('crisis_check_failed');
      }
      const textSafety = safety(text);
      if (textSafety === 'crisis') return fail('crisis_blocked');
      if (textSafety !== 'safe') return fail('crisis_check_failed');

      const createdAt =
        input.createdAt === undefined ? toIso(now(), true) : toIso(input.createdAt, true);
      if (!createdAt) return fail('invalid_created_at');

      const loaded = load();
      if (!loaded.available) return fail('storage_unavailable');

      let id;
      if (input.id !== undefined) {
        if (typeof input.id !== 'string' || !input.id.trim()) return fail('invalid_id');
        id = input.id.trim();
        if (loaded.records.some((record) => record.id === id)) return fail('duplicate_id');
      } else {
        for (let attempt = 0; attempt < 10; attempt += 1) {
          const candidate = createId();
          if (
            typeof candidate === 'string' &&
            candidate.trim() &&
            !loaded.records.some((record) => record.id === candidate.trim())
          ) {
            id = candidate.trim();
            break;
          }
        }
        if (!id) return fail('invalid_id');
      }
      const idSafety = safety(id);
      if (idSafety === 'crisis') return fail('crisis_blocked');
      if (idSafety !== 'safe') return fail('crisis_check_failed');

      /** @type {QuietWisdomCollectionRecord} */
      const record = {
        id,
        text,
        createdAt,
        aspect: /** @type {QuietWisdomAspect} */ (aspect)
      };
      if (!persist([record, ...retain(loaded.records)])) return fail('storage_unavailable');
      return { ok: true, item: { ...record } };
    } catch {
      return fail('unavailable');
    }
  }

  /** Newest first. Equal timestamps keep their stored order. */
  function list() {
    try {
      return visible(load().records).map((record) => ({ ...record }));
    } catch {
      return [];
    }
  }

  /**
   * Replace the words or aspect of one saved card after explicit confirmation.
   * @param {string} id
   * @param {{ text?: string, aspect?: QuietWisdomAspect, confirmed?: boolean, userConfirmed?: boolean }} changes
   */
  function update(id, changes) {
    try {
      if (!isObject(changes)) return fail('unconfirmed');
      if (
        !(changes.confirmed === true || changes.userConfirmed === true) ||
        (changes.confirmed !== undefined && changes.confirmed !== true) ||
        (changes.userConfirmed !== undefined && changes.userConfirmed !== true)
      ) {
        return fail('unconfirmed');
      }
      const loaded = load();
      if (!loaded.available) return fail('storage_unavailable');
      const index = loaded.records.findIndex((record) => record.id === id);
      if (index < 0) return fail('not_found');
      const previous = loaded.records[index];
      const previousSafety = recordSafety(previous);
      if (previousSafety === 'crisis') return fail('crisis_blocked');
      if (previousSafety !== 'safe') return fail('crisis_check_failed');

      const rawText = changes.text === undefined ? previous.text : changes.text;
      const text = typeof rawText === 'string' ? rawText.trim() : '';
      if (!text) return fail('empty_text');
      const aspect = changes.aspect === undefined ? previous.aspect : changes.aspect;
      if (!isAspect(aspect)) return fail('invalid_aspect');
      const textSafety = safety(text);
      if (textSafety === 'crisis') return fail('crisis_blocked');
      if (textSafety !== 'safe') return fail('crisis_check_failed');

      /** @type {QuietWisdomCollectionRecord} */
      const next = {
        id: previous.id,
        text,
        createdAt: previous.createdAt,
        aspect: /** @type {QuietWisdomAspect} */ (aspect)
      };
      const records = loaded.records.slice();
      records[index] = next;
      if (!persist(retain(records))) return fail('storage_unavailable');
      return { ok: true, item: { ...next } };
    } catch {
      return fail('unavailable');
    }
  }

  /** @param {string} id */
  function remove(id) {
    try {
      if (typeof id !== 'string' || !id.trim()) return fail('invalid_id');
      const loaded = load();
      if (!loaded.available) return fail('storage_unavailable');
      const target = id.trim();
      const kept = loaded.records.filter((record) => record.id !== target);
      if (kept.length === loaded.records.length) return fail('not_found');
      if (!persist(retain(kept))) return fail('storage_unavailable');
      return { ok: true };
    } catch {
      return fail('unavailable');
    }
  }

  function clear() {
    try {
      if (!persist([])) return fail('storage_unavailable');
      return { ok: true };
    } catch {
      return fail('unavailable');
    }
  }

  /**
   * Read-only snapshot for T147 portfolio and T155 reflection collection.
   * Always rechecks the shared crisis guard.
   */
  function exportQuietWisdomCollection() {
    try {
      return Object.freeze(list().map((record) => Object.freeze({ ...record })));
    } catch {
      return Object.freeze([]);
    }
  }

  return Object.freeze({
    save,
    update,
    list,
    remove,
    delete: remove,
    clear,
    exportQuietWisdomCollection,
    listQuietWisdomCollectionForExport: exportQuietWisdomCollection
  });
}

/** @param {QuietWisdomCollectionRecord[]} records */
function sortNewest(records) {
  return records
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/**
 * Functional export helper. Does not write.
 * @param {{ exportQuietWisdomCollection: () => ReadonlyArray<Readonly<QuietWisdomCollectionRecord>> }} store
 */
export function exportQuietWisdomCollection(store) {
  try {
    if (!store || typeof store.exportQuietWisdomCollection !== 'function') {
      return Object.freeze([]);
    }
    return Object.freeze(
      store.exportQuietWisdomCollection().map((record) => Object.freeze({ ...record }))
    );
  } catch {
    return Object.freeze([]);
  }
}

/** Alias for consumers that prefer a listing name. */
export const listQuietWisdomCollectionForExport = exportQuietWisdomCollection;
