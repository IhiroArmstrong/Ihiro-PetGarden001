/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 「阿寅眼中的我」/ "How Yin sees this device" — local transparency view model.
 *
 * Read-only aggregation of what this device remembers about practice rhythm and
 * local preferences, plus a few strictly local, reversible tuning actions.
 * Nothing here touches the cloud or uploads anything.
 *
 * Storage convention:
 * - `storage` / `sessionStorage` omitted (`undefined`) → the global store.
 * - explicitly `null` → treated as absent; never falls back to the global store.
 * - missing / corrupt / throwing storage → safe empty defaults, never throws.
 *
 * Reads never write. In particular this module does NOT call
 * `getColdStartGoalSessionChoice` (migrates / drops values) or
 * `readGrowthJourneyFocusStage` (one-shot legacy migration write).
 */

import { readGrowthStateV1 } from './growthState/growthStateV1.js';
import { readGrowthStatePersisted, GROWTH_STATE_STORAGE_KEY } from './growthState/growthStateStore.js';
import { LOTUS_POND_STORAGE_KEY } from './LotusPondStore.js';
import { PRACTICE_DAYS_STORAGE_KEY } from './PracticeDaysStore.js';
import {
  GROWTH_JOURNEY_STAGES,
  GROWTH_JOURNEY_STAGE_FLOOR_KEY,
  normalizeGrowthJourneyStage
} from './growthJourneyStage.js';
import {
  readStablePrefsState,
  STABLE_PREFS_STORAGE_KEY
} from './stablePrefsStore.js';
import {
  readYpeCompanionStyle,
  writeYpeCompanionStyle,
  normalizeYpeCompanionStyle,
  YPE_COMPANION_STYLES,
  YPE_COMPANION_STYLE_STORAGE_KEY
} from './yinPersonalizationEngine.js';
import {
  YIN_ADAPTATION_STORAGE_KEY,
  YIN_ADAPTATION_RULE_IDS,
  normalizeYinAdaptationState
} from './yinAdaptationStore.js';
import {
  ADAPTIVE_NEXT_PRACTICE_STORAGE_KEY,
  normalizeAdaptiveNextPracticeState
} from './adaptiveNextPractice.js';

export const YIN_TRANSPARENCY_SCHEMA = 1;

export const YIN_TRANSPARENCY_ORIENTATION_KEY =
  'focus-tiger.cold-start-goal-choice.v1';
export const YIN_TRANSPARENCY_YOUR_FOCUS_KEY =
  'focus-tiger.growth-journey-focus-stage.v1';

export const YIN_TRANSPARENCY_ORIENTATION_IDS = Object.freeze([
  'study-work',
  'breath',
  'mindfulness',
  'confide',
  'browse',
  'growth-journey'
]);

export const YIN_TRANSPARENCY_COMPANION_STYLES = YPE_COMPANION_STYLES;

const ABSENT_STORAGE = Object.freeze({
  getItem() {
    return null;
  }
});

function globalStore(kind) {
  try {
    return (kind === 'session' ? globalThis.sessionStorage : globalThis.localStorage) ?? null;
  } catch {
    return null;
  }
}

function resolveStore(explicit, kind) {
  if (explicit === undefined) return globalStore(kind);
  return explicit ?? null;
}

function safeGet(storage, key) {
  try {
    const raw = storage?.getItem?.(key);
    return typeof raw === 'string' ? raw : null;
  } catch {
    return null;
  }
}

function safeParse(raw) {
  if (typeof raw !== 'string' || raw === '') return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function safeSet(storage, key, value) {
  if (!storage?.setItem) return false;
  try {
    storage.setItem(key, value);
    return safeGet(storage, key) === value;
  } catch {
    return false;
  }
}

function safeRemove(storage, key) {
  if (!storage?.removeItem) return false;
  try {
    storage.removeItem(key);
    return safeGet(storage, key) === null;
  } catch {
    return false;
  }
}

function stageIdOrNull(value) {
  return typeof value === 'string' && GROWTH_JOURNEY_STAGES.includes(value) ? value : null;
}

function readYourFocusStageId(storage) {
  const raw = safeGet(storage, YIN_TRANSPARENCY_YOUR_FOCUS_KEY);
  if (raw === null) return null;
  const direct = stageIdOrNull(raw.trim());
  if (direct) return direct;
  const parsed = safeParse(raw);
  if (typeof parsed === 'string') return stageIdOrNull(parsed.trim());
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    return stageIdOrNull(parsed.focusStage);
  }
  return null;
}

