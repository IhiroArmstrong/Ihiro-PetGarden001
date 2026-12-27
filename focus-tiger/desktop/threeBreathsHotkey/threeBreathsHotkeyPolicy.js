/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T132 Three Breaths global hotkey rules (no Electron import — unit-testable).
 * Reuses the global sit accelerator normalization and its safety rejects
 * (Control+Option = VoiceOver, Control+Shift+Y = T10 push-to-talk), and adds a
 * conflict guard against the global sit hotkey so the two never share a binding.
 */

import {
  DEFAULT_GLOBAL_SIT_ACCELERATOR,
  normalizeAccelerator,
  validateGlobalSitAccelerator
} from '../../src/core/globalSitHotkeyPolicy.js';

export const DEFAULT_THREE_BREATHS_ACCELERATOR = 'Command+Control+Shift+B';

export const THREE_BREATHS_TRIGGER_CHANNEL = 'desktop:three-breaths-trigger';
export const THREE_BREATHS_HOTKEY_GET_CHANNEL = 'desktop:three-breaths-hotkey-get';
export const THREE_BREATHS_HOTKEY_SET_CHANNEL = 'desktop:three-breaths-hotkey-set';
export const THREE_BREATHS_YIELD_FOCUS_CHANNEL = 'desktop:three-breaths-yield-focus';

/**
 * @param {unknown} a
 * @param {unknown} b
 * @returns {boolean}
 */
export function acceleratorsEqual(a, b) {
  const left = normalizeAccelerator(a);
  const right = normalizeAccelerator(b);
  return Boolean(left) && left === right;
}

/**
 * @typedef {'ok' | 'empty' | 'control-option' | 't10-reserved' | 'invalid' | 'sit-hotkey-conflict'} ThreeBreathsRejectReason
 */

/**
 * @param {unknown} raw
 * @param {{ sitAccelerator?: unknown }} [options]
 * @returns {{ ok: boolean, accelerator: string, reason: ThreeBreathsRejectReason }}
 */
export function validateThreeBreathsAccelerator(raw, options = {}) {
  const checked = validateGlobalSitAccelerator(raw);
  if (!checked.ok) return checked;
  const sit = options && typeof options === 'object' ? options.sitAccelerator : undefined;
  if (
    acceleratorsEqual(checked.accelerator, DEFAULT_GLOBAL_SIT_ACCELERATOR) ||
    (sit && acceleratorsEqual(checked.accelerator, sit))
  ) {
    return { ok: false, accelerator: checked.accelerator, reason: 'sit-hotkey-conflict' };
  }
  return { ok: true, accelerator: checked.accelerator, reason: 'ok' };
}

/**
 * Stored value → usable accelerator. Invalid / conflicting stored values fall
 * back to the default; if the default itself collides with the configured sit
 * hotkey, returns '' (stay unregistered rather than steal the sit binding).
 *
 * @param {unknown} raw
 * @param {{ sitAccelerator?: unknown }} [options]
 * @returns {string}
 */
export function resolveThreeBreathsAccelerator(raw, options = {}) {
  const checked = validateThreeBreathsAccelerator(raw, options);
  if (checked.ok) return checked.accelerator;
  const fallback = validateThreeBreathsAccelerator(
    DEFAULT_THREE_BREATHS_ACCELERATOR,
    options
  );
  return fallback.ok ? fallback.accelerator : '';
}
