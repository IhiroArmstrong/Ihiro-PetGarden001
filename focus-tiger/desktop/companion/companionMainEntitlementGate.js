/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Main-process paid check for Local AI generate / read-tool classify.
 *
 * The main process does NOT trust any entitlement flag in the IPC payload.
 * It reads the requesting window's own localStorage via
 * `event.sender.executeJavaScript` (read-only) and applies the renderer's
 * `isCompanionEntitled()` rule (Pro subscription incl. grace, or Lifetime
 * companion add-on). Like the UI layer this is local storage, not
 * tamper-proof storage.
 *
 * Any read / parse failure, destroyed sender, or unexpected shape → not
 * entitled (fail closed). Callers return the existing `{ ok: false, reason }`
 * so the renderer falls back to its fixed product copy.
 */

import {
  COMPANION_ENTITLEMENT_STORAGE_KEY,
  isCompanionEntitled
} from '../../src/core/companionEntitlement.js';
import { ENTITLEMENT_CACHE_STORAGE_KEY } from '../../src/core/entitlement/entitlementState.js';

/** Reason returned when the main process refuses for entitlement. Existing product-level reason. */
export const COMPANION_MAIN_ENTITLEMENT_DENIED_REASON = 'unavailable';

/** Read-only script: returns the two raw localStorage strings (or null). */
export const COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT = `(() => { try { return { ok: true, entitlementCache: localStorage.getItem(${JSON.stringify(
  ENTITLEMENT_CACHE_STORAGE_KEY
)}), companionEntitlement: localStorage.getItem(${JSON.stringify(
  COMPANION_ENTITLEMENT_STORAGE_KEY
)}) }; } catch { return { ok: false }; } })()`;

/**
 * Minimal read-only Storage stand-in backed by the two raw strings.
 * @param {string | null} entitlementCache
 * @param {string | null} companionEntitlement
 */
function storageFromRaw(entitlementCache, companionEntitlement) {
  const map = new Map();
  if (typeof entitlementCache === 'string') {
    map.set(ENTITLEMENT_CACHE_STORAGE_KEY, entitlementCache);
  }
  if (typeof companionEntitlement === 'string') {
    map.set(COMPANION_ENTITLEMENT_STORAGE_KEY, companionEntitlement);
  }
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: () => {},
    removeItem: () => {}
  };
}

/**
 * Same decision as renderer `isCompanionEntitled()` for stored state.
 * QA query harnesses (`?companionEntitled=1`, `?entitlementMock=pro`) are not
 * honoured here because they are URL-only and never persisted.
 *
 * @param {unknown} snapshot result of COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT
 * @param {() => Date} [now]
 * @returns {boolean}
 */
export function companionEntitledFromStorageSnapshot(snapshot, now = () => new Date()) {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return false;
  const s = /** @type {Record<string, unknown>} */ (snapshot);
  if (s.ok !== true) return false;
  const a = s.entitlementCache ?? null;
  const b = s.companionEntitlement ?? null;
  if (!(a === null || typeof a === 'string')) return false;
  if (!(b === null || typeof b === 'string')) return false;
  // Corrupt stored JSON is read exactly as the renderer reads it: that key
  // counts as not entitled (renderer catch gives an empty cache); the other key still counts.
  try {
    return (
      isCompanionEntitled({
        storage: /** @type {any} */ (storageFromRaw(a, b)),
        now,
        search: '',
        qaHarnessAllowed: false
      }) === true
    );
  } catch {
    return false;
  }
}

/**
 * @param {import('electron').WebContents | null | undefined} sender
 * @param {{ now?: () => Date }} [opts]
 * @returns {Promise<boolean>}
 */
export async function senderHasCompanionEntitlement(sender, opts = {}) {
  try {
    if (!sender || typeof sender.executeJavaScript !== 'function') return false;
    if (typeof sender.isDestroyed === 'function' && sender.isDestroyed()) return false;
    const snapshot = await sender.executeJavaScript(
      COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT,
      true
    );
    if (typeof sender.isDestroyed === 'function' && sender.isDestroyed()) return false;
    return companionEntitledFromStorageSnapshot(snapshot, opts.now);
  } catch {
    return false;
  }
}