function orientationIdOrNull(raw) {
  if (typeof raw !== 'string') return null;
  const id = raw.trim();
  return YIN_TRANSPARENCY_ORIENTATION_IDS.includes(id) ? id : null;
}

function readOrientation(storage, sessionStorage) {
  const local = orientationIdOrNull(safeGet(storage, YIN_TRANSPARENCY_ORIENTATION_KEY));
  if (local) return { id: local, source: 'local' };
  const session = orientationIdOrNull(safeGet(sessionStorage, YIN_TRANSPARENCY_ORIENTATION_KEY));
  if (session) return { id: session, source: 'session' };
  return { id: null, source: null };
}

function readLotusMinutes(storage) {
  const parsed = safeParse(safeGet(storage, LOTUS_POND_STORAGE_KEY));
  const pick = (key) => {
    const n = Number(parsed && typeof parsed === 'object' ? parsed[key] : NaN);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  const lifetimeMinutes = pick('lifetimeMinutes');
  const eligible =
    parsed && typeof parsed === 'object' && 'scoreEligibleLifetimeMinutes' in parsed
      ? pick('scoreEligibleLifetimeMinutes')
      : lifetimeMinutes;
  return { eligibleMinutes: eligible, lifetimeMinutes };
}

function readStageFloor(storage) {
  const parsed = safeParse(safeGet(storage, GROWTH_JOURNEY_STAGE_FLOOR_KEY));
  if (!parsed || typeof parsed !== 'object') return null;
  return normalizeGrowthJourneyStage(parsed.highestStage) ?? null;
}

function readStablePrefsSummary(storage) {
  let state = null;
  try {
    state = readStablePrefsState(storage ?? ABSENT_STORAGE);
  } catch {
    state = null;
  }
  const focus = state?.focusMinutes;
  const breath = state?.breathMinutes;
  const focusMinutes =
    focus && focus.kind !== 'open' && Number.isFinite(Number(focus.minutes)) && Number(focus.minutes) > 0
      ? Math.round(Number(focus.minutes))
      : null;
  const breathMinutes =
    breath && Number.isFinite(Number(breath.minutes)) && Number(breath.minutes) > 0
      ? Math.round(Number(breath.minutes))
      : null;
  return {
    remembered: Boolean(focus || breath),
    focusMinutes,
    focusOpenEnded: Boolean(focus && focus.kind === 'open'),
    breathMinutes
  };
}

function readAdaptationSummary(storage) {
  const rawAdapt = safeGet(storage, YIN_ADAPTATION_STORAGE_KEY);
  const adapt = normalizeYinAdaptationState(safeParse(rawAdapt));
  const ruleIds = Object.values(YIN_ADAPTATION_RULE_IDS);
  let activeRuleCount = 0;
  let quietedRuleCount = 0;
  for (const id of ruleIds) {
    if (adapt.hiddenLines?.[id] || adapt.suspendedRules?.[id]) quietedRuleCount += 1;
    else activeRuleCount += 1;
  }
  const pausedKindCount = Object.values(adapt.kindState || {}).filter(
    (st) => st && Number(st.pausedUntil) > 0
  ).length;
  const rawNext = safeGet(storage, ADAPTIVE_NEXT_PRACTICE_STORAGE_KEY);
  const next = normalizeAdaptiveNextPracticeState(safeParse(rawNext));
  const nextRemembered = Boolean(next.lastOfferId || next.pendingSitMinutes);
  const tuned =
    Object.keys(adapt.kindState || {}).length > 0 ||
    Object.values(adapt.suspendedRules || {}).some(Boolean) ||
    Object.values(adapt.hiddenLines || {}).some(Boolean);
  return {
    present: rawAdapt !== null || rawNext !== null,
    enabled: adapt.enabled !== false,
    activeRuleCount: adapt.enabled === false ? 0 : activeRuleCount,
    quietedRuleCount,
    pausedKindCount,
    nextPracticeRemembered: nextRemembered,
    tuned: tuned || nextRemembered
  };
}

/**
 * @returns {object} empty model
 */
export function emptyYinTransparencyModel() {
  return {
    schemaVersion: YIN_TRANSPARENCY_SCHEMA,
    goals: { consented: false, count: 0, activeCount: 0, doneCount: 0 },
    journey: { stageId: 'begin', eligibleMinutes: 0, lifetimeMinutes: 0 },
    practiceExperience: { practicedDateCount: 0, lastPracticedDate: null },
    yourFocusStageId: null,
    orientation: { id: null, source: null },
    stablePrefs: { remembered: false, focusMinutes: null, focusOpenEnded: false, breathMinutes: null },
    companionStyle: 'default',
    adaptation: {
      present: false,
      enabled: true,
      activeRuleCount: 0,
      quietedRuleCount: 0,
      pausedKindCount: 0,
      nextPracticeRemembered: false,
      tuned: false
    },
    hasRememberedRhythm: false
  };
}

/**
 * Pure read-only aggregation. Never writes.
 *
 * @param {{ storage?: Storage | null, sessionStorage?: Storage | null, now?: Date }} [input]
 */
export function readYinTransparencyModel(input = {}) {
  const out = emptyYinTransparencyModel();
  const storage = resolveStore(input?.storage, 'local');
  const sessionStorage = resolveStore(input?.sessionStorage, 'session');
  const readStore = storage ?? ABSENT_STORAGE;
  try {
    const minutes = readLotusMinutes(readStore);
    const practiceParsed = safeParse(safeGet(readStore, PRACTICE_DAYS_STORAGE_KEY));
    const growth = readGrowthStateV1({
      storage: readStore,
      eligibleMinutes: minutes.eligibleMinutes,
      lifetimeMinutes: minutes.lifetimeMinutes,
      stageFloor: readStageFloor(readStore),
      practiceDays: practiceParsed ?? [],
      now: input?.now instanceof Date && Number.isFinite(input.now.getTime()) ? input.now : undefined
    });
    const persisted = readGrowthStatePersisted(GROWTH_STATE_STORAGE_KEY, readStore);
    const consented =
      Number.isFinite(Number(persisted?.goalsConsentAt)) && Number(persisted?.goalsConsentAt) > 0;
    out.goals.consented = consented;
    if (consented && Array.isArray(growth?.authorizedGoals)) {
      for (const goal of growth.authorizedGoals) {
        if (!goal || typeof goal !== 'object') continue;
        out.goals.count += 1;
        if (goal.status === 'done') out.goals.doneCount += 1;
        else out.goals.activeCount += 1;
      }
    }
    out.journey = {
      stageId: stageIdOrNull(growth?.journey?.stageId) ?? 'begin',
      eligibleMinutes: minutes.eligibleMinutes,
      lifetimeMinutes: minutes.lifetimeMinutes
    };
    out.practiceExperience = {
      practicedDateCount: Number(growth?.practiceExperience?.practicedDateCount) || 0,
      lastPracticedDate: growth?.practiceExperience?.lastPracticedDate ?? null
    };
  } catch {
    /* keep defaults */
  }
  try {
    out.yourFocusStageId = readYourFocusStageId(readStore);
    out.orientation = readOrientation(storage, sessionStorage);
    out.stablePrefs = readStablePrefsSummary(storage);
    out.companionStyle = normalizeYpeCompanionStyle(readYpeCompanionStyle(storage));
    out.adaptation = readAdaptationSummary(readStore);
  } catch {
    /* keep defaults */
  }
  out.hasRememberedRhythm = Boolean(
    out.goals.count > 0 ||
      out.practiceExperience.practicedDateCount > 0 ||
      out.journey.eligibleMinutes > 0 ||
      out.yourFocusStageId ||
      out.orientation.id ||
      out.stablePrefs.remembered ||
      out.adaptation.tuned
  );
  return out;
}

function snapshotRaw(storage, key) {
  return { key, raw: safeGet(storage, key) };
}

function restoreRaw(storage, snap) {
  if (!snap || typeof snap.key !== 'string') return false;
  if (snap.raw === null || snap.raw === undefined) return safeRemove(storage, snap.key);
  return safeSet(storage, snap.key, String(snap.raw));
}

/**
 * Switch the local companion style. Invalid styles are rejected (no write).
 * Returns the previous raw value so the change can be rolled back exactly.
 *
 * @param {Storage | null | undefined} storage
 * @param {unknown} style
 */
export function setYinTransparencyCompanionStyle(storage, style) {
  const store = resolveStore(storage, 'local');
  const previous = snapshotRaw(store, YPE_COMPANION_STYLE_STORAGE_KEY);
  const previousStyle = normalizeYpeCompanionStyle(readYpeCompanionStyle(store));
  if (typeof style !== 'string' || !YPE_COMPANION_STYLES.includes(style)) {
    return { ok: false, reason: 'invalid-style', previousStyle, style: previousStyle, previous };
  }
  if (!store?.setItem) {
    return { ok: false, reason: 'no-storage', previousStyle, style: previousStyle, previous };
  }
  writeYpeCompanionStyle(store, style);
  const after = normalizeYpeCompanionStyle(readYpeCompanionStyle(store));
  return {
    ok: after === style,
    reason: after === style ? undefined : 'write-failed',
    previousStyle,
    style: after,
    previous
  };
}

/**
 * Roll a companion style change back to the exact previous stored value.
 * @param {Storage | null | undefined} storage
 * @param {{ key: string, raw: string | null }} previous
 */
export function restoreYinTransparencyCompanionStyle(storage, previous) {
  const store = resolveStore(storage, 'local');
  if (!previous || previous.key !== YPE_COMPANION_STYLE_STORAGE_KEY) return false;
  return restoreRaw(store, previous);
}

/**
 * Clear the orientation choice from local and session storage.
 * Returns a restore token holding the previous raw values.
 *
 * @param {{ storage?: Storage | null, sessionStorage?: Storage | null }} [input]
 */
export function resetYinTransparencyOrientation(input = {}) {
  const storage = resolveStore(input?.storage, 'local');
  const sessionStorage = resolveStore(input?.sessionStorage, 'session');
  const token = {
    kind: 'orientation',
    local: snapshotRaw(storage, YIN_TRANSPARENCY_ORIENTATION_KEY),
    session: snapshotRaw(sessionStorage, YIN_TRANSPARENCY_ORIENTATION_KEY)
  };
  const hadValue = token.local.raw !== null || token.session.raw !== null;
  let ok = true;
  if (token.local.raw !== null) ok = safeRemove(storage, YIN_TRANSPARENCY_ORIENTATION_KEY) && ok;
  if (token.session.raw !== null) {
    ok = safeRemove(sessionStorage, YIN_TRANSPARENCY_ORIENTATION_KEY) && ok;
  }
  return { ok, changed: hadValue, token };
}

/**
 * @param {{ storage?: Storage | null, sessionStorage?: Storage | null }} input
 * @param {{ kind: string, local: object, session: object }} token
 */
export function restoreYinTransparencyOrientation(input = {}, token) {
  if (!token || token.kind !== 'orientation') return false;
  const storage = resolveStore(input?.storage, 'local');
  const sessionStorage = resolveStore(input?.sessionStorage, 'session');
  let ok = true;
  if (token.local?.raw != null) ok = restoreRaw(storage, token.local) && ok;
  if (token.session?.raw != null) ok = restoreRaw(sessionStorage, token.session) && ok;
  return ok;
}

const ADAPTATION_KEYS = Object.freeze([
  YIN_ADAPTATION_STORAGE_KEY,
  ADAPTIVE_NEXT_PRACTICE_STORAGE_KEY,
  STABLE_PREFS_STORAGE_KEY
]);

/**
 * Reset local adaptation preferences (Yin adaptation tuning, adaptive
 * next-practice memory, stable practice prefs) by clearing their keys on the
 * given storage only. Returns a snapshot token for exact restore.
 *
 * @param {Storage | null | undefined} storage
 */
export function resetYinTransparencyAdaptation(storage) {
  const store = resolveStore(storage, 'local');
  const token = {
    kind: 'adaptation',
    entries: ADAPTATION_KEYS.map((key) => snapshotRaw(store, key))
  };
  const changed = token.entries.some((e) => e.raw !== null);
  let ok = Boolean(store?.removeItem) || !changed;
  for (const entry of token.entries) {
    if (entry.raw !== null) ok = safeRemove(store, entry.key) && ok;
  }
  return { ok, changed, token };
}

/**
 * @param {Storage | null | undefined} storage
 * @param {{ kind: string, entries: { key: string, raw: string | null }[] }} token
 */
export function restoreYinTransparencyAdaptation(storage, token) {
  if (!token || token.kind !== 'adaptation' || !Array.isArray(token.entries)) return false;
  const store = resolveStore(storage, 'local');
  let ok = true;
  for (const entry of token.entries) {
    if (!ADAPTATION_KEYS.includes(entry?.key)) continue;
    if (entry.raw != null) ok = restoreRaw(store, entry) && ok;
  }
  return ok;
}
