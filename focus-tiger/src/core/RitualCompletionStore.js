/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Advanced RitualFlow completion log (independent of MicroRitual / Focus / journey).
 * MilestoneGlowStore-style: local only-add records; no Reflection handoff.
 */

import { isRitualId } from './RitualFlow.js';

export const RITUAL_COMPLETION_STORAGE_KEY =
  'focus-tiger.ritual-completions.v1';

/** Keep a short trail; older entries drop off the front. */
export const RITUAL_COMPLETION_MAX_ENTRIES = 40;

/**
 * @typedef {{
 *   ritualId: string,
 *   at: string,
 *   selections: Record<string, string>
 * }} RitualCompletionEntry
 *
 * @typedef {{ entries: RitualCompletionEntry[] }} RitualCompletionState
 */

function getDefaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

const ISO_DATE_PREFIX_RE = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/;

/**
 * Date.parse('2026-02-30T...') rolls over to March 2 instead of failing, so a
 * corrupted completion stamped with an impossible calendar day would be counted
 * in that week's research totals and occupy the short trail. Only ISO-shaped
 * prefixes are checked; other non-empty strings (kept by contract) are untouched.
 * @param {string} at
 * @returns {boolean}
 */
function hasImpossibleIsoCalendarDay(at) {
  const m = ISO_DATE_PREFIX_RE.exec(at);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return true;
  const dt = new Date(0);
  dt.setFullYear(year, month - 1, day);
  return !(
    dt.getFullYear() === year &&
    dt.getMonth() === month - 1 &&
    dt.getDate() === day
  );
}

/**
 * @param {unknown} raw
 * @returns {RitualCompletionState}
 */
export function normalizeRitualCompletionState(raw) {
  if (!raw || typeof raw !== 'object') return { entries: [] };
  const o = /** @type {Record<string, unknown>} */ (raw);
  const list = Array.isArray(o.entries) ? o.entries : [];
  /** @type {RitualCompletionEntry[]} */
  const entries = [];
  for (const row of list) {
    if (!row || typeof row !== 'object') continue;
    const r = /** @type {Record<string, unknown>} */ (row);
    const ritualId = typeof r.ritualId === 'string' ? r.ritualId : '';
    if (!isRitualId(ritualId)) continue;
    const at = typeof r.at === 'string' && r.at ? r.at : '';
    if (at && hasImpossibleIsoCalendarDay(at)) continue;
    const selections =
      r.selections &&
      typeof r.selections === 'object' &&
      !Array.isArray(r.selections)
        ? Object.fromEntries(
            Object.entries(
              /** @type {Record<string, unknown>} */ (r.selections)
            ).filter(([, v]) => typeof v === 'string')
          )
        : {};
    entries.push({ ritualId, at, selections });
  }
  return { entries };
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} [storageKey]
 * @returns {RitualCompletionState}
 */
export function readRitualCompletionState(
  storage,
  storageKey = RITUAL_COMPLETION_STORAGE_KEY
) {
  if (!storage) return normalizeRitualCompletionState(null);
  try {
    const raw = storage.getItem(storageKey);
    if (!raw) return normalizeRitualCompletionState(null);
    return normalizeRitualCompletionState(JSON.parse(raw));
  } catch {
    return normalizeRitualCompletionState(null);
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {RitualCompletionState} state
 * @param {string} [storageKey]
 */
export function writeRitualCompletionState(
  storage,
  state,
  storageKey = RITUAL_COMPLETION_STORAGE_KEY
) {
  if (!storage) return false;
  try {
    const n = normalizeRitualCompletionState(state);
    storage.setItem(storageKey, JSON.stringify({ entries: n.entries }));
    return true;
  } catch {
    return false;
  }
}

export class RitualCompletionStore {
  /**
   * @param {{
   *   storage?: Storage | null,
   *   storageKey?: string,
   *   now?: () => Date,
   *   maxEntries?: number
   * }} [opts]
   */
  constructor(opts = {}) {
    this.storage =
      opts.storage === undefined ? getDefaultStorage() : opts.storage;
    this.storageKey = opts.storageKey ?? RITUAL_COMPLETION_STORAGE_KEY;
    this.now = opts.now ?? (() => new Date());
    this.maxEntries = opts.maxEntries ?? RITUAL_COMPLETION_MAX_ENTRIES;
    /** @type {RitualCompletionState} */
    this._memoryState = { entries: [] };
    /** @type {boolean} */
    this._persistDirty = false;
  }

  /** Re-read persisted state (e.g. after practice backup import). */
  reloadFromStorage() {
    this._persistDirty = false;
    this._read();
  }

  /** @returns {RitualCompletionEntry[]} */
  getEntries() {
    return this._read().entries.slice();
  }

  /**
   * @param {string} ritualId
   * @returns {RitualCompletionEntry[]}
   */
  getEntriesFor(ritualId) {
    return this.getEntries().filter((e) => e.ritualId === ritualId);
  }

  /**
   * @param {string} ritualId
   * @param {{
   *   selections?: Record<string, string>,
   *   at?: string
   * }} [meta]
   * @returns {RitualCompletionEntry | null}
   */
  recordCompletion(ritualId, meta = {}) {
    if (!isRitualId(ritualId)) return null;
    const entry = {
      ritualId,
      // Only non-empty strings survive normalize; anything else falls back to now
      // instead of being persisted as an empty timestamp.
      at:
        typeof meta.at === 'string' &&
        meta.at &&
        !hasImpossibleIsoCalendarDay(meta.at)
          ? meta.at
          : this.now().toISOString(),
      selections:
        meta.selections &&
        typeof meta.selections === 'object' &&
        !Array.isArray(meta.selections)
          ? { ...meta.selections }
          : {}
    };
    const prev = this._read().entries.slice();
    prev.push(entry);
    const trimmed =
      prev.length > this.maxEntries
        ? prev.slice(prev.length - this.maxEntries)
        : prev;
    this._write({ entries: trimmed });
    return entry;
  }

  _read() {
    if (!this.storage || this._persistDirty) return this._memoryState;
    try {
      const raw = this.storage.getItem(this.storageKey);
      // A throwing getItem (blocked storage) or unparsable JSON must keep the
      // in-memory trail instead of replacing it with an empty state.
      if (!raw) {
        this._memoryState = normalizeRitualCompletionState(null);
      } else {
        const parsed = JSON.parse(raw);
        // Valid JSON of the wrong shape (array / string / null) is corruption
        // too; keep the in-memory trail rather than wiping it.
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          this._memoryState = normalizeRitualCompletionState(parsed);
        }
      }
    } catch {
      /* keep memory */
    }
    return this._memoryState;
  }

  /** @param {RitualCompletionState} state */
  _write(state) {
    this._memoryState = normalizeRitualCompletionState(state);
    const ok = writeRitualCompletionState(
      this.storage,
      this._memoryState,
      this.storageKey
    );
    this._persistDirty = !ok;
  }
}
