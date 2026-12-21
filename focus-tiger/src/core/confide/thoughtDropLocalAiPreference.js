/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Thought Drop card switch: "Local AI replies" (PO 2026-12-21 reopen of L3).
 * Default ON. Only an explicit '0' turns it off. Storage failures fall back
 * to the default / keep the in-session choice in memory.
 */

export const THOUGHT_DROP_LOCAL_AI_REPLIES_STORAGE_KEY =
  'focus-tiger.thought-drop-local-ai-replies.v1';

/** In-session fallback when localStorage cannot be written. */
let sessionOverride = null;

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {boolean}
 */
export function readThoughtDropLocalAiRepliesEnabled(storage = defaultStorage()) {
  if (sessionOverride !== null) return sessionOverride;
  try {
    const raw = storage?.getItem?.(THOUGHT_DROP_LOCAL_AI_REPLIES_STORAGE_KEY);
    return raw !== '0';
  } catch {
    return true;
  }
}

/**
 * @param {boolean} enabled
 * @param {Storage | null | undefined} [storage]
 * @returns {boolean} true when persisted
 */
export function writeThoughtDropLocalAiRepliesEnabled(
  enabled,
  storage = defaultStorage()
) {
  const value = enabled ? '1' : '0';
  try {
    if (!storage?.setItem) throw new Error('no storage');
    storage.setItem(THOUGHT_DROP_LOCAL_AI_REPLIES_STORAGE_KEY, value);
    if (storage.getItem?.(THOUGHT_DROP_LOCAL_AI_REPLIES_STORAGE_KEY) !== value) {
      throw new Error('not persisted');
    }
    sessionOverride = null;
    return true;
  } catch {
    sessionOverride = Boolean(enabled);
    return false;
  }
}

/** Test helper. */
export function resetThoughtDropLocalAiRepliesSessionOverride() {
  sessionOverride = null;
}
