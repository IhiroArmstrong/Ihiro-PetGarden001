/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Lifetime practice minutes for the lotus pond. Only-add.
 *
 * MUST NOT reuse PracticeDaysStore / mustard-seal `lifetimeMinutes`
 * (those roll off a 90-day window). This key is an independent counter.
 *
 * scoreFormula.v3: `scoreEligibleLifetimeMinutes` accrues with a per-calendar-day
 * soft cap; raw `lifetimeMinutes` stays uncapped (blooms / presentation).
 */

import {
  bloomCountForMinutes,
  crystallizedRingCount,
  crystallizedRingProgress,
  newBloomIndices
} from './lotusPondMath.js';
import {
  DAILY_SCORE_CAP_MINUTES,
  resolveScoreEligibleIncrement
} from './scoreDailyCap.js';
import { getLocalDateKey } from '../utils/localDate.js';

export const LOTUS_POND_STORAGE_KEY = 'focus-tiger.lotus-pond.v1';

function getDefaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {unknown} raw
 * @returns {number}
 */
export function parseLotusPondLifetimeMinutes(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return raw;
  }
  if (raw && typeof raw === 'object' && 'lifetimeMinutes' in raw) {
    const n = Number(/** @type {{ lifetimeMinutes?: unknown }} */ (raw).lifetimeMinutes);
    if (Number.isFinite(n) && n >= 0) return n;
  }
  return 0;
}

/**
 * @param {unknown} raw
 * @returns {{
 *   lifetimeMinutes: number,
 *   scoreEligibleLifetimeMinutes: number,
 *   scoreCapDayKey: string | null,
 *   scoreCapDayEligibleMinutes: number
 * }}
 */
export function normalizeLotusPondState(raw) {
  const lifetimeMinutes = parseLotusPondLifetimeMinutes(raw);
  let scoreEligibleLifetimeMinutes = lifetimeMinutes;
  if (raw && typeof raw === 'object' && 'scoreEligibleLifetimeMinutes' in raw) {
    const n = Number(
      /** @type {{ scoreEligibleLifetimeMinutes?: unknown }} */ (raw)
        .scoreEligibleLifetimeMinutes
    );
    if (Number.isFinite(n) && n >= 0) {
      scoreEligibleLifetimeMinutes = n;
    }
  }
  // Score-eligible minutes are a capped subset of lifetime minutes, so a
  // corrupted value above the lifetime total would inflate the practice score.
  if (scoreEligibleLifetimeMinutes > lifetimeMinutes) {
    scoreEligibleLifetimeMinutes = lifetimeMinutes;
  }
  const scoreCapDayKey =
    raw &&
    typeof raw === 'object' &&
    typeof /** @type {{ scoreCapDayKey?: unknown }} */ (raw).scoreCapDayKey ===
      'string'
      ? /** @type {{ scoreCapDayKey: string }} */ (raw).scoreCapDayKey
      : null;
  let scoreCapDayEligibleMinutes = 0;
  if (raw && typeof raw === 'object' && 'scoreCapDayEligibleMinutes' in raw) {
    const n = Number(
      /** @type {{ scoreCapDayEligibleMinutes?: unknown }} */ (raw)
        .scoreCapDayEligibleMinutes
    );
    if (Number.isFinite(n) && n >= 0) {
      scoreCapDayEligibleMinutes = Math.min(n, DAILY_SCORE_CAP_MINUTES);
    }
  }
  return {
    lifetimeMinutes,
    scoreEligibleLifetimeMinutes,
    scoreCapDayKey,
    scoreCapDayEligibleMinutes
  };
}

export class LotusPondStore {
  /**
   * @param {{ storage?: Storage | null, storageKey?: string, now?: () => Date }} [opts]
   */
  constructor(opts = {}) {
    this.storage =
      opts.storage === undefined ? getDefaultStorage() : opts.storage;
    this.storageKey = opts.storageKey ?? LOTUS_POND_STORAGE_KEY;
    this._now = opts.now ?? (() => new Date());
    /** @type {ReturnType<typeof normalizeLotusPondState>} */
    this._memoryState = normalizeLotusPondState(null);
    this._persistDirty = false;
    this._read();
  }

  /** @returns {number} */
  /** Re-read persisted state (e.g. after practice backup import). */
  reloadFromStorage() {
    this._persistDirty = false;
    this._read();
  }

  getLifetimeMinutes() {
    return this._read().lifetimeMinutes;
  }

  /** @returns {number} */
  getScoreEligibleLifetimeMinutes() {
    return this._read().scoreEligibleLifetimeMinutes;
  }

  /** @returns {number} */
  getVisibleBloomCount() {
    return bloomCountForMinutes(this.getLifetimeMinutes());
  }

  /**
   * Slice B (T123) read-only: crystallized gold rings derived from lifetime
   * minutes. Nothing extra is persisted in the lotus-pond.v1 key.
   * @returns {number}
   */
  getCrystallizedRingCount() {
    return crystallizedRingCount(this.getLifetimeMinutes());
  }

  /**
   * Slice B (T123) read-only progress toward the next crystallized ring.
   * @returns {ReturnType<typeof crystallizedRingProgress>}
   */
  getCrystallizedRingProgress() {
    return crystallizedRingProgress(this.getLifetimeMinutes());
  }

