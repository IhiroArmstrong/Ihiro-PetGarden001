/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Focus Essence wallet persistence (L1). `essenceTotal` only grows; no redeem.
 *
 * @see docs/planning/focus-essence-coin-split-audit.md
 * @see docs/task-briefs/task-focus-essence-slice1.md
 */

import { getLocalDateKey } from '../utils/localDate.js';
import {
  emptyFocusEssenceDayState,
  emptyFocusEssenceSessionState
} from './focusEssenceLedger.js';

export const FOCUS_ESSENCE_STORAGE_KEY = 'focus-tiger.focus-essence.v1';

function getDefaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function nonNegInt(n) {
  const raw = Number(n);
  if (!Number.isFinite(raw)) return 0;
  const v = Math.floor(raw);
  return v > 0 ? v : 0;
}

/** Sum that never leaves a finite non-negative integer total (overflow keeps prev). */
function addEssence(prev, points) {
  const base = nonNegInt(prev);
  const next = base + nonNegInt(points);
  return Number.isFinite(next) ? next : base;
}

/**
 * @param {string} dateKey
 */
export function emptyFocusEssenceWallet(dateKey) {
  return {
    essenceTotal: 0,
    dateKey,
    day: emptyFocusEssenceDayState(),
    session: emptyFocusEssenceSessionState()
  };
}

const DAY_COUNTER_KEYS = Object.freeze([
  'durationGranted',
  'honestyGranted',
  'ritualGranted',
  'echoGranted',
  'activeRecoverCount'
]);
const DAY_FLAG_KEYS = Object.freeze([
  'honestyMinted',
  'hadQualifyingGrant',
  'microRitualGranted'
]);
const SESSION_FLAG_KEYS = Object.freeze([
  'arriveGranted',
  'reflectGranted',
  'activeRecoverGranted'
]);

/**
 * Corrupted persisted day / session fields must not change grant decisions:
 * a string such as "false" is truthy and would read as "already minted /
 * already granted", silently withholding that day's or session's essence.
 * Counters become finite non-negative integers; flags are true only when
 * strictly true. Unknown extra keys are kept as before.
 * @template {Record<string, unknown>} T
 * @param {T} state
 * @param {readonly string[]} counterKeys
 * @param {readonly string[]} flagKeys
 * @returns {T}
 */
function sanitizeEssenceFields(state, counterKeys, flagKeys) {
  const out = /** @type {Record<string, unknown>} */ ({ ...state });
  for (const key of counterKeys) out[key] = nonNegInt(out[key]);
  for (const key of flagKeys) out[key] = out[key] === true;
  return /** @type {T} */ (out);
}

function sanitizeEssenceDay(day) {
  return sanitizeEssenceFields(
    { ...emptyFocusEssenceDayState(), ...(day && typeof day === 'object' ? day : {}) },
    DAY_COUNTER_KEYS,
    DAY_FLAG_KEYS
  );
}

function sanitizeEssenceSession(session) {
  return sanitizeEssenceFields(
    {
      ...emptyFocusEssenceSessionState(),
      ...(session && typeof session === 'object' ? session : {})
    },
    [],
    SESSION_FLAG_KEYS
  );
}

/**
 * @param {unknown} raw
 * @param {string} todayKey
 */
export function parseFocusEssenceWallet(raw, todayKey) {
  const fresh = emptyFocusEssenceWallet(todayKey);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fresh;
  const o = /** @type {Record<string, unknown>} */ (raw);
  const dateKey = typeof o.dateKey === 'string' ? o.dateKey : todayKey;
  const day =
    dateKey === todayKey && o.day && typeof o.day === 'object' && !Array.isArray(o.day)
      ? { ...emptyFocusEssenceDayState(), ...o.day }
      : emptyFocusEssenceDayState();
  const session =
    o.session && typeof o.session === 'object' && !Array.isArray(o.session)
      ? { ...emptyFocusEssenceSessionState(), ...o.session }
      : emptyFocusEssenceSessionState();
  return {
    essenceTotal: nonNegInt(o.essenceTotal),
    dateKey: todayKey,
    day: sanitizeEssenceDay(day),
    session: sanitizeEssenceSession(session)
  };
}

export class FocusEssenceStore {
  /**
   * @param {object} [opts]
   * @param {Storage | null} [opts.storage]
   * @param {() => Date} [opts.now]
   */
  constructor({ storage = getDefaultStorage(), now = () => new Date() } = {}) {
    this.storage = storage;
    this.now = now;
    this.storageKey = FOCUS_ESSENCE_STORAGE_KEY;
    /** @type {ReturnType<typeof emptyFocusEssenceWallet> | null} */
    this._memory = null;
    this._persistDirty = false;
  }

  /** @returns {ReturnType<typeof emptyFocusEssenceWallet>} */
  getSnapshot() {
    return this._read();
  }

  /** Re-read persisted state (e.g. after practice backup import). */
  reloadFromStorage() {
    this._memory = null;
    this._persistDirty = false;
    this._read();
  }

  /** @returns {number} */
  getTotal() {
    return this._read().essenceTotal;
  }

  resetSession() {
    const snap = this._read();
    this._write({
      ...snap,
      session: emptyFocusEssenceSessionState()
    });
  }

  /**
   * @param {{
   *   points?: number,
   *   nextDay?: object,
   *   nextSession?: object
   * }} grant
   */
  commitGrant(grant) {
    const snap = this._read();
    this._write({
      ...snap,
      essenceTotal: addEssence(snap.essenceTotal, grant?.points),
      day: grant?.nextDay
        ? { ...emptyFocusEssenceDayState(), ...grant.nextDay }
        : snap.day,
      session: grant?.nextSession
        ? { ...emptyFocusEssenceSessionState(), ...grant.nextSession }
        : snap.session
    });
  }

  _today() {
    return getLocalDateKey(this.now());
  }

  _read() {
    const today = this._today();
    if (this._memory && this._memory.dateKey === today) {
      return {
        ...this._memory,
        day: { ...this._memory.day },
        session: { ...this._memory.session }
      };
    }
    let parsed = this._memory
      ? parseFocusEssenceWallet(this._memory, today)
      : emptyFocusEssenceWallet(today);
    if (this.storage && !this._persistDirty) {
      try {
        const rawText = this.storage.getItem(this.storageKey);
        if (rawText !== null && rawText !== undefined) {
          const raw = JSON.parse(rawText);
          if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
            parsed = parseFocusEssenceWallet(raw, today);
          }
        }
      } catch {
        // Keep rolled-over in-memory wallet when storage is unreadable/corrupted
      }
    }
    this._memory = parsed;
    return {
      ...parsed,
      day: { ...parsed.day },
      session: { ...parsed.session }
    };
  }

  /** @param {ReturnType<typeof emptyFocusEssenceWallet>} state */
  _write(state) {
    const today = this._today();
    this._memory = {
      ...state,
      // Never persist a non-finite total (JSON.stringify would write null -> reload 0).
      essenceTotal: nonNegInt(state.essenceTotal),
      dateKey: today,
      day: sanitizeEssenceDay(state.day),
      session: sanitizeEssenceSession(state.session)
    };
    if (!this.storage) return;
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(this._memory));
      this._persistDirty = false;
    } catch {
      // ignore quota / private mode
      this._persistDirty = true;
    }
  }
}
