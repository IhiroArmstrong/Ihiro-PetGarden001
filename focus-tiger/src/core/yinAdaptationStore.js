/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T58 — local Yin adaptation (quieter invites + duration suggestion + notebook state).
 * Never uploaded; excluded from T54 research payload.
 */

import { getStorage, setStorage } from '../utils/Storage.js';
import {
  FOCUS_DURATION_OPTIONS_MINUTES,
  FOCUS_DURATION_STORAGE_KEY,
  loadPreferredFocusDurationMinutes,
  normalizeFocusDurationMinutes
} from './focusDuration.js';
import {
  INVITE_OUTCOME_KINDS,
  INVITE_OUTCOME_VALUES,
  clearInviteOutcomeRecords
} from './inviteOutcomeStore.js';
import { clearSessionDurationOfferRecords } from './coPracticeSessionJoinLedger.js';
import { AWAKEN_CHECKIN_STORAGE_KEY, normalizeCheckInRows } from './awakenCheckInStore.js';
import { forgetStableFocusLearning } from './stablePrefsStore.js';
import { clearGrowthStateDerivedOnAdaptationReset } from './growthState/growthStateStore.js';

export const YIN_ADAPTATION_STORAGE_KEY = 'focus-tiger.yin-adaptation.v1';
export const FOCUS_DURATION_MANUAL_ANCHOR_STORAGE_KEY =
  'focus-tiger.focus-duration-manual-anchor.v1';

export const YIN_ADAPTATION_DISMISS_STREAK = 3;
export const YIN_ADAPTATION_IGNORE_STREAK = 5;
export const YIN_ADAPTATION_PAUSE_MS = 7 * 24 * 60 * 60 * 1000;
export const YIN_ADAPTATION_TIRED_WINDOW = 5;
export const YIN_ADAPTATION_TIRED_MIN = 3;

export const YIN_ADAPTATION_RULE_IDS = Object.freeze({
  REMEMBER_DURATION: 'remember-duration',
  REMEMBER_CHECKIN: 'remember-checkin',
  INVITE_PAUSE: 'invite-pause',
  DURATION_SUGGEST: 'duration-suggest'
});

export function defaultYinAdaptationState() {
  return {
    enabled: true,
    kindState: {},
    suspendedRules: {},
    hiddenLines: {},
    legacyPrefSeeded: false
  };
}

const BLOCKED_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isSafeObjectKey(key) {
  return typeof key === 'string' && key.length > 0 && !BLOCKED_OBJECT_KEYS.has(key);
}

function toNonNegativeFinite(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function getDefaultStorage() {
  try {
    return typeof globalThis !== 'undefined' ? (globalThis.localStorage ?? null) : null;
  } catch {
    return null;
  }
}

export function normalizeYinAdaptationState(raw) {
  const base = defaultYinAdaptationState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const obj = raw;
  if (typeof obj.enabled === 'boolean') base.enabled = obj.enabled;
  if (typeof obj.legacyPrefSeeded === 'boolean') {
    base.legacyPrefSeeded = obj.legacyPrefSeeded;
  }
  if (obj.kindState && typeof obj.kindState === 'object' && !Array.isArray(obj.kindState)) {
    for (const [kind, st] of Object.entries(obj.kindState)) {
      if (!isSafeObjectKey(kind) || !st || typeof st !== 'object' || Array.isArray(st)) continue;
      base.kindState[kind] = {
        consecutiveDismissed: toNonNegativeFinite(st.consecutiveDismissed),
        consecutiveIgnored: toNonNegativeFinite(st.consecutiveIgnored),
        pausedUntil: toNonNegativeFinite(st.pausedUntil)
      };
    }
  }
  if (obj.suspendedRules && typeof obj.suspendedRules === 'object' && !Array.isArray(obj.suspendedRules)) {
    for (const [ruleId, flag] of Object.entries(obj.suspendedRules)) {
      if (!isSafeObjectKey(ruleId)) continue;
      base.suspendedRules[ruleId] = Boolean(flag);
    }
  }
  if (obj.hiddenLines && typeof obj.hiddenLines === 'object' && !Array.isArray(obj.hiddenLines)) {
    for (const [lineId, flag] of Object.entries(obj.hiddenLines)) {
      if (!isSafeObjectKey(lineId)) continue;
      base.hiddenLines[lineId] = Boolean(flag);
    }
  }
  return base;
}

/**
 * State whose last write failed (quota / storage unavailable), per key.
 * `setStorage` swallows write errors, so without this the next read would
 * fall back to the stale stored value and silently drop the change
 * (e.g. dismiss streaks / pause / "forget" / disable). `raw` is the stored
 * string at failure time; an external change (backup restore, other window)
 * drops the unsaved copy.
 * @type {Map<string, { raw: string | null, state: object }>}
 */
const unsavedYinAdaptationStates = new Map();

function readRawYinAdaptation(key) {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return undefined;
  }
}

function cloneYinAdaptationState(state) {
  return JSON.parse(JSON.stringify(state));
}

