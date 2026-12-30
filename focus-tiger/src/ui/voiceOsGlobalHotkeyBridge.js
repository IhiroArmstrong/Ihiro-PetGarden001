/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T163 renderer bridge: the desktop global shortcut (default ⌘⇧Y) summons the
 * T162 Voice OS command bar without a mouse.
 *
 * On trigger:
 *  1. dispatch window CustomEvent 'samatia:voice-os-event'
 *     { detail: { type: 'summon', autoListen: true, source: 'global-shortcut' } }
 *  2. if the bar is not open, click [data-testid="ft-home-v2-topbar-voice-os"]
 *     (a toggle — never clicked while the bar is already open);
 *  3. if autoListen and the office true-mute (T139) is off, click the bar mic
 *     [data-testid="ft-voice-os-mic-btn"] unless it is already listening.
 * Web builds without the Electron bridge degrade silently.
 */

import { getDesktopShellBridge } from '../core/desktopShell.js';
import {
  isOfficeGlobalMuteEnabled,
  resolveYinSpeechStorage
} from '../core/yinSpeaksWithYouPreference.js';

export const VOICE_OS_EVENT_NAME = 'samatia:voice-os-event';
export const VOICE_OS_TOPBAR_BUTTON_SELECTOR = '[data-testid="ft-home-v2-topbar-voice-os"]';
export const VOICE_OS_BAR_SELECTOR = '#ft-global-voice-os-bar';
export const VOICE_OS_MIC_SELECTOR = '[data-testid="ft-voice-os-mic-btn"]';

function desktopBridge(globalObj) {
  const shell = getDesktopShellBridge(globalObj);
  if (shell) return shell;
  try {
    const alias = globalObj && globalObj.focusTigerDesktop;
    return alias && typeof alias === 'object' ? alias : null;
  } catch {
    return null;
  }
}

/** @returns {boolean} */
export function isVoiceOsBarOpen(doc) {
  if (!doc || typeof doc.querySelector !== 'function') return false;
  // Trust the bar's own visibility when it exists: a stale top-bar
  // aria-expanded="true" must never make a summon skip opening a hidden bar.
  const bar = doc.querySelector(VOICE_OS_BAR_SELECTOR);
  if (bar) return bar.hidden === false;
  const btn = doc.querySelector(VOICE_OS_TOPBAR_BUTTON_SELECTOR);
  return btn?.getAttribute?.('aria-expanded') === 'true';
}

function isMicListening(mic) {
  if (!mic) return false;
  if (mic.getAttribute?.('aria-pressed') === 'true') return true;
  return Boolean(mic.classList?.contains?.('is-listening'));
}

function officeMuted(win) {
  try {
    const storage = resolveYinSpeechStorage(undefined, win);
    return isOfficeGlobalMuteEnabled(storage) === true;
  } catch {
    return false;
  }
}

/**
 * Summon the Voice OS bar. Safe when any element is missing.
 *
 * @param {Window} [win]
 * @param {{ autoListen?: boolean }} [options]
 * @returns {{ opened: boolean, clickedTopBar: boolean, startedListening: boolean, muted: boolean }}
 */
export function summonVoiceOsBar(win = globalThis.window, options = {}) {
  const result = { opened: false, clickedTopBar: false, startedListening: false, muted: false };
  const doc = win?.document;
  if (!doc || typeof doc.querySelector !== 'function') return result;
  const autoListen = options.autoListen !== false;
  try {
    win.dispatchEvent?.(
      new win.CustomEvent(VOICE_OS_EVENT_NAME, {
        detail: { type: 'summon', autoListen, source: 'global-shortcut' }
      })
    );
  } catch {
    /* ignore */
  }
  try {
    if (!isVoiceOsBarOpen(doc)) {
      const btn = doc.querySelector(VOICE_OS_TOPBAR_BUTTON_SELECTOR);
      if (btn && typeof btn.click === 'function') {
        btn.click();
        result.clickedTopBar = true;
      }
    }
    result.opened = isVoiceOsBarOpen(doc);
  } catch {
    /* ignore */
  }
  result.muted = officeMuted(win);
  if (!autoListen || result.muted) return result;
  try {
    // The bar handles summon itself (opens, listens, or falls back to typing).
    // Only drive the mic here when the bar element is absent.
    if (doc.querySelector(VOICE_OS_BAR_SELECTOR)) {
      const micNow = doc.querySelector(VOICE_OS_MIC_SELECTOR);
      result.startedListening = isMicListening(micNow);
      result.opened = isVoiceOsBarOpen(doc);
      return result;
    }
    const mic = doc.querySelector(VOICE_OS_MIC_SELECTOR);
    if (mic && typeof mic.click === 'function' && !isMicListening(mic)) {
      mic.click();
      result.startedListening = true;
    }
  } catch {
    /* voiceInputBridge permission / error fallbacks live inside the bar */
  }
  return result;
}

let installed = null;

/**
 * Listen for the main-process trigger. Idempotent.
 *
 * @param {Window} [win]
 * @returns {{ destroy: () => void, installed: boolean }}
 */
export function installVoiceOsGlobalHotkeyBridge(win = globalThis.window) {
  if (installed) return installed;
  const noop = { destroy() {}, installed: false };
  if (!win) return noop;
  const shell = desktopBridge(win);
  if (!shell || typeof shell.onVoiceOsHotkeyTrigger !== 'function') return noop;
  let off = null;
  try {
    off = shell.onVoiceOsHotkeyTrigger((payload) => {
      try {
        const autoListen = !(payload && typeof payload === 'object' && payload.autoListen === false);
        summonVoiceOsBar(win, { autoListen });
      } catch {
        /* never throw into IPC */
      }
    });
  } catch {
    return noop;
  }
  installed = {
    installed: true,
    destroy() {
      try {
        if (typeof off === 'function') off();
      } catch {
        /* ignore */
      }
      installed = null;
    }
  };
  return installed;
}
