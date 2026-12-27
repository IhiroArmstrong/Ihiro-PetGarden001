/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T132-K2 renderer bridge for the Three Breaths global shortcut settings.
 * Mirrors globalSitHotkeyBridge.js. The desktop preload exposes the bridge as
 * window.desktopShell; window.focusTigerDesktop is accepted as an alias.
 * Web / non-desktop builds (or a desktop build without the T132 handlers)
 * resolve to a clean "unavailable" state instead of throwing.
 */

import { getDesktopShellBridge } from './desktopShell.js';

export const DEFAULT_THREE_BREATHS_ACCELERATOR = 'Command+Control+Shift+B';

/** Reasons the desktop side (or this bridge) can report. */
export const THREE_BREATHS_HOTKEY_REASONS = Object.freeze([
  'ok',
  'empty',
  'invalid',
  'control-option',
  't10-reserved',
  'sit-hotkey-conflict',
  'register-failed',
  'unavailable'
]);

/**
 * @param {object} [globalObj]
 * @returns {null | Record<string, unknown>}
 */
export function getThreeBreathsDesktopBridge(globalObj = globalThis) {
  const shell = getDesktopShellBridge(globalObj);
  if (shell) return shell;
  try {
    const alias = globalObj && globalObj.focusTigerDesktop;
    return alias && typeof alias === 'object' ? alias : null;
  } catch {
    return null;
  }
}

/**
 * @param {object} [globalObj]
 * @returns {boolean}
 */
export function canUseThreeBreathsHotkey(globalObj = globalThis) {
  const shell = getThreeBreathsDesktopBridge(globalObj);
  if (!shell || shell.isDesktop !== true) return false;
  return (
    typeof shell.getThreeBreathsHotkey === 'function' &&
    typeof shell.setThreeBreathsHotkey === 'function'
  );
}

/**
 * @param {unknown} value
 * @param {string} fallback
 * @returns {string}
 */
function acceleratorOr(value, fallback) {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

/**
 * Normalize a reason / error token. Unknown values (including raw exception
 * text) collapse to a safe generic reason so the UI never shows them.
 *
 * @param {unknown} reason
 * @param {unknown} [error]
 * @param {string} [fallback]
 * @returns {string}
 */
export function normalizeThreeBreathsReason(reason, error, fallback = 'register-failed') {
  for (const candidate of [reason, error]) {
    if (typeof candidate !== 'string') continue;
    const token = candidate.trim().toLowerCase();
    if (THREE_BREATHS_HOTKEY_REASONS.includes(token)) return token;
    if (token === 'conflict' || token === 'sit-conflict' || token === 'global-sit-conflict') {
      return 'sit-hotkey-conflict';
    }
    if (token === 'reserved' || token === 'voiceover' || token === 't10') {
      return token === 't10' ? 't10-reserved' : 'control-option';
    }
  }
  return fallback;
}

/**
 * @param {object} [globalObj]
 * @returns {Promise<{
 *   accelerator: string,
 *   defaultAccelerator: string,
 *   registered: boolean,
 *   available: boolean,
 *   reason: string
 * }>}
 */
export async function readThreeBreathsHotkey(globalObj = globalThis) {
  const fallback = {
    accelerator: DEFAULT_THREE_BREATHS_ACCELERATOR,
    defaultAccelerator: DEFAULT_THREE_BREATHS_ACCELERATOR,
    registered: false,
    available: false,
    reason: 'unavailable'
  };
  if (!canUseThreeBreathsHotkey(globalObj)) return fallback;
  try {
    const value = await getThreeBreathsDesktopBridge(globalObj).getThreeBreathsHotkey();
    const available = value?.available !== false;
    const registered = available && value?.registered === true;
    return {
      accelerator: acceleratorOr(value?.accelerator, DEFAULT_THREE_BREATHS_ACCELERATOR),
      defaultAccelerator: acceleratorOr(
        value?.defaultAccelerator,
        DEFAULT_THREE_BREATHS_ACCELERATOR
      ),
      registered,
      available,
      reason: registered
        ? 'ok'
        : available
          ? normalizeThreeBreathsReason(value?.reason, value?.error)
          : 'unavailable'
    };
  } catch {
    return { ...fallback, available: true, reason: 'register-failed' };
  }
}

/**
 * @param {string} accelerator
 * @param {object} [globalObj]
 * @returns {Promise<{
 *   ok: boolean,
 *   accelerator: string,
 *   registered: boolean,
 *   reason: string,
 *   saved: boolean,
 *   available: boolean
 * }>}
 */
export async function writeThreeBreathsHotkey(accelerator, globalObj = globalThis) {
  if (!canUseThreeBreathsHotkey(globalObj)) {
    return {
      ok: false,
      accelerator: DEFAULT_THREE_BREATHS_ACCELERATOR,
      registered: false,
      reason: 'unavailable',
      saved: false,
      available: false
    };
  }
  try {
    const value = await getThreeBreathsDesktopBridge(globalObj).setThreeBreathsHotkey(
      accelerator
    );
    const ok = value?.ok === true;
    const available = value?.available !== false;
    return {
      ok,
      accelerator: acceleratorOr(value?.accelerator, DEFAULT_THREE_BREATHS_ACCELERATOR),
      registered: value?.registered === true,
      reason: ok
        ? 'ok'
        : available
          ? normalizeThreeBreathsReason(value?.reason, value?.error, 'invalid')
          : 'unavailable',
      saved: value?.saved === true,
      available
    };
  } catch {
    return {
      ok: false,
      accelerator: DEFAULT_THREE_BREATHS_ACCELERATOR,
      registered: false,
      reason: 'register-failed',
      saved: false,
      available: true
    };
  }
}

/**
 * Map a reason to a locale key with gentle product copy.
 *
 * @param {string} reason
 * @returns {string}
 */
export function threeBreathsHotkeyStatusKey(reason) {
  switch (reason) {
    case 'ok':
      return 'THREE_BREATHS_HOTKEY_STATUS_OK';
    case 'sit-hotkey-conflict':
      return 'THREE_BREATHS_HOTKEY_STATUS_SIT_CONFLICT';
    case 'control-option':
      return 'THREE_BREATHS_HOTKEY_STATUS_CONTROL_OPTION';
    case 't10-reserved':
      return 'THREE_BREATHS_HOTKEY_STATUS_T10';
    case 'invalid':
    case 'empty':
      return 'THREE_BREATHS_HOTKEY_STATUS_INVALID';
    case 'unavailable':
      return 'THREE_BREATHS_HOTKEY_DESKTOP_ONLY';
    default:
      return 'THREE_BREATHS_HOTKEY_STATUS_UNREGISTERED';
  }
}
