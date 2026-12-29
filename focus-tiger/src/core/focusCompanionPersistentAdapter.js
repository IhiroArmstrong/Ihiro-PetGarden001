/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T150-K1h — device-local persistent adapter for the Apple Focus companion.
 *
 * Same read() / write(state) / clear() contract as createMemoryFocusCompanionAdapter().
 * Pass the adapter as createFocusCompanionStore({ adapter }). Not wired into any UI yet.
 *
 * Safe default: missing data, corrupt JSON, an illegal structure, or unavailable
 * storage reads back as the default state with the companion OFF (`enabled: false`),
 * matching the Apple Focus settings card, which starts Off. A stored record whose
 * `enabled` is not a boolean is also read as Off, because
 * normalizeFocusCompanionState() would otherwise treat a missing flag as On.
 * write() / clear() never throw: they return true on success and false on failure.
 */

import { APPLE_FOCUS_STORAGE_KEY } from './localStateKeys.js';
import {
  FOCUS_COMPANION_STATE_VERSION,
  createDefaultFocusCompanionState,
  normalizeFocusCompanionState
} from './focusCompanion/focusCompanionState.js';

export { APPLE_FOCUS_STORAGE_KEY };

function isRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

/** Default companion state with the switch off, as the settings card starts. */
export function createSafeOffFocusCompanionState() {
  return { ...createDefaultFocusCompanionState(), enabled: false };
}

/**
 * Sanitize a stored or incoming value. Null means unusable (corrupt / illegal).
 * @param {unknown} value
 */
export function sanitizeFocusCompanionPersistentState(value) {
  let data = value;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      return null;
    }
  }
  if (!isRecord(data)) return null;
  if (data.version !== undefined && data.version !== FOCUS_COMPANION_STATE_VERSION) return null;
  try {
    const clean = normalizeFocusCompanionState(data);
    if (typeof data.enabled !== 'boolean') {
      clean.enabled = false;
      clean.workToOffPrompt = { ...clean.workToOffPrompt, pending: false };
    }
    return clean;
  } catch {
    return null;
  }
}

/** Filter for the user-initiated local backup file. */
export function sanitizeFocusCompanionBackupValue(value) {
  const clean = sanitizeFocusCompanionPersistentState(value);
  return clean ?? createSafeOffFocusCompanionState();
}

/**
 * @param {{ storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null }} [options]
 */
export function createPersistentFocusCompanionAdapter(options = {}) {
  const opts = isRecord(options) ? options : {};
  const key = APPLE_FOCUS_STORAGE_KEY;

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
          return createSafeOffFocusCompanionState();
        }
        const raw = storage.getItem(key);
        if (raw == null) return createSafeOffFocusCompanionState();
        return sanitizeFocusCompanionPersistentState(raw) ?? createSafeOffFocusCompanionState();
      } catch {
        return createSafeOffFocusCompanionState();
      }
    },

    /** @param {unknown} next @returns {boolean} */
    write(next) {
      try {
        const storage = resolveStorage();
        if (!storage || typeof storage.setItem !== 'function') return false;
        const clean = sanitizeFocusCompanionPersistentState(next);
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
