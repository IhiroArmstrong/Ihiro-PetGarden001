/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_THREE_BREATHS_ACCELERATOR,
  resolveThreeBreathsAccelerator,
  validateThreeBreathsAccelerator
} from './threeBreathsHotkeyPolicy.js';

export const DEFAULT_THREE_BREATHS_HOTKEY_PREFS = Object.freeze({
  accelerator: DEFAULT_THREE_BREATHS_ACCELERATOR
});

/**
 * Desktop config storage (userData JSON), same pattern as global-sit-hotkey.json.
 * Never touches renderer localStorage keys.
 *
 * @param {string} userDataDir
 * @returns {string}
 */
export function threeBreathsHotkeyPrefsPath(userDataDir) {
  return path.join(userDataDir, 'three-breaths-hotkey.json');
}

/**
 * @param {unknown} raw
 * @returns {{ accelerator: string }}
 */
export function normalizeThreeBreathsHotkeyPrefs(raw) {
  const row = raw && typeof raw === 'object' ? raw : {};
  return { accelerator: resolveThreeBreathsAccelerator(row.accelerator) };
}

/**
 * @param {string} userDataDir
 * @returns {{ accelerator: string }}
 */
export function loadThreeBreathsHotkeyPrefs(userDataDir) {
  try {
    return normalizeThreeBreathsHotkeyPrefs(
      JSON.parse(fs.readFileSync(threeBreathsHotkeyPrefsPath(userDataDir), 'utf8'))
    );
  } catch {
    return { ...DEFAULT_THREE_BREATHS_HOTKEY_PREFS };
  }
}

/**
 * @param {string} userDataDir
 * @param {{ accelerator?: unknown }} prefs
 * @param {{ sitAccelerator?: unknown }} [options]
 * @returns {{ ok: boolean, accelerator: string, reason: string, saved: boolean }}
 */
export function saveThreeBreathsHotkeyPrefs(userDataDir, prefs, options = {}) {
  const checked = validateThreeBreathsAccelerator(prefs?.accelerator, options);
  if (!checked.ok) {
    return {
      ok: false,
      accelerator: loadThreeBreathsHotkeyPrefs(userDataDir).accelerator,
      reason: checked.reason,
      saved: false
    };
  }
  const next = { accelerator: checked.accelerator };
  try {
    fs.mkdirSync(userDataDir, { recursive: true });
    fs.writeFileSync(
      threeBreathsHotkeyPrefsPath(userDataDir),
      `${JSON.stringify(next)}\n`
    );
  } catch {
    return {
      ok: false,
      accelerator: loadThreeBreathsHotkeyPrefs(userDataDir).accelerator,
      reason: 'write-failed',
      saved: false
    };
  }
  return { ok: true, accelerator: next.accelerator, reason: 'ok', saved: true };
}
