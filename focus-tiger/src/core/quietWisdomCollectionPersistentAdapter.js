/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T153-K2f — device-local persistent adapter for the private Quiet Wisdom
 * Cards collection.
 *
 * Same keyless read() / write(value) contract as the collection store adapter:
 * read() returns the serialized JSON array (or null when empty), write()
 * returns false on failure. Pass it as createQuietWisdomCollectionStore({ storage }).
 *
 * Lives in src/core/ because the quietWisdomCards/ directory guards forbid
 * localStorage and registered storage-key literals inside that directory.
 *
 * Never throws. Unavailable or throwing storage reads back as null; when the
 * default browser storage is missing entirely, the adapter keeps the value in
 * memory for this session. Corrupt JSON or a non-array payload reads back as an
 * empty collection; unreadable rows inside an array are dropped.
 */

import { QUIET_WISDOM_COLLECTION_STORAGE_KEY } from './localStateKeys.js';

export { QUIET_WISDOM_COLLECTION_STORAGE_KEY };

const EMPTY = '[]';

function isRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

/** @param {unknown} row */
function isStorableRow(row) {
  if (!isRecord(row)) return false;
  const r = /** @type {any} */ (row);
  if (hasOwn(r, 'confirmed') && r.confirmed !== true) return false;
  if (hasOwn(r, 'userConfirmed') && r.userConfirmed !== true) return false;
  if (typeof r.id !== 'string' || !r.id.trim()) return false;
  if (typeof r.text !== 'string' || !r.text.trim()) return false;
  if (r.aspect !== '4:5' && r.aspect !== '16:10') return false;
  if (typeof r.createdAt !== 'string' || !Number.isFinite(Date.parse(r.createdAt))) return false;
  return true;
}

/**
 * Normalize a stored or backup value to a serialized JSON array.
 * Returns null when the value is unusable (corrupt JSON / not an array).
 * @param {unknown} value
 * @returns {string | null}
 */
export function sanitizeQuietWisdomCollectionSerialized(value) {
  let data = value;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(data)) return null;
  const seen = new Set();
  const rows = [];
  for (const row of data) {
    try {
      if (!isStorableRow(row)) continue;
      const id = row.id.trim();
      if (seen.has(id)) continue;
      seen.add(id);
      rows.push({ id, text: row.text.trim(), createdAt: row.createdAt, aspect: row.aspect });
    } catch {
      /* drop unreadable row */
    }
  }
  return JSON.stringify(rows);
}

/** Privacy-neutral filter for the user-initiated local backup file. */
export function sanitizeQuietWisdomCollectionBackupValue(value) {
  const clean = sanitizeQuietWisdomCollectionSerialized(value);
  return JSON.parse(clean ?? EMPTY);
}

/**
 * @param {{ storage?: { getItem: (key: string) => string | null, setItem: (key: string, value: string) => void, removeItem?: (key: string) => void } | null }} [options]
 */
export function createPersistentQuietWisdomCollectionAdapter(options = {}) {
  const opts = isRecord(options) ? options : {};
  const key = QUIET_WISDOM_COLLECTION_STORAGE_KEY;
  /** @type {string | null} */
  let memory = null;
  let useMemory = false;

  function resolveStorage() {
    if (hasOwn(opts, 'storage')) return opts.storage ?? null;
    try {
      return globalThis.localStorage ?? null;
    } catch {
      return null;
    }
  }

  return {
    kind: 'persistent',

    read() {
      try {
        const storage = resolveStorage();
        if (!storage || typeof storage.getItem !== 'function') {
          // Injected null storage: report unavailable. Missing default storage:
          // keep this session in memory.
          if (hasOwn(opts, 'storage')) return undefined;
          useMemory = true;
          return memory;
        }
        const raw = storage.getItem(key);
        if (raw == null || raw === '') return null;
        return sanitizeQuietWisdomCollectionSerialized(raw) ?? EMPTY;
      } catch {
        return null;
      }
    },

    /** @param {unknown} value @returns {boolean} */
    write(value) {
      try {
        const clean = sanitizeQuietWisdomCollectionSerialized(value);
        if (clean == null) return false;
        const storage = resolveStorage();
        if (!storage || typeof storage.setItem !== 'function') {
          if (hasOwn(opts, 'storage')) return false;
          useMemory = true;
          memory = clean;
          return true;
        }
        storage.setItem(key, clean);
        return true;
      } catch {
        return false;
      }
    },

    /** @returns {boolean} */
    clear() {
      try {
        const storage = resolveStorage();
        if (!storage) {
          if (hasOwn(opts, 'storage')) return false;
          memory = null;
          return true;
        }
        if (typeof storage.removeItem === 'function') storage.removeItem(key);
        else if (typeof storage.setItem === 'function') storage.setItem(key, EMPTY);
        else return false;
        return true;
      } catch {
        return false;
      }
    },

    usesMemoryFallback() {
      return useMemory;
    }
  };
}
