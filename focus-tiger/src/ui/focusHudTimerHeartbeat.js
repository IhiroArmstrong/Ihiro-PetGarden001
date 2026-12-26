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
 *
 * The interval used to be armed only by FocusHUD.render, which itself runs
 * inside the rAF loop. If rAF stalls before the first Focusing render, the
 * heartbeat never started and #hud-state / #hud-time stayed on their Idle
 * values. Every render (including Idle) now remembers the live session
 * source, and a MutationObserver on #btn-focus arms the heartbeat when the
 * button flips to Rise synchronously at session start, without waiting for rAF.
 * While armed it also mirrors the Focusing label and sitting-picture flags
 * that render would have written.
 */

import { t } from '../locales/i18n.js';
import { shouldHideSittingPictureDigits } from './focusHudLive.js';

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
 *   focusing?: boolean,
 *   root?: { querySelector?: (sel: string) => any } | null,
 *   getState: () => string,
 *   getElapsedSeconds: () => number,
 *   isPaused?: () => boolean,
 *   isRunning?: () => boolean
 * }} */
let source = null;
/** Latest render source, kept across Idle renders so a stalled rAF can still arm. */
let remembered = null;
/** @type {MutationObserver | null} */
let riseObserver = null;
let riseObserverTarget = null;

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

function hudRoot(src) {
  const root = src?.root;
  if (!root || typeof root.querySelector !== 'function') return null;
  return root;
}

function applyFocusingChrome(src) {
  const root = hudRoot(src);
  if (!root) return;
  const stateEl = root.querySelector('#hud-state');
  if (stateEl) {
    const label = t('STATE_FOCUSING');
    if (stateEl.textContent !== label) stateEl.textContent = label;
  }
  const wrap = root.querySelector('.ft-hud');
  const hideDigits = shouldHideSittingPictureDigits({
    focusing: true,
    overlayHud: false
  });
  if (wrap?.dataset) {
    wrap.dataset.focusing = '1';
    wrap.dataset.sittingPicture = hideDigits ? '1' : '0';
  }
  const timeEl = root.querySelector('#hud-time');
  if (timeEl?.setAttribute) {
    timeEl.setAttribute('aria-hidden', hideDigits ? 'true' : 'false');
  }
}

function tick() {
  const src = source;
  if (!stillFocusing(src)) {
    clearHeartbeat();
    return;
  }
  applyFocusingChrome(src);
  const el = src.root?.querySelector?.('#hud-time');
  if (!el) return;
  const next = formatFocusHudHeartbeatTime(src.getElapsedSeconds());
  // Skip identical writes so a healthy rAF loop sees no extra DOM mutations.
  if (el.textContent !== next) el.textContent = next;
}

function startInterval(src) {
  source = src;
  if (timerId == null) {
    timerId = setInterval(tick, FOCUS_HUD_TIMER_HEARTBEAT_MS);
    // Node tests / SSR: never keep the process alive because of the HUD heartbeat.
    if (typeof timerId === 'object' && typeof timerId?.unref === 'function') {
      timerId.unref();
    }
  }
  // Paint the Focusing chrome immediately; the first interval tick is 500ms later.
  applyFocusingChrome(src);
  const el = src.root?.querySelector?.('#hud-time');
  if (el) {
    const next = formatFocusHudHeartbeatTime(src.getElapsedSeconds());
    if (el.textContent !== next) el.textContent = next;
  }
}

function buttonShowsRise() {
  if (typeof document === 'undefined') return false;
  const btn = document.getElementById?.('btn-focus');
  const text = btn?.textContent ?? '';
  return /Rise|起身/i.test(text);
}

function armFromRiseButton() {
  if (!remembered) return;
  if (!buttonShowsRise()) return;
  if (!stillFocusing(remembered)) return;
  // Overlay clocks stay rAF-driven; only arm official Focusing.
  if (remembered.focusing === false && remembered.getState() !== 'FOCUSING') return;
  startInterval(remembered);
}

function ensureRiseObserver() {
  if (typeof document === 'undefined' || typeof MutationObserver !== 'function') return;
  const btn = document.getElementById?.('btn-focus');
  if (!btn) return;
  if (riseObserver && riseObserverTarget === btn) return;
  riseObserver?.disconnect?.();
  riseObserver = new MutationObserver(() => armFromRiseButton());
  riseObserverTarget = btn;
  riseObserver.observe(btn, { childList: true, characterData: true, subtree: true });
}

/**
 * Called by FocusHUD.render (Idle and Focusing).
 * Starts the heartbeat while Focusing; clears the interval otherwise.
 * Idle renders still remember the session source so #btn-focus → Rise can arm it.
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
  if (!input) {
    clearHeartbeat();
    return;
  }
  remembered = input;
  ensureRiseObserver();
  if (input.focusing !== true) {
    clearHeartbeat();
    return;
  }
  if (!stillFocusing(input)) {
    clearHeartbeat();
    return;
  }
  startInterval(input);
}

/** Stop and forget the heartbeat (dispose / tests). */
export function stopFocusHudTimerHeartbeat() {
  clearHeartbeat();
  remembered = null;
  riseObserver?.disconnect?.();
  riseObserver = null;
  riseObserverTarget = null;
}

/** @returns {boolean} */
export function isFocusHudTimerHeartbeatActive() {
  return timerId != null;
}
