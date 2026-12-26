/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wall-clock heartbeat for #hud-time while Focusing.
 *
 * FocusHUD.render only runs inside the requestAnimationFrame `animate()` loop.
 * On slow software rendering (GitHub CI 2-core), or when frames are throttled /
 * the window is occluded, rAF can stall for many seconds, so #hud-time stays at
 * 00:00 even though the session wall clock (FocusSession.getElapsedSeconds) is
 * advancing. This low-cost interval rewrites only the #hud-time text from the
 * wall clock while the state is FOCUSING, and clears itself as soon as the
 * session leaves Focusing, pauses, or stops.
 */

export const FOCUS_HUD_TIMER_HEARTBEAT_MS = 500;

/**
 * Same MM:SS / H:MM:SS formatting as FocusHUD._formatTime.
 * @param {number} seconds
 * @returns {string}
 */
export function formatFocusHudHeartbeatTime(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** @type {ReturnType<typeof setInterval> | null} */
let timerId = null;
/** @type {null | {
 *   root?: { querySelector?: (sel: string) => any } | null,
 *   getState: () => string,
 *   getElapsedSeconds: () => number,
 *   isPaused?: () => boolean,
 *   isRunning?: () => boolean
 * }} */
let source = null;

function clearHeartbeat() {
  if (timerId != null) {
    clearInterval(timerId);
    timerId = null;
  }
  source = null;
}

function stillFocusing(src) {
  if (!src) return false;
  if (src.getState() !== 'FOCUSING') return false;
  if (typeof src.isPaused === 'function' && src.isPaused() === true) return false;
  if (typeof src.isRunning === 'function' && src.isRunning() !== true) return false;
  return true;
}

function tick() {
  const src = source;
  if (!stillFocusing(src)) {
    clearHeartbeat();
    return;
  }
  const el = src.root?.querySelector?.('#hud-time');
  if (!el) return;
  const next = formatFocusHudHeartbeatTime(src.getElapsedSeconds());
  // Skip identical writes so a healthy rAF loop sees no extra DOM mutations.
  if (el.textContent !== next) el.textContent = next;
}

/**
 * Called by FocusHUD.render (the official Focusing path only).
 * Starts the heartbeat while Focusing; clears it otherwise.
 * @param {{
 *   focusing: boolean,
 *   root?: { querySelector?: (sel: string) => any } | null,
 *   getState: () => string,
 *   getElapsedSeconds: () => number,
 *   isPaused?: () => boolean,
 *   isRunning?: () => boolean
 * }} input
 */
export function syncFocusHudTimerHeartbeat(input) {
  if (!input || input.focusing !== true) {
    clearHeartbeat();
    return;
  }
  source = input;
  if (!stillFocusing(source)) {
    clearHeartbeat();
    return;
  }
  if (timerId == null) {
    timerId = setInterval(tick, FOCUS_HUD_TIMER_HEARTBEAT_MS);
    // Node tests / SSR: never keep the process alive because of the HUD heartbeat.
    if (typeof timerId === 'object' && typeof timerId?.unref === 'function') {
      timerId.unref();
    }
  }
}

/** Stop and forget the heartbeat (dispose / tests). */
export function stopFocusHudTimerHeartbeat() {
  clearHeartbeat();
}

/** @returns {boolean} */
export function isFocusHudTimerHeartbeatActive() {
  return timerId != null;
}