export function readYinAdaptationState(key = YIN_ADAPTATION_STORAGE_KEY) {
  const unsaved = unsavedYinAdaptationStates.get(key);
  if (unsaved) {
    const raw = readRawYinAdaptation(key);
    if (raw === undefined || raw === unsaved.raw) {
      return normalizeYinAdaptationState(cloneYinAdaptationState(unsaved.state));
    }
    unsavedYinAdaptationStates.delete(key);
  }
  return normalizeYinAdaptationState(getStorage(key, null));
}

export function writeYinAdaptationState(state, key = YIN_ADAPTATION_STORAGE_KEY) {
  const rawBefore = readRawYinAdaptation(key);
  let ok = false;
  try {
    ok = setStorage(key, state) === true;
  } catch {
    ok = false;
  }
  if (ok) {
    unsavedYinAdaptationStates.delete(key);
    return true;
  }
  try {
    unsavedYinAdaptationStates.set(key, {
      raw: rawBefore === undefined ? null : rawBefore,
      state: cloneYinAdaptationState(state)
    });
  } catch {
    /* non-serializable state: nothing to keep */
  }
  return false;
}

export function isYinAdaptationEnabled(key = YIN_ADAPTATION_STORAGE_KEY) {
  return readYinAdaptationState(key).enabled !== false;
}

export function setYinAdaptationEnabled(enabled, key = YIN_ADAPTATION_STORAGE_KEY) {
  const state = readYinAdaptationState(key);
  state.enabled = enabled;
  if (!enabled) state.kindState = {};
  writeYinAdaptationState(state, key);
  if (!enabled) clearGrowthStateDerivedOnAdaptationReset();
}

function kindBucket(kind, state) {
  if (!state.kindState[kind]) {
    state.kindState[kind] = {
      consecutiveDismissed: 0,
      consecutiveIgnored: 0,
      pausedUntil: 0
    };
  }
  return state.kindState[kind];
}

export function applyInviteOutcomeForAdaptation(
  kind,
  outcome,
  ts = Date.now(),
  key = YIN_ADAPTATION_STORAGE_KEY
) {
  if (!isSafeObjectKey(kind)) return;
  const safeTs = Number.isFinite(ts) ? ts : Date.now();
  const state = readYinAdaptationState(key);
  if (!state.enabled) return;
  if (state.suspendedRules[YIN_ADAPTATION_RULE_IDS.INVITE_PAUSE]) return;

  const bucket = kindBucket(kind, state);
  if (bucket.pausedUntil > safeTs) {
    writeYinAdaptationState(state, key);
    return;
  }

  if (outcome === INVITE_OUTCOME_VALUES.ACCEPTED) {
    bucket.consecutiveDismissed = 0;
    bucket.consecutiveIgnored = 0;
  } else if (outcome === INVITE_OUTCOME_VALUES.DISMISSED) {
    bucket.consecutiveDismissed += 1;
  } else if (outcome === INVITE_OUTCOME_VALUES.IGNORED) {
    bucket.consecutiveIgnored += 1;
  }

  if (bucket.consecutiveDismissed >= YIN_ADAPTATION_DISMISS_STREAK) {
    bucket.pausedUntil = safeTs + YIN_ADAPTATION_PAUSE_MS;
    bucket.consecutiveDismissed = 0;
    bucket.consecutiveIgnored = 0;
  } else if (bucket.consecutiveIgnored >= YIN_ADAPTATION_IGNORE_STREAK) {
    bucket.pausedUntil = safeTs + YIN_ADAPTATION_PAUSE_MS;
    bucket.consecutiveDismissed = 0;
    bucket.consecutiveIgnored = 0;
  }

  writeYinAdaptationState(state, key);
}

export function isInviteKindAdaptationPaused(
  kind,
  now = Date.now(),
  key = YIN_ADAPTATION_STORAGE_KEY
) {
  const state = readYinAdaptationState(key);
  if (!state.enabled) return false;
  if (state.suspendedRules[YIN_ADAPTATION_RULE_IDS.INVITE_PAUSE]) return false;
  const bucket = state.kindState[kind];
  if (!bucket) return false;
  return bucket.pausedUntil > now;
}

export function inviteOutcomeKindFromAwakenPath(awakenKind, decision) {
  if (awakenKind === 'extend') return INVITE_OUTCOME_KINDS.EXTEND;
  if (awakenKind === 'long-sit') return INVITE_OUTCOME_KINDS.LONG_SIT;
  if (decision?.kind === 'extend') return INVITE_OUTCOME_KINDS.EXTEND;
  return INVITE_OUTCOME_KINDS.AWAY;
}

export function recordManualFocusDurationAnchor(minutes, storage) {
  const m = normalizeFocusDurationMinutes(minutes);
  const store = storage ?? null;
  if (store) {
    try {
      store.setItem(
        FOCUS_DURATION_MANUAL_ANCHOR_STORAGE_KEY,
        JSON.stringify({ minutes: m, ts: Date.now() })
      );
    } catch {
      /* ignore */
    }
  }
  const state = readYinAdaptationState();
  state.legacyPrefSeeded = true;
  writeYinAdaptationState(state);
  return m;
}

