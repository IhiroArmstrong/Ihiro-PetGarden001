/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Five Moments Compass — first-run seen gate (Task B).
 * Key: focus-tiger.five-moments-compass-seen.v1
 */

export const FIVE_MOMENTS_COMPASS_SEEN_KEY =
  'focus-tiger.five-moments-compass-seen.v1';

/**
 * Seen flag whose last persist failed (quota / private mode / silent no-op), keyed by
 * storage object. Reads report it as seen until storage holds the flag itself.
 * @type {WeakMap<object, true>}
 */
const unsavedFiveMomentsCompassSeen = new WeakMap();

function isKeyableStorage_unsavedFiveMomentsCompassSeen(storage) {
  return Boolean(storage) && (typeof storage === 'object' || typeof storage === 'function');
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {boolean}
 */
export function hasSeenFiveMomentsCompass(storage) {
  if (!storage?.getItem) return false;
  const keyable = isKeyableStorage_unsavedFiveMomentsCompassSeen(storage);
  try {
    const seen = storage.getItem(FIVE_MOMENTS_COMPASS_SEEN_KEY) === '1';
    if (seen) {
      if (keyable) unsavedFiveMomentsCompassSeen.delete(storage);
      return true;
    }
    return keyable && unsavedFiveMomentsCompassSeen.has(storage);
  } catch {
    if (keyable && unsavedFiveMomentsCompassSeen.has(storage)) return true;
    return false;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {void}
 */
export function markFiveMomentsCompassSeen(storage) {
  if (!storage?.setItem) return;
  const keyable = isKeyableStorage_unsavedFiveMomentsCompassSeen(storage);
  try {
    storage.setItem(FIVE_MOMENTS_COMPASS_SEEN_KEY, '1');
    let persisted = false;
    try {
      persisted = storage.getItem(FIVE_MOMENTS_COMPASS_SEEN_KEY) === '1';
    } catch {
      persisted = false;
    }
    if (keyable) {
      if (persisted) unsavedFiveMomentsCompassSeen.delete(storage);
      else unsavedFiveMomentsCompassSeen.set(storage, true);
    }
  } catch {
    // quota / private mode: remember the flag for this session
    if (keyable) unsavedFiveMomentsCompassSeen.set(storage, true);
  }
}

/**
 * First-run card offer: product shell Idle, not yet seen.
 * @param {Storage | null | undefined} storage
 * @returns {boolean}
 */
export function shouldOfferFiveMomentsCompassFirstCard(storage) {
  return !hasSeenFiveMomentsCompass(storage);
}

/** @typedef {'arrive' | 'focus' | 'recover' | 'transition' | 'reflect'} FiveMomentId */

export const FIVE_MOMENT_IDS = Object.freeze([
  'arrive',
  'focus',
  'recover',
  'transition',
  'reflect'
]);

export const FIVE_MOMENT_LABEL_KEYS = Object.freeze({
  arrive: 'FIVE_MOMENTS_ARRIVE',
  focus: 'FIVE_MOMENTS_FOCUS',
  recover: 'FIVE_MOMENTS_RECOVER',
  transition: 'FIVE_MOMENTS_TRANSITION',
  reflect: 'FIVE_MOMENTS_REFLECT'
});

/**
 * Compass chip → existing product surface.
 * Transition opens the C5 Transition Moment overlay (free ~10s boundary marking).
 * Work Transition ritual stays on the Rituals menu only.
 *
 * @param {string} momentId
 * @returns {
 *   | { type: 'arrival' }
 *   | { type: 'companion' }
 *   | { type: 'ritual', proxy: string }
 *   | { type: 'transition-moment' }
 *   | { type: 'journey-log' }
 *   | null
 * }
 */
export function resolveFiveMomentAction(momentId) {
  switch (momentId) {
    case 'arrive':
      return { type: 'arrival' };
    case 'focus':
      return { type: 'companion' };
    case 'recover':
      return { type: 'ritual', proxy: 'ritual-emotional-reset' };
    case 'transition':
      return { type: 'transition-moment' };
    case 'reflect':
      return { type: 'journey-log' };
    default:
      return null;
  }
}
