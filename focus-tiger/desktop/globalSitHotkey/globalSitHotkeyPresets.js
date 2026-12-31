/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T148-K2: global sit shortcut presets. T164: default is Command+Shift+M;
 * Control+Option+S is the alternate preset. Persistence reuses the
 * existing global-sit-hotkey.json prefs (no new storage key).
 */

import { normalizeAccelerator, DEFAULT_GLOBAL_SIT_ACCELERATOR } from '../../src/core/globalSitHotkeyPolicy.js';

export const GLOBAL_SIT_HOTKEY_PRESET_DEFAULT = 'default';
export const GLOBAL_SIT_HOTKEY_PRESET_OPTION_SHIFT = 'option-shift';
export const OPTION_SHIFT_S_ACCELERATOR = 'Control+Option+S';
export const CONTROL_OPTION_S_ACCELERATOR = OPTION_SHIFT_S_ACCELERATOR;

export const GLOBAL_SIT_HOTKEY_PRESETS = Object.freeze([
  Object.freeze({ id: GLOBAL_SIT_HOTKEY_PRESET_DEFAULT, accelerator: DEFAULT_GLOBAL_SIT_ACCELERATOR }),
  Object.freeze({ id: GLOBAL_SIT_HOTKEY_PRESET_OPTION_SHIFT, accelerator: OPTION_SHIFT_S_ACCELERATOR })
]);

function canonAlt(accelerator) {
  return String(accelerator || '').replace(/(^|\+)Alt(?=\+)/, '$1Option');
}

/**
 * @param {unknown} presetId
 * @returns {{ id: string, accelerator: string } | null}
 */
export function resolveGlobalSitHotkeyPreset(presetId) {
  const id = String(presetId || '').trim().toLowerCase();
  return GLOBAL_SIT_HOTKEY_PRESETS.find((p) => p.id === id) ?? null;
}

/**
 * @param {unknown} accelerator
 * @returns {string | null} preset id, or null for a custom accelerator
 */
export function presetIdForAccelerator(accelerator) {
  const norm = canonAlt(normalizeAccelerator(accelerator));
  const hit = GLOBAL_SIT_HOTKEY_PRESETS.find((p) => canonAlt(normalizeAccelerator(p.accelerator)) === norm);
  return hit ? hit.id : null;
}

/**
 * Next preset when cycling (custom accelerators cycle to the default).
 * @param {unknown} accelerator
 */
export function nextGlobalSitHotkeyPreset(accelerator) {
  const current = presetIdForAccelerator(accelerator);
  if (current === GLOBAL_SIT_HOTKEY_PRESET_DEFAULT) {
    return resolveGlobalSitHotkeyPreset(GLOBAL_SIT_HOTKEY_PRESET_OPTION_SHIFT);
  }
  return resolveGlobalSitHotkeyPreset(GLOBAL_SIT_HOTKEY_PRESET_DEFAULT);
}

/**
 * Describe preset state for UI, including a conflict flag.
 * @param {{ accelerator?: unknown, registered?: boolean, available?: boolean }} snapshot
 */
export function describeGlobalSitHotkeyPresets(snapshot = {}) {
  const accelerator = typeof snapshot.accelerator === 'string' && snapshot.accelerator
    ? snapshot.accelerator
    : DEFAULT_GLOBAL_SIT_ACCELERATOR;
  const registered = snapshot.registered === true;
  const available = snapshot.available !== false;
  return {
    accelerator,
    presetId: presetIdForAccelerator(accelerator),
    registered,
    available,
    conflict: available && !registered,
    presets: GLOBAL_SIT_HOTKEY_PRESETS.map((p) => ({ ...p }))
  };
}