  /**
   * Slice B (T123) read-only derived snapshot for a future Where you are
   * mount. Data only — callers must not draw placeholder rings before the
   * real lotus-crystal-ring.png ships.
   * @returns {{
   *   crystalRings: number,
   *   crystallizedRingCount: number,
   *   crystallizedRingProgress: ReturnType<typeof crystallizedRingProgress>
   * }}
   */
  getCrystalRingsSnapshot() {
    const progress = this.getCrystallizedRingProgress();
    return {
      crystalRings: progress.ringCount,
      crystallizedRingCount: progress.ringCount,
      crystallizedRingProgress: progress
    };
  }

  /**
   * Only-add. Non-positive deltas are no-ops.
   * @param {number} durationMinutes
   * @returns {{
   *   previousMinutes: number,
   *   nextMinutes: number,
   *   previousBloomCount: number,
   *   nextBloomCount: number,
   *   newBloomIndices: number[]
   * }}
   */
  addMinutes(durationMinutes) {
    const state = this._read();
    const previousMinutes = state.lifetimeMinutes;
    const delta = Number(durationMinutes);
    const add = Number.isFinite(delta) && delta > 0 ? delta : 0;
    if (add <= 0) {
      const previousBloomCount = bloomCountForMinutes(previousMinutes);
      return {
        previousMinutes,
        nextMinutes: previousMinutes,
        previousBloomCount,
        nextBloomCount: previousBloomCount,
        newBloomIndices: []
      };
    }

    const dateKey = getLocalDateKey(this._now());
    let scoreCapDayKey = state.scoreCapDayKey;
    let scoreCapDayEligibleMinutes = state.scoreCapDayEligibleMinutes;
    if (scoreCapDayKey !== dateKey) {
      scoreCapDayKey = dateKey;
      scoreCapDayEligibleMinutes = 0;
    }

    const { eligibleAdd, overflow } = resolveScoreEligibleIncrement(
      scoreCapDayEligibleMinutes,
      add
    );
    if (overflow > 0) {
      console.info(
        `[focus-tiger] lotus score daily cap: ${overflow} min over ${DAILY_SCORE_CAP_MINUTES}/day not counted toward practice score (lifetime minutes still accrue).`
      );
    }

    // Guard overflow: Infinity would serialize as null and wipe the pond on reload.
    const summedMinutes = previousMinutes + add;
    const nextMinutes = Number.isFinite(summedMinutes)
      ? summedMinutes
      : previousMinutes;
    const summedScoreEligible =
      state.scoreEligibleLifetimeMinutes + eligibleAdd;
    const nextScoreEligible = Number.isFinite(summedScoreEligible)
      ? summedScoreEligible
      : state.scoreEligibleLifetimeMinutes;
    this._write({
      lifetimeMinutes: nextMinutes,
      scoreEligibleLifetimeMinutes: nextScoreEligible,
      scoreCapDayKey,
      scoreCapDayEligibleMinutes: scoreCapDayEligibleMinutes + eligibleAdd
    });

    const previousBloomCount = bloomCountForMinutes(previousMinutes);
    const nextBloomCount = bloomCountForMinutes(nextMinutes);
    return {
      previousMinutes,
      nextMinutes,
      previousBloomCount,
      nextBloomCount,
      newBloomIndices: newBloomIndices(previousBloomCount, nextBloomCount)
    };
  }

  /**
   * QA / tests only — may set any non-negative total (including 0).
   * Grandfathers score-eligible minutes to the same total.
   * @param {number} minutes
   */
  replaceLifetimeMinutes(minutes) {
    const n = Number(minutes);
    const next = Number.isFinite(n) && n >= 0 ? n : 0;
    this._write({
      lifetimeMinutes: next,
      scoreEligibleLifetimeMinutes: next,
      scoreCapDayKey: null,
      scoreCapDayEligibleMinutes: 0
    });
  }

  _read() {
    if (!this.storage || this._persistDirty) return this._memoryState;
    try {
      const raw = this.storage.getItem(this.storageKey);
      if (raw === null || raw === undefined) {
        this._memoryState = normalizeLotusPondState(null);
        return this._memoryState;
      }
      const parsed = JSON.parse(raw);
      if (
        parsed === null ||
        Array.isArray(parsed) ||
        (typeof parsed !== 'object' && typeof parsed !== 'number')
      ) {
        return this._memoryState;
      }
      this._memoryState = normalizeLotusPondState(parsed);
    } catch {
      // keep memory
    }
    return this._memoryState;
  }

  /** @param {ReturnType<typeof normalizeLotusPondState>} state */
  _write(state) {
    this._memoryState = {
      lifetimeMinutes: state.lifetimeMinutes,
      scoreEligibleLifetimeMinutes: state.scoreEligibleLifetimeMinutes,
      scoreCapDayKey: state.scoreCapDayKey,
      scoreCapDayEligibleMinutes: state.scoreCapDayEligibleMinutes
    };
    if (!this.storage) return;
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(this._memoryState));
      this._persistDirty = false;
    } catch {
      this._persistDirty = true;
    }
  }
}
