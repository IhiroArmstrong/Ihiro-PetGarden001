/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * One quiet note after the first desk piece is bonded in Yin's Collections.
 * Opens Yin's Art Collection. Never repeats. Not a shop row.
 */

export const COLLECTIONS_ART_BRIDGE_SEEN_KEY =
  'focus-tiger.collections-art-bridge-seen.v1';

/**
 * Seen flag whose last persist failed (quota / private mode / silent no-op), keyed by
 * storage object. Reads report it as seen until storage holds the flag itself.
 * @type {WeakMap<object, true>}
 */
const unsavedCollectionsArtBridgeSeen = new WeakMap();

function isKeyableStorage_unsavedCollectionsArtBridgeSeen(storage) {
  return Boolean(storage) && (typeof storage === 'object' || typeof storage === 'function');
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {boolean}
 */
export function hasSeenCollectionsArtBridge(storage) {
  if (!storage?.getItem) return false;
  const keyable = isKeyableStorage_unsavedCollectionsArtBridgeSeen(storage);
  try {
    const seen = storage.getItem(COLLECTIONS_ART_BRIDGE_SEEN_KEY) === '1';
    if (seen) {
      if (keyable) unsavedCollectionsArtBridgeSeen.delete(storage);
      return true;
    }
    return keyable && unsavedCollectionsArtBridgeSeen.has(storage);
  } catch {
    if (keyable && unsavedCollectionsArtBridgeSeen.has(storage)) return true;
    return false;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {boolean}
 */
export function shouldShowCollectionsArtBridge(storage) {
  return !hasSeenCollectionsArtBridge(storage);
}

/**
 * Open Collections with at least one bonded desk piece, and this device
 * has not yet seen the sentence.
 * @param {Storage | null | undefined} storage
 * @param {number} ownedPieceCount
 * @returns {boolean}
 */
export function shouldPresentCollectionsArtBridge(storage, ownedPieceCount) {
  const count = Math.floor(Number(ownedPieceCount) || 0);
  if (count < 1) return false;
  return shouldShowCollectionsArtBridge(storage);
}

/**
 * Below the fold, or not laid out yet, does not count as seen.
 * @param {{ top: number, bottom: number, height: number, width: number } | null | undefined} bridgeRect
 * @param {{ top: number, bottom: number } | null | undefined} panelRect
 * @returns {boolean}
 */
export function isCollectionsArtBridgeInView(bridgeRect, panelRect) {
  if (!bridgeRect || !panelRect) return false;
  const height = Number(bridgeRect.height) || 0;
  const width = Number(bridgeRect.width) || 0;
  if (height <= 0 || width <= 0) return false;
  return bridgeRect.bottom > panelRect.top && bridgeRect.top < panelRect.bottom;
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {void}
 */
export function markCollectionsArtBridgeSeen(storage) {
  if (!storage?.setItem) return;
  const keyable = isKeyableStorage_unsavedCollectionsArtBridgeSeen(storage);
  try {
    storage.setItem(COLLECTIONS_ART_BRIDGE_SEEN_KEY, '1');
    let persisted = false;
    try {
      persisted = storage.getItem(COLLECTIONS_ART_BRIDGE_SEEN_KEY) === '1';
    } catch {
      persisted = false;
    }
    if (keyable) {
      if (persisted) unsavedCollectionsArtBridgeSeen.delete(storage);
      else unsavedCollectionsArtBridgeSeen.set(storage, true);
    }
  } catch {
    // quota / private mode: remember the flag for this session
    if (keyable) unsavedCollectionsArtBridgeSeen.set(storage, true);
  }
}
