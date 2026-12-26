/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Growth Journey: Your Focus (`focusStage`) plus companion-rhythm furthest
 * milestone (legacy `growthJourneyStageFloor`).
 * The day-count persona fallback is not an input.
 * The local floor remembers the furthest companion-rhythm mark and never
 * moves backward. It must not pin or overwrite Your Focus.
 */

import { DAILY_SCORE_CAP_MINUTES } from './scoreDailyCap.js';
import { LOTUS_POND_STORAGE_KEY } from './LotusPondStore.js';

export const GROWTH_JOURNEY_STAGE_FLOOR_KEY =
  'focus-tiger.growth-journey-stage.v1';

/** Field carried inside the lotus object on local backup files only. */
export const GROWTH_JOURNEY_STAGE_FLOOR_FIELD = 'growthJourneyStageFloor';

/** Your Focus selection. Absent key = never chosen / never migrated. */
export const GROWTH_JOURNEY_FOCUS_STAGE_KEY =
  'focus-tiger.growth-journey-focus-stage.v1';

export const GROWTH_JOURNEY_STAGES = Object.freeze([
  'begin',
  'notice',
  'practice',
  'steady',
  'integrated'
]);

/** 7 × 5. Matches steady-light's daily minutes in growthPersonaFixtures.js. */
export const GROWTH_JOURNEY_NOTICE_MINUTES = 35;

export const GROWTH_JOURNEY_PRACTICE_MINUTES = 2 * DAILY_SCORE_CAP_MINUTES;
export const GROWTH_JOURNEY_STEADY_MINUTES = 4 * DAILY_SCORE_CAP_MINUTES;
export const GROWTH_JOURNEY_INTEGRATED_MINUTES = 12 * DAILY_SCORE_CAP_MINUTES;

/** Companion-rhythm first mark. Same 35 as V1 Notice; not a Your Focus gate. */
export const COMPANION_RHYTHM_MILESTONE_1_MINUTES = GROWTH_JOURNEY_NOTICE_MINUTES;
export const COMPANION_RHYTHM_MILESTONE_2_MINUTES =
  GROWTH_JOURNEY_PRACTICE_MINUTES;
export const COMPANION_RHYTHM_MILESTONE_3_MINUTES = GROWTH_JOURNEY_STEADY_MINUTES;
export const COMPANION_RHYTHM_MILESTONE_4_MINUTES =
  GROWTH_JOURNEY_INTEGRATED_MINUTES;

export const COMPANION_RHYTHM_MILESTONES = Object.freeze([
  'first_steps',
  'settling_in',
  'regular_pace',
  'long_companion'
]);

const STAGE_TO_MILESTONE = Object.freeze({
  notice: 'first_steps',
  practice: 'settling_in',
  steady: 'regular_pace',
  integrated: 'long_companion'
});

const MILESTONE_TO_STAGE = Object.freeze({
  first_steps: 'notice',
  settling_in: 'practice',
  regular_pace: 'steady',
  long_companion: 'integrated'
});

const STAGE_START_MINUTES = Object.freeze({
  begin: 0,
  notice: GROWTH_JOURNEY_NOTICE_MINUTES,
  practice: GROWTH_JOURNEY_PRACTICE_MINUTES,
  steady: GROWTH_JOURNEY_STEADY_MINUTES,
  integrated: GROWTH_JOURNEY_INTEGRATED_MINUTES
});

/**
 * @param {unknown} stage
 * @returns {string | null}
 */
export function normalizeGrowthJourneyStage(stage) {
  return typeof stage === 'string' && GROWTH_JOURNEY_STAGES.includes(stage)
    ? stage
    : null;
}

/**
 * @param {unknown} stage
 * @returns {number}
 */
export function growthJourneyStageIndex(stage) {
  const id = normalizeGrowthJourneyStage(stage);
  return id ? GROWTH_JOURNEY_STAGES.indexOf(id) : 0;
}

/**
 * @param {unknown} minutes
 * @returns {string}
 */
