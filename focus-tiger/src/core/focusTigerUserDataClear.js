/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * User-facing "delete all local data" orchestration (Privacy / DEV reset).
 * Keeps localStorage whitelist + Electron companion prefs in sync.
 */

import { clearInputRhythm } from './inputRhythmBridge.js';
import {
  clearAllFocusTigerLocalState,
  clearDevResetSessionState
} from './localStateKeys.js';

/**
 * @param {typeof globalThis} globalObj
 * @param {'localStorage' | 'sessionStorage'} key
 * @returns {Storage | null}
 */
function safeResolveStorage(globalObj, key) {
  try {
    return globalObj?.[key] ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {object} [options]
 * @param {Storage | null} [options.storage]
 * @param {Storage | null} [options.sessionStorage]
 * @param {typeof globalThis} [options.globalObj]
 * @returns {Promise<{ clearedLocalKeys: string[], inputRhythmCleared: boolean }>}
 */
export async function clearAllFocusTigerUserData({
  storage,
  sessionStorage,
  globalObj = globalThis
} = {}) {
  const resolvedLocal =
    storage === undefined ? safeResolveStorage(globalObj, 'localStorage') : storage;
  const resolvedSession =
    sessionStorage === undefined
      ? safeResolveStorage(globalObj, 'sessionStorage')
      : sessionStorage;

  let clearedLocalKeys = [];
  try {
    clearedLocalKeys = clearAllFocusTigerLocalState(resolvedLocal);
  } catch {
    clearedLocalKeys = [];
  }

  try {
    clearDevResetSessionState(resolvedSession);
  } catch {
    // ignore storage failures so remaining cleanup steps still run
  }

  let inputRhythmCleared = false;
  try {
    const rhythm = await clearInputRhythm(globalObj);
    inputRhythmCleared = rhythm?.cleared === true;
  } catch {
    inputRhythmCleared = false;
  }

  return {
    clearedLocalKeys,
    inputRhythmCleared
  };
}
