/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T167-K1 · Companion Rhythm (purely local, zero-pressure practice rhythm).
 *
 * Records completed practice time-of-day windows and durations locally.
 * When the current local time matches the user's most frequent window,
 * offers a single gentle suggestion line that can be dismissed in one click.
 * Strictly no scores, no streaks, no nagging.
 */

import { getLocalDateKey } from '../../utils/localDate.js';
import { DAILY_COMPLETION_STORAGE_KEY } from '../DailyCompletionStore.js';
import { TRAY_TODAY_SAT_CHANGED_EVENT } from '../trayTodaySatPolicy.js';

export const COMPANION_RHYTHM_STORAGE_KEY = 'focus-tiger.companion-rhythm.v1';
export const COMPANION_RHYTHM_MIN_SESSIONS = 2;
export const COMPANION_RHYTHM_MAX_ENTRIES = 60;

/** @typedef {'morning' | 'midday' | 'afternoon' | 'evening' | 'night'} RhythmWindow */

/**
 * @typedef {{
 *   completedAt: number,
 *   window: RhythmWindow,
 *   durationMinutes: number
 * }} CompanionRhythmEntry
 *
 * @typedef {{
 *   entries: CompanionRhythmEntry[],
 *   dismissedWindowKey: string | null
 * }} CompanionRhythmState
 */

/**
 * Map a local Date to one of five gentle time-of-day windows.
 * @param {Date} date
 * @returns {RhythmWindow}
 */
export function resolveRhythmWindow(date) {
  const hour = date instanceof Date && !Number.isNaN(date.getTime())
    ? date.getHours()
    : new Date().getHours();
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 14) return 'midday';
  if (hour >= 14 && hour < 18) return 'afternoon';
  if (hour >= 18 && hour < 22) return 'evening';
  return 'night';
}

function getDefaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {unknown} value
 * @returns {number | null}
 */
function normalizeDurationMinutes(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.max(1, Math.min(180, n));
}

/**
 * @param {CompanionRhythmEntry[]} entries
 * @returns {number}
 */
function computePreferredMinutes(entries) {
  if (!entries.length) return 5;
  const counts = new Map();
  let bestMinutes = entries[entries.length - 1].durationMinutes;
  let bestCount = 0;
  for (const entry of entries) {
    const mins = entry.durationMinutes;
    const next = (counts.get(mins) || 0) + 1;
    counts.set(mins, next);
    if (next > bestCount || (next === bestCount && mins === entries[entries.length - 1].durationMinutes)) {
      bestCount = next;
      bestMinutes = mins;
    }
  }
  return bestMinutes;
}

export class CompanionRhythmStore {
  /**
   * @param {{
   *   storage?: Storage | null,
   *   storageKey?: string,
   *   now?: () => Date
   * }} [options]
   */
  constructor({
    storage = getDefaultStorage(),
    storageKey = COMPANION_RHYTHM_STORAGE_KEY,
    now = () => new Date()
  } = {}) {
    this.storage = storage;
    this.storageKey = storageKey;
    this.now = now;
    /** @type {CompanionRhythmState} */
    this._memoryState = { entries: [], dismissedWindowKey: null };
  }

  /**
   * Record one completed practice session purely locally.
   * Deduplicates by completedAt timestamp.
   * @param {{ completedAt?: number, durationMinutes: number }} session
   * @returns {CompanionRhythmEntry | null}
   */
  recordPractice(session) {
    if (!session || typeof session !== 'object') return null;
    const durationMinutes = normalizeDurationMinutes(session.durationMinutes);
    if (durationMinutes == null) return null;
    const completedAt = Number.isFinite(Number(session.completedAt))
      ? Number(session.completedAt)
      : this.now().getTime();
    const state = this._readState();
    if (state.entries.some((e) => e.completedAt === completedAt)) {
      return state.entries.find((e) => e.completedAt === completedAt) || null;
    }
    const entry = {
      completedAt,
      window: resolveRhythmWindow(new Date(completedAt)),
      durationMinutes
    };
    const nextEntries = [...state.entries, entry].slice(-COMPANION_RHYTHM_MAX_ENTRIES);
    this._writeState({ ...state, entries: nextEntries });
    return entry;
  }

  /**
   * Sync any newly completed sessions from DailyCompletionStore's local key.
   * @returns {number} number of newly recorded sessions
   */
  syncFromDailyCompletions() {
    if (!this.storage) return 0;
    let added = 0;
    try {
      const raw = this.storage.getItem(DAILY_COMPLETION_STORAGE_KEY);
      if (!raw) return 0;
      const parsed = JSON.parse(raw);
      const sessions = Array.isArray(parsed?.sessions) ? parsed.sessions : [];
      const existing = new Set(this._readState().entries.map((e) => e.completedAt));
      for (const s of sessions) {
        if (!s || !Number.isFinite(s.completedAt) || existing.has(s.completedAt)) continue;
        if (this.recordPractice({ completedAt: s.completedAt, durationMinutes: s.durationMinutes })) {
          existing.add(s.completedAt);
          added += 1;
        }
      }
    } catch {
      /* ignore corrupt or unavailable storage */
    }
    return added;
  }