export function readManualFocusDurationAnchorMinutes(storage) {
  const store = storage ?? null;
  if (!store) return null;
  try {
    const raw = store.getItem(FOCUS_DURATION_MANUAL_ANCHOR_STORAGE_KEY);
    if (!raw) return null;
    return normalizeFocusDurationMinutes(JSON.parse(raw)?.minutes);
  } catch {
    return null;
  }
}

export function resolveFocusDurationAnchorMinutes(storage) {
  const manual = readManualFocusDurationAnchorMinutes(storage);
  if (manual != null) return manual;
  const state = readYinAdaptationState();
  const store = storage ?? null;
  if (!store) return null;
  try {
    if (!store.getItem(FOCUS_DURATION_STORAGE_KEY)) return null;
    if (!state.legacyPrefSeeded) {
      state.legacyPrefSeeded = true;
      writeYinAdaptationState(state);
    }
    return loadPreferredFocusDurationMinutes(store);
  } catch {
    return null;
  }
}

export function focusDurationOneTierBelow(anchorMinutes) {
  const anchor = normalizeFocusDurationMinutes(anchorMinutes);
  const idx = FOCUS_DURATION_OPTIONS_MINUTES.indexOf(anchor);
  if (idx <= 0) return anchor;
  return FOCUS_DURATION_OPTIONS_MINUTES[idx - 1];
}

export function countTiredInRecentEndCheckIns(
  storage,
  windowSize = YIN_ADAPTATION_TIRED_WINDOW
) {
  if (!Number.isFinite(windowSize) || windowSize <= 0) return 0;
  const limit = Math.floor(windowSize);
  let rows = [];
  const store = storage ?? null;
  if (store) {
    try {
      const raw = store.getItem(AWAKEN_CHECKIN_STORAGE_KEY);
      rows = normalizeCheckInRows(raw ? JSON.parse(raw) : []);
    } catch {
      rows = [];
    }
  } else {
    rows = normalizeCheckInRows(getStorage(AWAKEN_CHECKIN_STORAGE_KEY, []));
  }
  return rows
    .filter((row) => row.phase === 'end' && row.label === 'tired')
    .slice(-limit).length;
}

export function shouldSuggestLowerFocusDuration(storage) {
  if (!isYinAdaptationEnabled()) return false;
  const state = readYinAdaptationState();
  if (state.suspendedRules[YIN_ADAPTATION_RULE_IDS.DURATION_SUGGEST]) return false;
  const anchor = resolveFocusDurationAnchorMinutes(storage);
  if (anchor == null) return false;
  if (countTiredInRecentEndCheckIns(storage) < YIN_ADAPTATION_TIRED_MIN) return false;
  return focusDurationOneTierBelow(anchor) < anchor;
}

export function resolveAdaptedFocusDurationHighlightMinutes(storage) {
  const pref = loadPreferredFocusDurationMinutes(storage);
  if (!isYinAdaptationEnabled()) return pref;
  const anchor = resolveFocusDurationAnchorMinutes(storage);
  if (anchor == null) return pref;
  if (shouldSuggestLowerFocusDuration(storage)) {
    return focusDurationOneTierBelow(anchor);
  }
  return anchor;
}

export function suspendYinAdaptationRule(ruleId, key = YIN_ADAPTATION_STORAGE_KEY) {
  if (!isSafeObjectKey(ruleId)) return;
  const state = readYinAdaptationState(key);
  state.suspendedRules[ruleId] = true;
  writeYinAdaptationState(state, key);
  clearGrowthStateDerivedOnAdaptationReset();
}

export function hideYinAdaptationNotebookLine(ruleId, key = YIN_ADAPTATION_STORAGE_KEY) {
  if (!isSafeObjectKey(ruleId)) return;
  const state = readYinAdaptationState(key);
  state.hiddenLines[ruleId] = true;
  if (
    ruleId === YIN_ADAPTATION_RULE_IDS.INVITE_PAUSE ||
    ruleId === YIN_ADAPTATION_RULE_IDS.DURATION_SUGGEST
  ) {
    clearInviteOutcomeRecords();
    clearSessionDurationOfferRecords();
    state.kindState = {};
  }
  writeYinAdaptationState(state, key);
  clearGrowthStateDerivedOnAdaptationReset();
}

export function forgetYinAdaptationTuning(key = YIN_ADAPTATION_STORAGE_KEY) {
  clearInviteOutcomeRecords();
  clearSessionDurationOfferRecords();
  forgetStableFocusLearning(getDefaultStorage());
  const state = readYinAdaptationState(key);
  state.kindState = {};
  state.suspendedRules = {};
  state.hiddenLines = {};
  writeYinAdaptationState(state, key);
}

export function isAnyInviteKindAdaptationPaused(now = Date.now(), key = YIN_ADAPTATION_STORAGE_KEY) {
  return (
    isInviteKindAdaptationPaused(INVITE_OUTCOME_KINDS.AWAY, now, key) ||
    isInviteKindAdaptationPaused(INVITE_OUTCOME_KINDS.EXTEND, now, key) ||
    isInviteKindAdaptationPaused(INVITE_OUTCOME_KINDS.LONG_SIT, now, key)
  );
}
