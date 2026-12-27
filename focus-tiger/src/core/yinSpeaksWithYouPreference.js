/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T127 companion voice preference ("Yin speaks with you").
 *
 * PO Armstrong 2026-12-27 (2=A):
 * - Default ON so Yin naturally speaks in T127 interactive scenes
 *   (Sit with a Question, session start settling, session end gentle rising).
 * - Independent of the legacy default-off "Voice announcements" switch
 *   (systemTtsPreference.js) and independent of Confide / required-line contracts.
 * - Persists locally across restarts; turning off notifies active T127 scene
 *   speech controllers to stop immediately.
 */

/** @typedef {{ enabled: boolean }} YinSpeaksWithYouPref */

export const YIN_SPEAKS_WITH_YOU_STORAGE_KEY = 'focus-tiger.yin-speaks-with-you.v1';

/** @type {Set<(enabled: boolean) => void>} */
const changeListeners = new Set();

/** @returns {YinSpeaksWithYouPref} */
export function defaultYinSpeaksWithYouPref() {
  return { enabled: true };
}

/**
 * @param {unknown} raw
 * @returns {YinSpeaksWithYouPref}
 */
export function normalizeYinSpeaksWithYouPref(raw) {
  if (!raw || typeof raw !== 'object') return defaultYinSpeaksWithYouPref();
  const obj = /** @type {Record<string, unknown>} */ (raw);
  return { enabled: obj.enabled !== false };
}

/**
 * @returns {Storage | null}
 */
function getDefaultStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {YinSpeaksWithYouPref}
 */
export function readYinSpeaksWithYouPref(storage) {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return defaultYinSpeaksWithYouPref();
  try {
    const raw = store.getItem(YIN_SPEAKS_WITH_YOU_STORAGE_KEY);
    if (!raw) return defaultYinSpeaksWithYouPref();
    return normalizeYinSpeaksWithYouPref(JSON.parse(raw));
  } catch {
    return defaultYinSpeaksWithYouPref();
  }
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {boolean}
 */
export function isYinSpeaksWithYouEnabled(storage) {
  return readYinSpeaksWithYouPref(storage).enabled !== false;
}

/**
 * @param {(enabled: boolean) => void} listener
 * @returns {() => void} unsubscribe
 */
export function subscribeYinSpeaksWithYouChange(listener) {
  if (typeof listener !== 'function') return () => {};
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

/**
 * @param {Storage | null | undefined} storage
 * @param {boolean} enabled
 * @returns {{ enabled: boolean, saved: boolean }}
 */
export function setYinSpeaksWithYouEnabled(storage, enabled) {
  const store = storage === undefined ? getDefaultStorage() : storage;
  const next = { enabled: Boolean(enabled) };
  if (!store) {
    if (!next.enabled) {
      for (const fn of [...changeListeners]) {
        try {
          fn(false);
        } catch {
          /* ignore listener error */
        }
      }
    }
    return { ...next, saved: false };
  }
  try {
    const payload = JSON.stringify(next);
    store.setItem(YIN_SPEAKS_WITH_YOU_STORAGE_KEY, payload);
    let readBack = null;
    try {
      readBack = store.getItem(YIN_SPEAKS_WITH_YOU_STORAGE_KEY);
    } catch {
      readBack = null;
    }
    const saved = readBack === payload;
    if (saved) {
      for (const fn of [...changeListeners]) {
        try {
          fn(next.enabled);
        } catch {
          /* ignore listener error */
        }
      }
    }
    return { ...next, saved };
  } catch {
    return { ...next, saved: false };
  }
}
