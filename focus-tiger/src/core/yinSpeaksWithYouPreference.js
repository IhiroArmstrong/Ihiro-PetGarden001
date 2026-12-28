/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T127 companion voice preference ("Yin speaks with you").
 *
 * PO Armstrong 2026-12-27 (2=A):
 * - Default ON so Yin naturally speaks in T127 interactive scenes
 *   (Sit with a Question, session start settling, session end gentle rising).
 * - Independent of the legacy default-off "Voice announcements" switch
 *   (systemTtsPreference.js) and independent of Confide / required-line contracts.
 * - Persists locally across restarts; turning off notifies active T127 scene
 *   speech controllers to stop immediately.
 */

/** @typedef {{ enabled: boolean }} YinSpeaksWithYouPref */

export const YIN_SPEAKS_WITH_YOU_STORAGE_KEY = 'focus-tiger.yin-speaks-with-you.v1';

/** @type {Set<(enabled: boolean) => void>} */
const changeListeners = new Set();

/** @returns {YinSpeaksWithYouPref} */
export function defaultYinSpeaksWithYouPref() {
  return { enabled: true };
}

/**
 * @param {unknown} raw
 * @returns {YinSpeaksWithYouPref}
 */
export function normalizeYinSpeaksWithYouPref(raw) {
  if (!raw || typeof raw !== 'object') return defaultYinSpeaksWithYouPref();
  const obj = /** @type {Record<string, unknown>} */ (raw);
  return { enabled: obj.enabled !== false };
}

/**
 * @returns {Storage | null}
 */
function getDefaultStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {YinSpeaksWithYouPref}
 */
