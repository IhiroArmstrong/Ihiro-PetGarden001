/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_VOICE_OS_ACCELERATOR,
  resolveVoiceOsAccelerator,
  validateVoiceOsAccelerator
} from './voiceOsHotkeyPolicy.js';

export const DEFAULT_VOICE_OS_HOTKEY_PREFS = Object.freeze({
  accelerator: DEFAULT_VOICE_OS_ACCELERATOR,
  enabled: true
});

/**
 * Desktop config storage (userData JSON), same pattern as three-breaths-hotkey.json.
 * Never touches renderer localStorage keys.
 *
 * @param {string} userDataDir
 * @returns {string}
 */
export function voiceOsHotkeyPrefsPath(userDataDir) {
  return path.join(userDataDir, 'voice-os-hotkey.json');
}

/**
 * @param {unknown} raw
 * @returns {{ accelerator: string, enabled: boolean }}
 */
export function normalizeVoiceOsHotkeyPrefs(raw) {
  const row = raw && typeof raw === 'object' ? raw : {};
  return {
    accelerator: resolveVoiceOsAccelerator(row.accelerator) || DEFAULT_VOICE_OS_ACCELERATOR,
    enabled: row.enabled !== false
  };
}

/**
 * Raw stored prefs (no conflict context) — used by the reverse guards.
 *
 * @param {string} userDataDir
 * @returns {{ accelerator: string, enabled: boolean }}
 */
export function loadVoiceOsHotkeyPrefs(userDataDir) {
  try {
    return normalizeVoiceOsHotkeyPrefs(
      JSON.parse(fs.readFileSync(voiceOsHotkeyPrefsPath(userDataDir), 'utf8'))
    );
  } catch {
    return { ...DEFAULT_VOICE_OS_HOTKEY_PREFS };
  }
}

/**
 * @param {string} userDataDir
 * @param {{ accelerator?: unknown, enabled?: unknown }} prefs
 * @param {{ sitAccelerator?: unknown, threeBreathsAccelerator?: unknown }} [options]
 * @returns {{ ok: boolean, accelerator: string, enabled: boolean, reason: string, saved: boolean }}
 */
export function saveVoiceOsHotkeyPrefs(userDataDir, prefs, options = {}) {
  const previous = loadVoiceOsHotkeyPrefs(userDataDir);
  const wanted = prefs && typeof prefs === 'object' ? prefs : {};
  const rawAcc = wanted.accelerator === undefined ? previous.accelerator : wanted.accelerator;
  const checked = validateVoiceOsAccelerator(rawAcc, options);
  if (!checked.ok) {
    return { ok: false, ...previous, reason: checked.reason, saved: false };
  }
  const next = {
    accelerator: checked.accelerator,
    enabled: wanted.enabled === undefined ? previous.enabled : wanted.enabled !== false
  };
  try {
    fs.mkdirSync(userDataDir, { recursive: true });
    fs.writeFileSync(voiceOsHotkeyPrefsPath(userDataDir), `${JSON.stringify(next)}\n`);
  } catch {
    return { ok: false, ...previous, reason: 'write-failed', saved: false };
  }
  return { ok: true, ...next, reason: 'ok', saved: true };
}
