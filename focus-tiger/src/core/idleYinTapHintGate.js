/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-run discovery bubble above Yin's head (not an onboarding auto-tip,
 * not a toast after tap).
 */

export const IDLE_YIN_TAP_HINT_STORAGE_KEY = 'focus-tiger.idle-yin-tap-hint.v1';

/**
 * Seen flag whose last persist failed (quota / private mode / silent no-op), keyed by
 * storage object. Reads report it as seen until storage holds the flag itself.
 * @type {WeakMap<object, true>}
 */
const unsavedIdleYinTapHintSeen = new WeakMap();

function isKeyableStorage_unsavedIdleYinTapHintSeen(storage) {
  return Boolean(storage) && (typeof storage === 'object' || typeof storage === 'function');
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {boolean}
 */
export function hasSeenIdleYinTapHint(storage) {
  const keyable = isKeyableStorage_unsavedIdleYinTapHintSeen(storage);
  try {
    const seen = storage?.getItem(IDLE_YIN_TAP_HINT_STORAGE_KEY) === '1';
    if (seen) {
      if (keyable) unsavedIdleYinTapHintSeen.delete(storage);
      return true;
    }
    return keyable && unsavedIdleYinTapHintSeen.has(storage);
  } catch {
    if (keyable && unsavedIdleYinTapHintSeen.has(storage)) return true;
    return true;
  }
}

/**
 * @param {Storage | null | undefined} storage
 */
export function markIdleYinTapHintSeen(storage) {
  const keyable = isKeyableStorage_unsavedIdleYinTapHintSeen(storage);
  try {
    storage?.setItem(IDLE_YIN_TAP_HINT_STORAGE_KEY, '1');
    let persisted = false;
    try {
      persisted = storage?.getItem(IDLE_YIN_TAP_HINT_STORAGE_KEY) === '1';
    } catch {
      persisted = false;
    }
    if (keyable) {
      if (persisted) unsavedIdleYinTapHintSeen.delete(storage);
      else unsavedIdleYinTapHintSeen.set(storage, true);
    }
  } catch {
    // quota / private mode: remember the flag for this session
    if (keyable) unsavedIdleYinTapHintSeen.set(storage, true);
  }
}

/**
 * @param {object} [opts]
 * @param {boolean} [opts.seen]
 * @param {string} [opts.sessionState]
 * @param {boolean} [opts.overlayBusy]
 * @param {boolean} [opts.flowerWelcomeVisible]
 * @param {boolean} [opts.armed]
 * @param {boolean} [opts.firstCardPending] 冷启动目标卡仍会自动弹出（尚未看过）
 * @returns {boolean}
 */
export function shouldShowIdleYinTapHint({
  seen = false,
  sessionState = '',
  overlayBusy = false,
  flowerWelcomeVisible = false,
  armed = false,
  firstCardPending = false
} = {}) {
  // 5173 #2: 吹花结束后先出摸摸提示，几百毫秒后冷启动目标卡弹出并把它收起（闪一下）。
  // 目标卡还要弹时先不出提示，等目标卡关掉后再出。
  if (firstCardPending) return false;
  if (seen) return false;
  if (sessionState !== 'IDLE') return false;
  if (overlayBusy) return false;
  if (flowerWelcomeVisible) return false;
  if (!armed) return false;
  return true;
}