export function readYinSpeaksWithYouPref(storage) {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return defaultYinSpeaksWithYouPref();
  try {
    const raw = store.getItem(YIN_SPEAKS_WITH_YOU_STORAGE_KEY);
    if (!raw) return defaultYinSpeaksWithYouPref();
    return normalizeYinSpeaksWithYouPref(JSON.parse(raw));
  } catch {
    return defaultYinSpeaksWithYouPref();
  }
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {boolean}
 */
export function isYinSpeaksWithYouEnabled(storage) {
  // T139: office global mute / undecided or Silent cold-start choice wins.
  if (!shouldAllowYinSpeech(storage)) return false;
  return readYinSpeaksWithYouPref(storage).enabled !== false;
}

/**
 * @param {(enabled: boolean) => void} listener
 * @returns {() => void} unsubscribe
 */
export function subscribeYinSpeaksWithYouChange(listener) {
  if (typeof listener !== 'function') return () => {};
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

/**
 * @param {Storage | null | undefined} storage
 * @param {boolean} enabled
 * @returns {{ enabled: boolean, saved: boolean }}
 */
export function setYinSpeaksWithYouEnabled(storage, enabled) {
  const store = storage === undefined ? getDefaultStorage() : storage;
  // T139: keep office mute / cold-start choice fields stored in the same key.
  const next = { ...readRawPayload(store), enabled: Boolean(enabled) };
  if (next.enabled && (next.officeGlobalMute === true || next.coldStartVoiceChoice === 'silent' || next.coldStartVoiceChoice === 'pending')) {
    // Turning "Yin speaks with you" back ON is an explicit request for voice.
    next.officeGlobalMute = false;
    next.coldStartVoiceChoice = 'voice';
  }
  if (!store) {
    if (!next.enabled) {
      for (const fn of [...changeListeners]) {
        try {
          fn(false);
        } catch {
          /* ignore listener error */
        }
      }
    }
    return { ...next, saved: false };
  }
  try {
    const payload = JSON.stringify(next);
    store.setItem(YIN_SPEAKS_WITH_YOU_STORAGE_KEY, payload);
    let readBack = null;
    try {
      readBack = store.getItem(YIN_SPEAKS_WITH_YOU_STORAGE_KEY);
    } catch {
      readBack = null;
    }
    const saved = readBack === payload;
    if (saved) {
      for (const fn of [...changeListeners]) {
        try {
          fn(next.enabled);
        } catch {
          /* ignore listener error */
        }
      }
    }
    return { ...next, saved };
  } catch {
    return { ...next, saved: false };
  }
}

// ---------------------------------------------------------------------------
// T139 · Office global true-mute + cold-start first-card voice choice.
//
// Stored INSIDE the existing 'focus-tiger.yin-speaks-with-you.v1' JSON payload
// (no new localStorage key):
//   { enabled: boolean, officeGlobalMute?: boolean,
//     coldStartVoiceChoice?: 'pending' | 'silent' | 'voice' }
// - officeGlobalMute === true  -> every Yin speech path stays silent.
// - coldStartVoiceChoice 'pending' (choice offered, not yet picked) or
//   'silent' -> every Yin speech path stays silent.
// - coldStartVoiceChoice absent -> legacy behaviour (default ON), so installs
//   that never saw the choice keep the existing contract.
// ---------------------------------------------------------------------------

/** @typedef {'pending' | 'silent' | 'voice'} ColdStartVoiceChoice */

export const COLD_START_VOICE_CHOICES = Object.freeze(['pending', 'silent', 'voice']);

/** Session fallback when storage is unavailable (privacy mode / blocked). */
let memoryOfficeState = { officeGlobalMute: false, coldStartVoiceChoice: null };

function normalizeChoice(value) {
  return value === 'pending' || value === 'silent' || value === 'voice' ? value : null;
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {Storage | null}
 */
function resolveStore(storage) {
  return storage === undefined ? getDefaultStorage() : storage;
}

/**
 * Raw stored payload (object) or {} — never throws.
 * @param {Storage | null} store
 */
function readRawPayload(store) {
  if (!store) return {};
  try {
    const raw = store.getItem(YIN_SPEAKS_WITH_YOU_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {{ enabled: boolean, officeGlobalMute: boolean, coldStartVoiceChoice: ColdStartVoiceChoice | null }}
 */
export function readOfficeVoiceState(storage) {
  const store = resolveStore(storage);
  const raw = store ? readRawPayload(store) : null;
  const enabled = store
    ? readYinSpeaksWithYouPref(store).enabled !== false
    : defaultYinSpeaksWithYouPref().enabled;
  const mute = raw ? raw.officeGlobalMute === true : memoryOfficeState.officeGlobalMute;
  const choice = raw
    ? normalizeChoice(raw.coldStartVoiceChoice)
    : memoryOfficeState.coldStartVoiceChoice;
  return { enabled, officeGlobalMute: Boolean(mute), coldStartVoiceChoice: choice };
}

function notifyListeners(enabled) {
  for (const fn of [...changeListeners]) {
    try {
      fn(enabled);
    } catch {
      /* ignore listener error */
    }
  }
}

/**
 * Merge office fields into the existing key, preserving every other field.
 * @param {Storage | null | undefined} storage
 * @param {{ officeGlobalMute?: boolean, coldStartVoiceChoice?: ColdStartVoiceChoice | null, enabled?: boolean }} patch
 */
function writeOfficeVoiceState(storage, patch) {
  const store = resolveStore(storage);
  if (!store) {
    if (typeof patch.officeGlobalMute === 'boolean') {
      memoryOfficeState.officeGlobalMute = patch.officeGlobalMute;
    }
    if (patch.coldStartVoiceChoice !== undefined) {
      memoryOfficeState.coldStartVoiceChoice = normalizeChoice(patch.coldStartVoiceChoice);
    }
    const state = readOfficeVoiceState(null);
    return { ...state, saved: false };
  }
  const raw = readRawPayload(store);
  const next = { ...raw };
  next.enabled =
    typeof patch.enabled === 'boolean' ? patch.enabled : raw.enabled !== false;
  if (typeof patch.officeGlobalMute === 'boolean') {
    next.officeGlobalMute = patch.officeGlobalMute;
  }
  if (patch.coldStartVoiceChoice !== undefined) {
    const choice = normalizeChoice(patch.coldStartVoiceChoice);
    if (choice) next.coldStartVoiceChoice = choice;
    else delete next.coldStartVoiceChoice;
  }
  let saved = false;
  try {
    const payload = JSON.stringify(next);
    store.setItem(YIN_SPEAKS_WITH_YOU_STORAGE_KEY, payload);
    saved = store.getItem(YIN_SPEAKS_WITH_YOU_STORAGE_KEY) === payload;
  } catch {
    saved = false;
  }
  return { ...readOfficeVoiceState(store), saved };
}

/**
 * Stop hook registered by systemTtsBridge (avoids a core import cycle).
 * @type {null | ((g?: object) => unknown)}
 */
let activeSpeechStopper = null;

/** @param {(g?: object) => unknown} fn */
export function registerYinSpeechStopper(fn) {
  activeSpeechStopper = typeof fn === 'function' ? fn : null;
}

function stopActiveSpeechQuietly() {
  try {
    activeSpeechStopper?.(globalThis);
  } catch {
    /* silent */
  }
}

/** @param {Storage | null | undefined} [storage] */
export function isOfficeGlobalMuteEnabled(storage) {
  return readOfficeVoiceState(storage).officeGlobalMute === true;
}

/** Alias for callers that speak of "Yin global mute". */
export const isYinGlobalMuteActive = isOfficeGlobalMuteEnabled;

/**
 * Turn the office global mute on/off. Turning it on stops any active speech
 * and notifies listeners (scene speech / neural playback stop immediately).
 * Turning it off records an explicit 'voice' choice if the cold-start choice
 * was still pending or silent, so the user is not stuck silent.
 *
 * @param {boolean} muted
 * @param {Storage | null | undefined} [storage]
 */
export function setOfficeGlobalMuteEnabled(muted, storage) {
  const on = Boolean(muted);
  const before = readOfficeVoiceState(storage);
  /** @type {{ officeGlobalMute: boolean, coldStartVoiceChoice?: ColdStartVoiceChoice }} */
  const patch = { officeGlobalMute: on };
  if (!on && (before.coldStartVoiceChoice === 'pending' || before.coldStartVoiceChoice === 'silent')) {
    patch.coldStartVoiceChoice = 'voice';
  }
  const result = writeOfficeVoiceState(storage, patch);
  if (on) {
    stopActiveSpeechQuietly();
    notifyListeners(false);
  } else {
    notifyListeners(isYinSpeaksWithYouEnabled(storage));
  }
  return result;
}

/** @param {Storage | null | undefined} [storage] @returns {ColdStartVoiceChoice | null} */
export function getColdStartVoiceChoice(storage) {
  return readOfficeVoiceState(storage).coldStartVoiceChoice;
}

/** @param {Storage | null | undefined} [storage] */
export function hasColdStartVoiceChoice(storage) {
  const choice = getColdStartVoiceChoice(storage);
  return choice === 'silent' || choice === 'voice';
}

/**
 * The cold-start choice UI became visible: while undecided, record 'pending'
 * so no Yin line speaks before the user picks (persisted across reloads).
 * @param {Storage | null | undefined} [storage]
 */
export function markColdStartVoiceChoicePending(storage) {
  if (hasColdStartVoiceChoice(storage)) return readOfficeVoiceState(storage);
  if (getColdStartVoiceChoice(storage) === 'pending') return readOfficeVoiceState(storage);
  return writeOfficeVoiceState(storage, { coldStartVoiceChoice: 'pending' });
}

/**
 * Record the cold-start first-card choice.
 * @param {'silent' | 'voice'} choice
 * @param {Storage | null | undefined} [storage]
 */
export function setColdStartVoiceChoice(choice, storage) {
  if (choice === 'silent') {
    const result = writeOfficeVoiceState(storage, {
      coldStartVoiceChoice: 'silent',
      officeGlobalMute: true
    });
    stopActiveSpeechQuietly();
    notifyListeners(false);
    return result;
  }
  if (choice === 'voice') {
    const result = writeOfficeVoiceState(storage, {
      coldStartVoiceChoice: 'voice',
      officeGlobalMute: false,
      enabled: true
    });
    notifyListeners(isYinSpeaksWithYouEnabled(storage));
    return result;
  }
  return { ...readOfficeVoiceState(storage), saved: false };
}

/**
 * Central T139 gate: false when office global mute is on, or while the
 * cold-start voice choice is pending / Silent. Independent of the scene
 * "Yin speaks with you" preference otherwise.
 * @param {Storage | null | undefined} [storage]
 */
export function shouldAllowYinSpeech(storage) {
  const state = readOfficeVoiceState(storage);
  if (state.officeGlobalMute) return false;
  if (state.coldStartVoiceChoice === 'pending' || state.coldStartVoiceChoice === 'silent') {
    return false;
  }
  return true;
}

/**
 * Resolve the storage a speech controller should read: explicit storage, else
 * the controller's globalObj.localStorage, else the default window storage.
 * @param {Storage | null | undefined} storage
 * @param {object | undefined} globalObj
 */
export function resolveYinSpeechStorage(storage, globalObj) {
  if (storage !== undefined) return storage;
  try {
    if (globalObj && globalObj.localStorage) return globalObj.localStorage;
  } catch {
    /* blocked */
  }
  return undefined;
}