function normalizeNonNegativeFiniteMinutes(minutes) {
  const n = Number(minutes);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function stageForEligibleMinutes(minutes) {
  const n = normalizeNonNegativeFiniteMinutes(minutes);
  if (n >= GROWTH_JOURNEY_INTEGRATED_MINUTES) return 'integrated';
  if (n >= GROWTH_JOURNEY_STEADY_MINUTES) return 'steady';
  if (n >= GROWTH_JOURNEY_PRACTICE_MINUTES) return 'practice';
  if (n >= GROWTH_JOURNEY_NOTICE_MINUTES) return 'notice';
  return 'begin';
}

/**
 * @param {unknown} a
 * @param {unknown} b
 * @returns {string}
 */
export function laterGrowthJourneyStage(a, b) {
  const left = normalizeGrowthJourneyStage(a) ?? 'begin';
  const right = normalizeGrowthJourneyStage(b) ?? 'begin';
  return growthJourneyStageIndex(left) >= growthJourneyStageIndex(right)
    ? left
    : right;
}

/**
 * @param {unknown} computed
 * @param {unknown} floor
 * @returns {string}
 */
export function displayGrowthJourneyStage(computed, floor) {
  return laterGrowthJourneyStage(computed, floor);
}

/**
 * 0 at Begin, 1 at Integrated. A higher floor pins the dot at that stage's start.
 * Integrated's start is the end of the line.
 * @param {unknown} minutes
 * @param {unknown} [floor]
 * @returns {number}
 */
export function growthJourneyTrackPosition(minutes, floor) {
  const n = normalizeNonNegativeFiniteMinutes(minutes);
  const computed = stageForEligibleMinutes(n);
  const shown = displayGrowthJourneyStage(computed, floor);
  const segments = GROWTH_JOURNEY_STAGES.length - 1;
  if (growthJourneyStageIndex(shown) > growthJourneyStageIndex(computed)) {
    return growthJourneyStageIndex(shown) / segments;
  }
  if (shown === 'integrated') return 1;
  const start = STAGE_START_MINUTES[shown];
  const nextId = GROWTH_JOURNEY_STAGES[growthJourneyStageIndex(shown) + 1];
  const end = STAGE_START_MINUTES[nextId];
  const span = end - start;
  const t = span <= 0 ? 0 : Math.min(1, Math.max(0, (n - start) / span));
  return (growthJourneyStageIndex(shown) + t) / segments;
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {string | null}
 */
export function readGrowthJourneyStageFloor(storage) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(GROWTH_JOURNEY_STAGE_FLOOR_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return normalizeGrowthJourneyStage(
      parsed && typeof parsed === 'object' ? parsed.highestStage : null
    );
  } catch {
    return null;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {unknown} stage
 * @returns {string | null}
 */
export function commitGrowthJourneyStageFloor(storage, stage) {
  const result = commitGrowthJourneyStageFloorDetailed(storage, stage);
  return result.ok ? result.stage : null;
}

/**
 * Same write as {@link commitGrowthJourneyStageFloor}, but reports whether the
 * write actually persisted. Never throws. Import / restore paths use this so a
 * swallowed quota error is not reported as success.
 *
 * @param {Storage | null | undefined} storage
 * @param {unknown} stage
 * @returns {{ ok: true, stage: string } | { ok: false, reason: 'invalid_stage' | 'storage_unavailable' | 'storage_full' | 'write_failed', stage: null }}
 */
export function commitGrowthJourneyStageFloorDetailed(storage, stage) {
  const id = normalizeGrowthJourneyStage(stage);
  if (!id) return { ok: false, reason: 'invalid_stage', stage: null };
  if (!storage?.setItem) return { ok: false, reason: 'storage_unavailable', stage: null };
  try {
    storage.setItem(
      GROWTH_JOURNEY_STAGE_FLOOR_KEY,
      JSON.stringify({ highestStage: id })
    );
    return { ok: true, stage: id };
  } catch (err) {
    // quota / private mode — callers must not abort session completion
    return { ok: false, reason: stageFloorWriteFailureReason(err), stage: null };
  }
}

/**
 * @param {unknown} err
 * @returns {'storage_full' | 'write_failed'}
 */
function stageFloorWriteFailureReason(err) {
  const name = err && typeof err === 'object' ? String(/** @type {{ name?: unknown }} */ (err).name || '') : '';
  const message =
    err && typeof err === 'object' ? String(/** @type {{ message?: unknown }} */ (err).message || '') : '';
  if (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    /quota/i.test(message)
  ) {
    return 'storage_full';
  }
  return 'write_failed';
}

/**
 * Only moves forward.
 * @param {Storage | null | undefined} storage
 * @param {unknown} stage
 * @returns {string | null}
 */
export function raiseGrowthJourneyStageFloor(storage, stage) {
  const id = normalizeGrowthJourneyStage(stage);
  if (!id) return readGrowthJourneyStageFloor(storage);
  const current = readGrowthJourneyStageFloor(storage);
  const next = current ? laterGrowthJourneyStage(current, id) : id;
  if (next === current) return current;
  const written = commitGrowthJourneyStageFloor(storage, next);
  return written ?? current;
}

/**
 * @param {Storage | null | undefined} storage
 * @param {unknown} eligibleMinutes
 * @returns {string}
 */
export function noteGrowthJourneyEligibleMinutes(storage, eligibleMinutes) {
  const stage = stageForEligibleMinutes(eligibleMinutes);
  return raiseGrowthJourneyStageFloor(storage, stage) ?? stage;
}

/**
 * @param {unknown} val
 * @returns {string | null}
 */
export function readStageFloorFromLotusValue(val) {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return null;
  return normalizeGrowthJourneyStage(
    /** @type {{ growthJourneyStageFloor?: unknown }} */ (val)[
      GROWTH_JOURNEY_STAGE_FLOOR_FIELD
    ]
  );
}

/**
 * @param {unknown} val
 * @param {string | null} floor
 * @returns {unknown}
 */
export function attachStageFloorToLotusValue(val, floor) {
  const id = normalizeGrowthJourneyStage(floor);
  if (!id || !val || typeof val !== 'object' || Array.isArray(val)) return val;
  return {
    .../** @type {Record<string, unknown>} */ (val),
    [GROWTH_JOURNEY_STAGE_FLOOR_FIELD]: id
  };
}

/**
 * @param {unknown} val
 * @returns {unknown}
 */
export function lotusValueWithoutStageFloor(val) {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return val;
  if (!(GROWTH_JOURNEY_STAGE_FLOOR_FIELD in val)) return val;
  const next = { .../** @type {Record<string, unknown>} */ (val) };
  delete next[GROWTH_JOURNEY_STAGE_FLOOR_FIELD];
  return next;
}

/**
 * Import rule: displayed floor = max(local, backup). Never lowers.
 * @param {Storage | null | undefined} storage
 * @param {unknown} lotusValue
 * @returns {string | null}
 */
export function mergeGrowthJourneyStageFloorFromLotus(storage, lotusValue) {
  const result = mergeGrowthJourneyStageFloorFromLotusDetailed(storage, lotusValue);
  if (result.ok) return result.stage;
  return result.stage;
}

/**
 * Same merge rule as {@link mergeGrowthJourneyStageFloorFromLotus} (never lowers),
 * but reports a failed floor write instead of silently keeping the local floor.
 * Never throws. When no write is needed, `ok` is true.
 *
 * @param {Storage | null | undefined} storage
 * @param {unknown} lotusValue
 * @returns {{ ok: true, stage: string | null, wrote: boolean } | { ok: false, reason: 'storage_unavailable' | 'storage_full' | 'write_failed', stage: string | null, wrote: false }}
 */
export function mergeGrowthJourneyStageFloorFromLotusDetailed(storage, lotusValue) {
  const incoming = readStageFloorFromLotusValue(lotusValue);
  const local = readGrowthJourneyStageFloor(storage);
  if (!incoming && !local) return { ok: true, stage: null, wrote: false };
  const merged = laterGrowthJourneyStage(local ?? 'begin', incoming ?? 'begin');
  if (merged === local) return { ok: true, stage: local, wrote: false };
  const written = commitGrowthJourneyStageFloorDetailed(storage, merged);
  if (!written.ok) {
    const reason =
      written.reason === 'storage_full'
        ? 'storage_full'
        : written.reason === 'storage_unavailable'
          ? 'storage_unavailable'
          : 'write_failed';
    return { ok: false, reason, stage: local, wrote: false };
  }
  return { ok: true, stage: written.stage, wrote: true };
}

/**
 * @param {unknown} stage
 * @returns {'begin' | 'notice' | 'practice' | 'steady' | 'integrated' | null}
 */
export function normalizeFocusStage(stage) {
  return normalizeGrowthJourneyStage(stage);
}

/**
 * @param {unknown} milestone
 * @returns {'first_steps' | 'settling_in' | 'regular_pace' | 'long_companion' | null}
 */
export function normalizeCompanionRhythmMilestone(milestone) {
  return typeof milestone === 'string' &&
    COMPANION_RHYTHM_MILESTONES.includes(milestone)
    ? milestone
    : null;
}

/**
 * Bidirectional map: old stage-floor ids ↔ companion-rhythm milestone ids.
 * `begin` has no milestone (below first_steps).
 * @param {unknown} stage
 * @returns {string | null}
 */
export function companionRhythmMilestoneFromStageFloor(stage) {
  const id = normalizeGrowthJourneyStage(stage);
  return id ? STAGE_TO_MILESTONE[id] ?? null : null;
}

/**
 * @param {unknown} milestone
 * @returns {string | null}
 */
export function growthJourneyStageFloorFromMilestone(milestone) {
  const id = normalizeCompanionRhythmMilestone(milestone);
  return id ? MILESTONE_TO_STAGE[id] : null;
}

/**
 * @param {unknown} minutes
 * @returns {string | null}
 */
export function companionRhythmMilestoneForMinutes(minutes) {
  const n = normalizeNonNegativeFiniteMinutes(minutes);
  if (n >= COMPANION_RHYTHM_MILESTONE_4_MINUTES) return 'long_companion';
  if (n >= COMPANION_RHYTHM_MILESTONE_3_MINUTES) return 'regular_pace';
  if (n >= COMPANION_RHYTHM_MILESTONE_2_MINUTES) return 'settling_in';
  if (n >= COMPANION_RHYTHM_MILESTONE_1_MINUTES) return 'first_steps';
  return null;
}

/**
 * @param {unknown} a
 * @param {unknown} b
 * @returns {string | null}
 */
export function laterCompanionRhythmMilestone(a, b) {
  const left = normalizeCompanionRhythmMilestone(a);
  const right = normalizeCompanionRhythmMilestone(b);
  if (!left) return right;
  if (!right) return left;
  return COMPANION_RHYTHM_MILESTONES.indexOf(left) >=
    COMPANION_RHYTHM_MILESTONES.indexOf(right)
    ? left
    : right;
}

/**
 * Compatible read of furthest companion-rhythm mark from the V1 floor key.
 * @param {Storage | null | undefined} storage
 * @returns {string | null}
 */
export function readFurthestCompanionRhythmMilestone(storage) {
  return companionRhythmMilestoneFromStageFloor(
    readGrowthJourneyStageFloor(storage)
  );
}

/**
 * Only moves forward. Writes the V1 floor key (compat).
 * @param {Storage | null | undefined} storage
 * @param {unknown} milestone
 * @returns {string | null}
 */
export function raiseFurthestCompanionRhythmMilestone(storage, milestone) {
  const stage = growthJourneyStageFloorFromMilestone(milestone);
  if (!stage) return readFurthestCompanionRhythmMilestone(storage);
  const raised = raiseGrowthJourneyStageFloor(storage, stage);
  return companionRhythmMilestoneFromStageFloor(raised);
}

/**
 * Backup sanitizer. Returns a record only when the backup carries a
 * `focusStage` field. Extra keys are dropped. Optional `reflection` is
 * reserved for Inner Mirror and stored only when it is a string or null.
 * Optional `updatedAt` is kept only when it is a finite positive integer
 * (UTC ms). Legacy records without it stay `{ focusStage }`.
 *
 * @param {unknown} val
 * @returns {{ focusStage: string | null, reflection?: string | null, updatedAt?: number } | null}
 */
export function sanitizeGrowthJourneyFocusStageValue(val) {
  if (val == null) return null;
  if (typeof val === 'string') {
    const stage = normalizeFocusStage(val);
    return stage ? { focusStage: stage } : null;
  }
  if (typeof val !== 'object' || Array.isArray(val)) return null;
  const o = /** @type {Record<string, unknown>} */ (val);
  if (!Object.prototype.hasOwnProperty.call(o, 'focusStage')) return null;
  if (o.focusStage != null && normalizeFocusStage(o.focusStage) == null) {
    return null;
  }
  /** @type {{ focusStage: string | null, reflection?: string | null, updatedAt?: number }} */
  const out = { focusStage: normalizeFocusStage(o.focusStage) };
  if (Object.prototype.hasOwnProperty.call(o, 'reflection')) {
    const reflection = o.reflection;
    if (reflection == null || typeof reflection === 'string') {
      out.reflection = reflection ?? null;
    }
  }
  if (
    Object.prototype.hasOwnProperty.call(o, 'updatedAt') &&
    typeof o.updatedAt === 'number' &&
    Number.isFinite(o.updatedAt) &&
    Number.isInteger(o.updatedAt) &&
    o.updatedAt > 0
  ) {
    out.updatedAt = o.updatedAt;
  }
  return out;
}

/**
 * Restore Your Focus from a backup value. Missing / unsanitary values leave
 * local storage unchanged and never raise from minutes.
 * @param {Storage | null | undefined} storage
 * @param {unknown} val
 * @returns {string | null}
 */
export function applyGrowthJourneyFocusStageFromBackup(storage, val) {
  const cleaned = sanitizeGrowthJourneyFocusStageValue(val);
  if (!cleaned || !storage?.setItem) return null;
  try {
    storage.setItem(GROWTH_JOURNEY_FOCUS_STAGE_KEY, JSON.stringify(cleaned));
    return cleaned.focusStage;
  } catch {
    return null;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {string | null}
 */
function readRawFocusStageKey(storage) {
  if (!storage?.getItem) return null;
  try {
    return storage.getItem(GROWTH_JOURNEY_FOCUS_STAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {number}
 */
function readScoreEligibleLifetimeMinutesFromStorage(storage) {
  if (!storage?.getItem) return 0;
  try {
    const raw = storage.getItem(LOTUS_POND_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    const n = Number(
      parsed && typeof parsed === 'object'
        ? parsed.scoreEligibleLifetimeMinutes
        : 0
    );
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

/**
 * One-shot: copy the live V1 displayed stage into Your Focus for returning
 * users. Never runs once the focus-stage key exists (including explicit null).
 * @param {Storage | null | undefined} storage
 * @returns {string | null}
 */
export function migrateLegacyFocusStageIfNeeded(storage) {
  if (readRawFocusStageKey(storage) != null) return null;
  const floor = readGrowthJourneyStageFloor(storage);
  const minutes = readScoreEligibleLifetimeMinutesFromStorage(storage);
  if (minutes <= 0 && !floor) return null;
  const computed = stageForEligibleMinutes(minutes);
  const inherited = displayGrowthJourneyStage(computed, floor);
  return writeGrowthJourneyFocusStage(storage, inherited);
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {string | null}
 */
export function readGrowthJourneyFocusStage(storage) {
  migrateLegacyFocusStageIfNeeded(storage);
  const raw = readRawFocusStageKey(storage);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    const cleaned = sanitizeGrowthJourneyFocusStageValue(parsed);
    return cleaned ? cleaned.focusStage : null;
  } catch {
    return normalizeFocusStage(raw);
  }
}

/**
 * @param {unknown} value
 * @returns {value is number}
 */
function isFinitePositiveIntegerMs(value) {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value > 0
  );
}

/**
 * @param {{ updatedAt?: unknown, now?: unknown } | null | undefined} options
 * @returns {number}
 */
function resolveGrowthJourneyFocusStageUpdatedAt(options) {
  if (options && typeof options === 'object') {
    if (isFinitePositiveIntegerMs(options.updatedAt)) return options.updatedAt;
    if (isFinitePositiveIntegerMs(options.now)) return options.now;
  }
  const now = Math.trunc(Date.now());
  return now > 0 ? now : 1;
}

/**
 * Writes any of the five stages, or explicit `null` (unselected). Does not
 * raise from minutes and does not enforce a floor. Stores optional
 * `updatedAt` (finite positive integer UTC ms) so cloud merge can prefer
 * the newer choice. The third argument is optional; two-arg callers stay
 * compatible.
 * @param {Storage | null | undefined} storage
 * @param {unknown} stage
 * @param {{ updatedAt?: unknown, now?: unknown }} [options]
 * @returns {string | null}
 */
export function writeGrowthJourneyFocusStage(storage, stage, options) {
  if (!storage?.setItem) return null;
  const explicitNull = stage == null;
  const id = explicitNull ? null : normalizeFocusStage(stage);
  if (!explicitNull && !id) return null;
  const updatedAt = resolveGrowthJourneyFocusStageUpdatedAt(options);
  try {
    storage.setItem(
      GROWTH_JOURNEY_FOCUS_STAGE_KEY,
      JSON.stringify({ focusStage: id, updatedAt })
    );
    return id;
  } catch {
    return null;
  }
}
