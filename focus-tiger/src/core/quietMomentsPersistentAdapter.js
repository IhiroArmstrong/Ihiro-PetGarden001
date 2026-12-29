/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #32-K2f — device-local persistent adapter for Your Quiet Moments.
 *
 * Same read() / write(state) / clear() contract as createMemoryQuietMomentsStorage().
 * Pass the adapter to createQuietMomentsStore(adapter). Not wired into any UI yet.
 *
 * Safe default: missing data, corrupt JSON, an illegal structure, or unavailable
 * storage reads back as the catalog defaults with the master switch OFF
 * (`enabled: false`), so a damaged record never starts reminders.
 * write() / clear() never throw: they return true on success and false on failure.
 */

import { QUIET_MOMENTS_STORAGE_KEY } from './localStateKeys.js';
import {
  createDefaultQuietMomentsState,
  normalizeQuietMomentsState
} from './quietMoments/quietMomentsStore.js';

export { QUIET_MOMENTS_STORAGE_KEY };

function isRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

/** Catalog defaults with the master switch off. */
export function createSafeOffQuietMomentsState() {
  return { ...createDefaultQuietMomentsState(), enabled: false };
}

/**
 * Sanitize a stored or incoming value. Null means unusable (corrupt / illegal).
 * @param {unknown} value
 */
export function sanitizeQuietMomentsPersistentState(value) {
  let data = value;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      return null;
    }
  }
  if (!isRecord(data)) return null;
  if (data.version !== undefined && data.version !== 1) return null;
  try {
    return normalizeQuietMomentsState(data);
  } catch {
    return null;
  }
}

/** Privacy-neutral filter for the user-initiated local backup file. */
export function sanitizeQuietMomentsBackupValue(value) {
  const clean = sanitizeQuietMomentsPersistentState(value);
  return clean ?? createSafeOffQuietMomentsState();
}

/**
 * @param {{ storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null }} [options]
 */
export function createPersistentQuietMomentsAdapter(options = {}) {
  const opts = isRecord(options) ? options : {};
  const key = QUIET_MOMENTS_STORAGE_KEY;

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
          return createSafeOffQuietMomentsState();
        }
        const raw = storage.getItem(key);
        if (raw == null) return createSafeOffQuietMomentsState();
        return sanitizeQuietMomentsPersistentState(raw) ?? createSafeOffQuietMomentsState();
      } catch {
        return createSafeOffQuietMomentsState();
      }
    },

    /** @param {unknown} next @returns {boolean} */
    write(next) {
      try {
        const storage = resolveStorage();
        if (!storage || typeof storage.setItem !== 'function') return false;
        const clean = sanitizeQuietMomentsPersistentState(next);
        if (!clean) return false;
        storage.setItem(key, JSON.stringify(clean));
        return true;
      } catch {
        return false;
      }
    },

    /** @returns {boolean} */
    clear() {
      try {
        const storage = resolveStorage();
        if (!storage || typeof storage.removeItem !== 'function') return false;
        storage.removeItem(key);
        return true;
      } catch {
        return false;
      }
    }
  };
}