  /**
   * Return a gentle 1-line suggestion only when the current local time matches
   * the user's most frequent practice window and it has not been dismissed.
   * @param {Date} [at]
   * @returns {{ window: RhythmWindow, durationMinutes: number, dateKey: string, windowKey: string } | null}
   */
  getSuggestion(at = this.now()) {
    const state = this._readState();
    if (state.entries.length < COMPANION_RHYTHM_MIN_SESSIONS) return null;

    const byWindow = new Map();
    for (const entry of state.entries) {
      const list = byWindow.get(entry.window) || [];
      list.push(entry);
      byWindow.set(entry.window, list);
    }

    /** @type {RhythmWindow | null} */
    let topWindow = null;
    let topCount = 0;
    let topLatest = -1;
    for (const [win, list] of byWindow.entries()) {
      const latest = list[list.length - 1]?.completedAt ?? -1;
      if (list.length > topCount || (list.length === topCount && latest > topLatest)) {
        topWindow = win;
        topCount = list.length;
        topLatest = latest;
      }
    }

    if (!topWindow || topCount < COMPANION_RHYTHM_MIN_SESSIONS) return null;

    const currentWindow = resolveRhythmWindow(at);
    if (currentWindow !== topWindow) return null;

    const dateKey = getLocalDateKey(at);
    const windowKey = `${dateKey}:${currentWindow}`;
    if (state.dismissedWindowKey === windowKey) return null;

    const preferredMinutes = computePreferredMinutes(byWindow.get(topWindow) || []);
    return {
      window: topWindow,
      durationMinutes: preferredMinutes,
      dateKey,
      windowKey
    };
  }

  /**
   * Dismiss the suggestion for the current local date + time-of-day window.
   * @param {Date} [at]
   */
  dismissForCurrentWindow(at = this.now()) {
    const state = this._readState();
    const dateKey = getLocalDateKey(at);
    const windowKey = `${dateKey}:${resolveRhythmWindow(at)}`;
    this._writeState({ ...state, dismissedWindowKey: windowKey });
  }

  /** @returns {CompanionRhythmState} */
  getState() {
    const s = this._readState();
    return {
      entries: s.entries.map((e) => ({ ...e })),
      dismissedWindowKey: s.dismissedWindowKey
    };
  }

  _readState() {
    if (!this.storage) return this._memoryState;
    try {
      const raw = this.storage.getItem(this.storageKey);
      if (!raw) return this._memoryState;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.entries)) {
        const entries = parsed.entries
          .filter(
            (e) =>
              e &&
              Number.isFinite(e.completedAt) &&
              typeof e.window === 'string' &&
              normalizeDurationMinutes(e.durationMinutes) != null
          )
          .map((e) => ({
            completedAt: Number(e.completedAt),
            window: /** @type {RhythmWindow} */ (e.window),
            durationMinutes: /** @type {number} */ (normalizeDurationMinutes(e.durationMinutes))
          }))
          .slice(-COMPANION_RHYTHM_MAX_ENTRIES);
        this._memoryState = {
          entries,
          dismissedWindowKey:
            typeof parsed.dismissedWindowKey === 'string' ? parsed.dismissedWindowKey : null
        };
      }
    } catch {
      /* fallback to in-memory state */
    }
    return this._memoryState;
  }

  _writeState(state) {
    this._memoryState = {
      entries: state.entries.slice(-COMPANION_RHYTHM_MAX_ENTRIES),
      dismissedWindowKey: state.dismissedWindowKey ?? null
    };
    if (!this.storage) return;
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(this._memoryState));
    } catch {
      /* ignore quota errors */
    }
  }
}

/** @type {CompanionRhythmStore | null} */
let sharedStore = null;
let listenerInstalled = false;

/** @returns {CompanionRhythmStore} */
export function getSharedCompanionRhythmStore() {
  if (!sharedStore) sharedStore = new CompanionRhythmStore();
  return sharedStore;
}

/**
 * Subscribe once to DailyCompletionStore's completion broadcast so completed
 * sits update Companion Rhythm purely locally without modifying main.js.
 * @param {{ target?: EventTarget | null, store?: CompanionRhythmStore }} [options]
 * @returns {() => void}
 */
export function installCompanionRhythmListener(options = {}) {
  const store = options.store || getSharedCompanionRhythmStore();
  store.syncFromDailyCompletions();
  const target = options.target ?? (typeof globalThis !== 'undefined' ? globalThis : null);
  if (!target || typeof target.addEventListener !== 'function') {
    return () => {};
  }
  if (!options.target && listenerInstalled) {
    return () => {};
  }
  const onSatChanged = () => {
    store.syncFromDailyCompletions();
  };
  target.addEventListener(TRAY_TODAY_SAT_CHANGED_EVENT, onSatChanged);
  if (!options.target) listenerInstalled = true;
  return () => {
    target.removeEventListener?.(TRAY_TODAY_SAT_CHANGED_EVENT, onSatChanged);
    if (!options.target) listenerInstalled = false;
  };
}
