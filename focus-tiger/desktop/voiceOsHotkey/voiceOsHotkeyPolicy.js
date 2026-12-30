/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T163 Voice OS global hotkey rules (no Electron import — unit-testable).
 * Default: CommandOrControl+Shift+Y (⌘⇧Y on macOS). Reuses the global sit
 * accelerator normalization and its safety rejects (Control+Option = VoiceOver,
 * Control+Shift+Y = T10 push-to-talk) and guards against both the global sit
 * hotkey (T101) and the Three Breaths hotkey (T132), current and default.
 */

import {
  DEFAULT_GLOBAL_SIT_ACCELERATOR,
  normalizeAccelerator,
  validateGlobalSitAccelerator
} from '../../src/core/globalSitHotkeyPolicy.js';

export const DEFAULT_VOICE_OS_ACCELERATOR = 'Command+Shift+Y';
export const DEFAULT_VOICE_OS_ACCELERATOR_LABEL = 'CommandOrControl+Shift+Y';
export const DEFAULT_THREE_BREATHS_ACCELERATOR_FOR_VOICE_OS = 'Command+Control+Shift+B';

export const VOICE_OS_TRIGGER_CHANNEL = 'desktop:voice-os-hotkey-trigger';
export const VOICE_OS_HOTKEY_GET_CHANNEL = 'desktop:voice-os-hotkey-get';
export const VOICE_OS_HOTKEY_SET_CHANNEL = 'desktop:voice-os-hotkey-set';

/**
 * Map CommandOrControl / CmdOrCtrl (and Cmd / Meta) onto Command before the
 * shared normalizer runs, so every spelling compares equal on macOS.
 *
 * @param {unknown} raw
 * @returns {string}
 */
export function normalizeVoiceOsAccelerator(raw) {
  const text = String(raw ?? '')
    .trim()
    .replace(/\s*\+\s*/g, '+')
    .split('+')
    .map((part) => {
      const lower = part.trim().toLowerCase();
      if (
        lower === 'commandorcontrol' ||
        lower === 'cmdorctrl' ||
        lower === 'commandorctrl' ||
        lower === 'cmdorcontrol' ||
        lower === 'meta' ||
        lower === 'super'
      ) {
        return 'Command';
      }
      return part.trim();
    })
    .join('+');
  return normalizeAccelerator(text);
}

/**
 * @param {unknown} a
 * @param {unknown} b
 * @returns {boolean}
 */
export function voiceOsAcceleratorsEqual(a, b) {
  const left = normalizeVoiceOsAccelerator(a);
  const right = normalizeVoiceOsAccelerator(b);
  return Boolean(left) && left === right;
}

/**
 * @typedef {'ok' | 'empty' | 'control-option' | 't10-reserved' | 'invalid' | 'sit-hotkey-conflict' | 'three-breaths-hotkey-conflict'} VoiceOsRejectReason
 */

/**
 * @param {unknown} raw
 * @param {{ sitAccelerator?: unknown, threeBreathsAccelerator?: unknown }} [options]
 * @returns {{ ok: boolean, accelerator: string, reason: VoiceOsRejectReason }}
 */
export function validateVoiceOsAccelerator(raw, options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const text = String(raw ?? '').trim();
  const normalized = normalizeVoiceOsAccelerator(text);
  // Run the shared safety rejects on the CommandOrControl-normalized spelling.
  const checked = validateGlobalSitAccelerator(normalized || text);
  if (!checked.ok) {
    return {
      ok: false,
      accelerator: checked.accelerator,
      reason: checked.reason
    };
  }
  const acc = checked.accelerator;
  const sit = opts.sitAccelerator;
  if (
    voiceOsAcceleratorsEqual(acc, DEFAULT_GLOBAL_SIT_ACCELERATOR) ||
    (sit && voiceOsAcceleratorsEqual(acc, sit))
  ) {
    return { ok: false, accelerator: acc, reason: 'sit-hotkey-conflict' };
  }
  const tb = opts.threeBreathsAccelerator;
  if (
    voiceOsAcceleratorsEqual(acc, DEFAULT_THREE_BREATHS_ACCELERATOR_FOR_VOICE_OS) ||
    (tb && voiceOsAcceleratorsEqual(acc, tb))
  ) {
    return { ok: false, accelerator: acc, reason: 'three-breaths-hotkey-conflict' };
  }
  return { ok: true, accelerator: acc, reason: 'ok' };
}

/**
 * Stored value → usable accelerator. Invalid / conflicting stored values fall
 * back to the default; if the default itself collides, returns '' (stay
 * unregistered rather than steal another binding).
 *
 * @param {unknown} raw
 * @param {{ sitAccelerator?: unknown, threeBreathsAccelerator?: unknown }} [options]
 * @returns {string}
 */
export function resolveVoiceOsAccelerator(raw, options = {}) {
  const checked = validateVoiceOsAccelerator(raw, options);
  if (checked.ok) return checked.accelerator;
  const fallback = validateVoiceOsAccelerator(DEFAULT_VOICE_OS_ACCELERATOR, options);
  return fallback.ok ? fallback.accelerator : '';
}

/**
 * Reverse guard for the other two shortcuts: true when `candidate` would take
 * the Voice OS binding (its current stored value, or the default when unset).
 *
 * @param {unknown} candidate
 * @param {{ accelerator?: unknown, enabled?: boolean } | null | undefined} voiceOsPrefs
 * @returns {boolean}
 */
export function conflictsWithVoiceOsHotkey(candidate, voiceOsPrefs) {
  if (voiceOsPrefs && voiceOsPrefs.enabled === false) return false;
  const stored = voiceOsPrefs && typeof voiceOsPrefs.accelerator === 'string'
    ? voiceOsPrefs.accelerator
    : '';
  const active = normalizeVoiceOsAccelerator(stored) || DEFAULT_VOICE_OS_ACCELERATOR;
  return (
    voiceOsAcceleratorsEqual(candidate, active) ||
    voiceOsAcceleratorsEqual(candidate, DEFAULT_VOICE_OS_ACCELERATOR)
  );
}
