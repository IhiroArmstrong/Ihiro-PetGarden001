/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Build H.3 V1 five-key signals from local stores only (no raw text).
 * @see docs/YIN_PERSONALIZATION_ENGINE.md §H.3
 */

import { normalizeJourneyLogState } from './journeyLogGate.js';
import { migratePracticeDaysEntries } from './PracticeDaysStore.js';
import {
  normalizeYpeCompanionStyle,
  readYpeCompanionStyle
} from './yinPersonalizationEngine.js';
import { readGrowthStateV1 } from './growthState/growthStateV1.js';
import {
  GROWTH_STATE_STORAGE_KEY,
  readGrowthStatePersisted
} from './growthState/growthStateStore.js';
import { LOTUS_POND_STORAGE_KEY } from './LotusPondStore.js';

export const YPE_SIGNAL_WINDOW_DAYS = 30;
export const YPE_MIN_COMPLETIONS_FOR_PACK = 10;

/**
 * @param {'quiet' | 'default' | 'warm'} style
 * @returns {'low' | 'medium'}
 */
export function deriveInterventionPreference(style) {
  return normalizeYpeCompanionStyle(style) === 'quiet' ? 'low' : 'medium';
}

/**
 * @param {string} dateKey YYYY-MM-DD
 * @param {number} deltaDays
 */
