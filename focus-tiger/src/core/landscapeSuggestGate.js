/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Dismiss is per device. Portrait + narrow only; never blocks Sit. */
export const LANDSCAPE_HINT_STORAGE_KEY =
  'focus-tiger.landscape-hint-dismissed.v1';

/**
 * All three must hold. Crowding heuristic is out of v1.
 * @param {{ narrow: boolean, portrait: boolean, dismissed: boolean }} input
 */
export function shouldShowLandscapeSuggest({ narrow, portrait, dismissed }) {
  return Boolean(narrow && portrait && !dismissed);
}

/**
 * Seen flag whose last persist failed (quota / private mode / silent no-op), keyed by
 * storage object. Reads report it as seen until storage holds the flag itself.
 * @type {WeakMap<object, true>}
 */
const unsavedLandscapeSuggestDismissed = new WeakMap();

function isKeyableStorage_unsavedLandscapeSuggestDismissed(storage) {
  return Boolean(storage) && (typeof storage === 'object' || typeof storage === 'function');
}

/**
 * @param {Storage | null | undefined} storage
 */
export function readLandscapeSuggestDismissed(storage) {
  if (!storage) return false;
  const keyable = isKeyableStorage_unsavedLandscapeSuggestDismissed(storage);
  try {
    const seen = storage.getItem(LANDSCAPE_HINT_STORAGE_KEY) === '1';
    if (seen) {
      if (keyable) unsavedLandscapeSuggestDismissed.delete(storage);
      return true;
    }
    return keyable && unsavedLandscapeSuggestDismissed.has(storage);
  } catch {
    if (keyable && unsavedLandscapeSuggestDismissed.has(storage)) return true;
    return false;
  }
}

/**
 * @param {Storage | null | undefined} storage
 */
export function writeLandscapeSuggestDismissed(storage) {
  if (!storage) return;
  const keyable = isKeyableStorage_unsavedLandscapeSuggestDismissed(storage);
  try {
    storage.setItem(LANDSCAPE_HINT_STORAGE_KEY, '1');
    let persisted = false;
    try {
      persisted = storage.getItem(LANDSCAPE_HINT_STORAGE_KEY) === '1';
    } catch {
      persisted = false;
    }
    if (keyable) {
      if (persisted) unsavedLandscapeSuggestDismissed.delete(storage);
      else unsavedLandscapeSuggestDismissed.set(storage, true);
    }
  } catch {
    // quota / private mode: remember the flag for this session
    if (keyable) unsavedLandscapeSuggestDismissed.set(storage, true);
  }
}