function shiftDateKey(dateKey, deltaDays) {
  if (!Number.isFinite(deltaDays)) return dateKey;
  const parts = String(dateKey).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return dateKey;
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * @param {string} todayKey
 * @param {number} windowDays
 */
export function windowStartDateKey(todayKey, windowDays = YPE_SIGNAL_WINDOW_DAYS) {
  const days =
    Number.isFinite(windowDays) && windowDays >= 1
      ? Math.floor(windowDays)
      : YPE_SIGNAL_WINDOW_DAYS;
  return shiftDateKey(todayKey, -(days - 1));
}

/**
 * Local-only, anonymized structured growth signals derived from T108
 * `readGrowthStateV1` plus the structured Your Focus / orientation ids.
 *
 * Privacy invariant: only enums, booleans and counts. Never goal text, goal
 * ids, Your Focus reflection text, diary text or any other free text.
 * These fields are NOT part of the H.3 V1 five-key `signals` object that
 * `ypePersonalizationSync` uploads, and they do not enter `fingerprint`.
 */
export const YPE_GROWTH_STAGE_IDS = Object.freeze([
  'begin',
  'notice',
  'practice',
  'steady',
  'integrated'
]);

export const YPE_ORIENTATION_IDS = Object.freeze([
  'study-work',
  'breath',
  'mindfulness',
  'confide',
  'browse',
  'growth-journey'
]);

const YOUR_FOCUS_STAGE_STORAGE_KEY = 'focus-tiger.growth-journey-focus-stage.v1';
const ORIENTATION_CHOICE_STORAGE_KEY = 'focus-tiger.cold-start-goal-choice.v1';
const PRACTICE_DAYS_STORAGE_KEY = 'focus-tiger.practice-days.v1';

/** @returns {{ authorized_goals_consented: boolean, authorized_goal_count: number, authorized_goal_active_count: number, authorized_goal_done_count: number, growth_stage_id: string | null, your_focus_stage_id: string | null, orientation_id: string | null }} */
export function emptyYpeGrowthSignals() {
  return {
    authorized_goals_consented: false,
    authorized_goal_count: 0,
    authorized_goal_active_count: 0,
    authorized_goal_done_count: 0,
    growth_stage_id: null,
    your_focus_stage_id: null,
    orientation_id: null
  };
}

function safeGetItem(storage, key) {
  try {
    const raw = storage?.getItem?.(key);
    return typeof raw === 'string' ? raw : null;
  } catch {
    return null;
  }
}

function safeParseJson(raw) {
  if (typeof raw !== 'string' || raw === '') return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function stageIdOrNull(value) {
  return typeof value === 'string' && YPE_GROWTH_STAGE_IDS.includes(value)
    ? value
    : null;
}

/** Read-only Your Focus stage id (never the stored reflection text, never migrates). */
function readYourFocusStageId(storage) {
  const raw = safeGetItem(storage, YOUR_FOCUS_STAGE_STORAGE_KEY);
  if (raw === null) return null;
  const direct = stageIdOrNull(raw.trim());
  if (direct) return direct;
  const parsed = safeParseJson(raw);
  if (typeof parsed === 'string') return stageIdOrNull(parsed.trim());
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    return stageIdOrNull(parsed.focusStage);
  }
  return null;
}

/** Read-only persisted orientation id (allowlisted enum only, never migrates). */
function readOrientationId(storage) {
  const raw = safeGetItem(storage, ORIENTATION_CHOICE_STORAGE_KEY);
  if (raw === null) return null;
  const id = raw.trim();
  return YPE_ORIENTATION_IDS.includes(id) ? id : null;
}

function readScoreEligibleMinutes(storage) {
  const parsed = safeParseJson(safeGetItem(storage, LOTUS_POND_STORAGE_KEY));
  const n = Number(
    parsed && typeof parsed === 'object'
      ? parsed.scoreEligibleLifetimeMinutes
      : 0
  );
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * @param {Storage | null | undefined} storage
 * @param {Date} [now]
 */
export function buildYpeGrowthSignals(storage, now) {
  const out = emptyYpeGrowthSignals();
  if (!storage || typeof storage.getItem !== 'function') return out;
  try {
    const practiceParsed = safeParseJson(
      safeGetItem(storage, PRACTICE_DAYS_STORAGE_KEY)
    );
    const growth = readGrowthStateV1({
      storage,
      eligibleMinutes: readScoreEligibleMinutes(storage),
      practiceDays: practiceParsed ?? [],
      now: now instanceof Date && Number.isFinite(now.getTime()) ? now : undefined
    });
    const persisted = readGrowthStatePersisted(GROWTH_STATE_STORAGE_KEY, storage);
    const consented =
      Number.isFinite(persisted?.goalsConsentAt) && persisted.goalsConsentAt > 0;
    out.authorized_goals_consented = consented;
    if (consented && Array.isArray(growth?.authorizedGoals)) {
      for (const goal of growth.authorizedGoals) {
        if (!goal || typeof goal !== 'object') continue;
        out.authorized_goal_count += 1;
        if (goal.status === 'done') out.authorized_goal_done_count += 1;
        else out.authorized_goal_active_count += 1;
      }
    }
    out.growth_stage_id = stageIdOrNull(growth?.journey?.stageId);
  } catch {
    /* keep defaults */
  }
  out.your_focus_stage_id = readYourFocusStageId(storage);
  out.orientation_id = readOrientationId(storage);
  return out;
}

/**
 * @param {Storage | null | undefined} storage
 * @param {() => Date} [now]
 * @returns {{
 *   signals: {
 *     focus_return_rate: number,
 *     reflection_frequency: number,
 *     companion_style_preference: 'quiet' | 'default' | 'warm',
 *     intervention_preference: 'low' | 'medium',
 *     practice_day_count_window: number
 *   },
 *   windowCompletionCount: number,
 *   fingerprint: string,
 *   growthSignals: ReturnType<typeof emptyYpeGrowthSignals>
 * }}
 */
export function buildYpePersonalizationSignals(
  storage,
  now = () => new Date()
) {
  const companionStyle = readYpeCompanionStyle(storage);
  let rawToday;
  try {
    rawToday = typeof now === 'function' ? now() : new Date();
  } catch {
    rawToday = null;
  }
  const today =
    rawToday instanceof Date && !Number.isNaN(rawToday.getTime())
      ? rawToday
      : new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const windowStart = windowStartDateKey(todayKey);

  let journeyRaw = null;
  let practiceRaw = null;
  try {
    journeyRaw = storage?.getItem('focus-tiger.journey-log.v1') ?? null;
  } catch {
    /* ignore */
  }
  try {
    practiceRaw = storage?.getItem('focus-tiger.practice-days.v1') ?? null;
  } catch {
    /* ignore */
  }

  let journeyParsed = null;
  try {
    journeyParsed = journeyRaw ? JSON.parse(journeyRaw) : null;
  } catch {
    journeyParsed = null;
  }
  const journey = normalizeJourneyLogState(journeyParsed);
  let practiceDays = [];
  try {
    const parsed = practiceRaw ? JSON.parse(practiceRaw) : null;
    const rawDays =
      parsed && typeof parsed === 'object' && Array.isArray(parsed.days)
        ? parsed.days
        : [];
    practiceDays = migratePracticeDaysEntries(rawDays).days;
  } catch {
    practiceDays = [];
  }

  const entriesInWindow = journey.entries.filter((row) => {
    const dk = String(row.at || '').slice(0, 10);
    return dk >= windowStart && dk <= todayKey;
  });
  const windowCompletionCount = entriesInWindow.length;
  const reflectedN = entriesInWindow.filter((row) => row.reflect === true).length;
  const reflection_frequency =
    windowCompletionCount > 0 ? reflectedN / windowCompletionCount : 0;
  const focus_return_rate = windowCompletionCount > 0 ? 1 : 0;

  const practiceDaysInWindow = practiceDays.filter(
    (row) => row.date >= windowStart && row.date <= todayKey
  ).length;

  const signals = {
    focus_return_rate: Math.min(1, Math.max(0, focus_return_rate)),
    reflection_frequency: Math.min(1, Math.max(0, reflection_frequency)),
    companion_style_preference: companionStyle,
    intervention_preference: deriveInterventionPreference(companionStyle),
    practice_day_count_window: practiceDaysInWindow
  };

  const fingerprint = JSON.stringify({
    signals,
    windowCompletionCount
  });

  let growthSignals;
  try {
    growthSignals = buildYpeGrowthSignals(storage, today);
  } catch {
    growthSignals = emptyYpeGrowthSignals();
  }

  return { signals, windowCompletionCount, fingerprint, growthSignals };
}
