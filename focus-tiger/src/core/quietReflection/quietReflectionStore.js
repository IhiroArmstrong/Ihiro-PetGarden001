/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T136-K1a — pure local storage for the user's own Quiet Reflection notes.
 *
 * Per ISO week key the user may keep:
 * - one-line reflection (一句话回顾)
 * - non-scoring awareness chips (觉察轻选, no good / bad value)
 * - a note to next week's self (留给下周自己的一句话)
 *
 * No streaks, no scores, no reminders. Corrupt JSON degrades to an empty state.
 * The key is registered in localStateKeys.js (DEV reset whitelist) and
 * localBackupStorageRegistry.js (reset-only, not practice-backup export).
 */

import { quietReflectionWeekKey, resolveQuietReflectionNow } from './quietReflectionWeek.js';
import { QUIET_REFLECTION_STORAGE_KEY } from '../localStateKeys.js';

export { QUIET_REFLECTION_STORAGE_KEY };
export const QUIET_REFLECTION_LINE_MAX_CHARS = 120;
export const QUIET_REFLECTION_MAX_WEEKS = 26;

/** Closed set of awareness chips. Order is display order; none carries a score. */
export const QUIET_REFLECTION_AWARENESS_CHIPS = Object.freeze([
  'settled',
  'restless',
  'clearer',
  'tired',
  'grateful',
  'unsure'
]);

const CHIP_SET = new Set(QUIET_REFLECTION_AWARENESS_CHIPS);
const WEEK_KEY_RE = /^\d{4}-W\d{2}$/;

function resolveStorage(storage) {
  if (storage && typeof storage.getItem === 'function') return storage;
  if (storage === null) return null;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Trim, collapse whitespace and cap a user line. Non-strings become ''.
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeQuietReflectionLine(value) {
  if (typeof value !== 'string') return '';
  const text = value.replace(/\s+/g, ' ').trim();
  return Array.from(text).slice(0, QUIET_REFLECTION_LINE_MAX_CHARS).join('');
}

/**
 * Keep only known chips, de-duplicated, in canonical order.
 * @param {unknown} value
 * @returns {string[]}
 */
export function normalizeQuietReflectionChips(value) {
  if (!Array.isArray(value)) return [];
  const picked = new Set(value.filter((c) => typeof c === 'string' && CHIP_SET.has(c)));
  return QUIET_REFLECTION_AWARENESS_CHIPS.filter((c) => picked.has(c));
}

function normalizeWeekRecord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const rec = {
    reflection: normalizeQuietReflectionLine(raw.reflection),
    noteToNextWeek: normalizeQuietReflectionLine(raw.noteToNextWeek),
    chips: normalizeQuietReflectionChips(raw.chips),
    endedWithoutWriting: raw.endedWithoutWriting === true,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : ''
  };
  return rec;
}

/**
 * @param {unknown} raw
 * @returns {{ version: 1, weeks: Record<string, ReturnType<typeof normalizeWeekRecord>> }}
 */
export function normalizeQuietReflectionState(raw) {
  const weeks = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const src = raw.weeks;
    if (src && typeof src === 'object' && !Array.isArray(src)) {
      for (const [key, value] of Object.entries(src)) {
        if (!WEEK_KEY_RE.test(key)) continue;
        const rec = normalizeWeekRecord(value);
        if (rec) weeks[key] = rec;
      }
    }
  }
  const state = { version: 1, weeks };
  // T136-K2: the single user-confirmed polished line, kept inside this same key.
  const share = normalizeQuietReflectionCompanionShare(
    raw && typeof raw === 'object' && !Array.isArray(raw) ? raw.companionShare : null
  );
  if (share) state.companionShare = share;
  return state;
}

/**
 * @param {Storage | null | undefined} [storage]
 */
export function readQuietReflectionState(storage) {
  const store = resolveStorage(storage);
  if (!store) return normalizeQuietReflectionState(null);
  try {
    const raw = store.getItem(QUIET_REFLECTION_STORAGE_KEY);
    if (!raw) return normalizeQuietReflectionState(null);
    return normalizeQuietReflectionState(JSON.parse(raw));
  } catch {
    return normalizeQuietReflectionState(null);
  }
}

function emptyWeekRecord() {
  return { reflection: '', noteToNextWeek: '', chips: [], endedWithoutWriting: false, updatedAt: '' };
}

/**
 * The saved record for a week (defaults to the week of `now`). Never throws.
 * @param {Storage | null | undefined} storage
 * @param {{ now?: Date | number | string, weekKey?: string }} [opts]
 */
export function readQuietReflectionWeek(storage, opts = {}) {
  const weekKey =
    typeof opts.weekKey === 'string' && WEEK_KEY_RE.test(opts.weekKey)
      ? opts.weekKey
      : quietReflectionWeekKey(resolveQuietReflectionNow(opts.now));
  const state = readQuietReflectionState(storage);
  const rec = Object.hasOwn(state.weeks, weekKey) ? state.weeks[weekKey] : null;
  return { weekKey, ...(rec || emptyWeekRecord()) };
}

function writeState(storage, state) {
  const store = resolveStorage(storage);
  if (!store || typeof store.setItem !== 'function') return false;
  try {
    const keys = Object.keys(state.weeks).sort();
    while (keys.length > QUIET_REFLECTION_MAX_WEEKS) {
      delete state.weeks[keys.shift()];
    }
    store.setItem(QUIET_REFLECTION_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/**
 * Save what the user chose to write for this week. Fields left `undefined`
 * keep their previous value. Saving clears an earlier "ended without writing".
 * @param {Storage | null | undefined} storage
 * @param {{ reflection?: unknown, noteToNextWeek?: unknown, chips?: unknown }} input
 * @param {{ now?: Date | number | string, weekKey?: string }} [opts]
 * @returns {{ ok: boolean, weekKey: string, record: object }}
 */
export function saveQuietReflectionWeek(storage, input = {}, opts = {}) {
  const prev = readQuietReflectionWeek(storage, opts);
  const src = input && typeof input === 'object' ? input : {};
  const now = resolveQuietReflectionNow(opts.now);
  const record = {
    reflection:
      src.reflection === undefined ? prev.reflection : normalizeQuietReflectionLine(src.reflection),
    noteToNextWeek:
      src.noteToNextWeek === undefined
        ? prev.noteToNextWeek
        : normalizeQuietReflectionLine(src.noteToNextWeek),
    chips: src.chips === undefined ? prev.chips : normalizeQuietReflectionChips(src.chips),
    endedWithoutWriting: false,
    updatedAt: now.toISOString()
  };
  const state = readQuietReflectionState(storage);
  state.weeks[prev.weekKey] = record;
  const ok = writeState(storage, state);
  return { ok, weekKey: prev.weekKey, record };
}

/**
 * "End without writing anything": keeps any earlier saved words untouched and
 * only remembers that the user chose to close quietly.
 * @param {Storage | null | undefined} storage
 * @param {{ now?: Date | number | string, weekKey?: string }} [opts]
 */
export function markQuietReflectionEndedWithoutWriting(storage, opts = {}) {
  const prev = readQuietReflectionWeek(storage, opts);
  const now = resolveQuietReflectionNow(opts.now);
  const record = {
    reflection: prev.reflection,
    noteToNextWeek: prev.noteToNextWeek,
    chips: prev.chips,
    endedWithoutWriting: true,
    updatedAt: now.toISOString()
  };
  const state = readQuietReflectionState(storage);
  state.weeks[prev.weekKey] = record;
  const ok = writeState(storage, state);
  return { ok, weekKey: prev.weekKey, record };
}

/**
 * T136-K2 — optional companion-share record stored inside the same
 * `focus-tiger.quiet-reflection.v1` payload (no new storage key).
 * Only a line the user explicitly confirmed is kept; `shareWithCompanion`
 * stays false unless the user turned the opt-in toggle on.
 * @param {unknown} raw
 * @returns {{ summary: string, confirmed: true, shareWithCompanion: boolean, weekKey: string, updatedAt: string } | null}
 */
export function normalizeQuietReflectionCompanionShare(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (raw.confirmed !== true) return null;
  const summary = normalizeQuietReflectionLine(raw.summary);
  if (!summary) return null;
  return {
    summary,
    confirmed: true,
    shareWithCompanion: raw.shareWithCompanion === true,
    weekKey: typeof raw.weekKey === 'string' && WEEK_KEY_RE.test(raw.weekKey) ? raw.weekKey : '',
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : ''
  };
}

/**
 * The stored companion-share record, or null. Never throws.
 * @param {Storage | null | undefined} [storage]
 */
export function readQuietReflectionCompanionShare(storage) {
  const state = readQuietReflectionState(storage);
  return state.companionShare ? { ...state.companionShare } : null;
}

/**
 * The single line the user authorized for Yin's recent companion background,
 * or '' when nothing was confirmed or the opt-in toggle is off.
 * @param {Storage | null | undefined} [storage]
 * @returns {string}
 */
export function readAuthorizedQuietReflectionSummary(storage) {
  const share = readQuietReflectionCompanionShare(storage);
  if (!share || share.confirmed !== true || share.shareWithCompanion !== true) return '';
  return share.summary;
}

/**
 * Second-confirmation save of a polished reflection draft. Writes the polished
 * line as this week's reflection and records the companion-share choice in the
 * same payload. Call only after the user clicks "Confirm & save".
 * @param {Storage | null | undefined} storage
 * @param {{ text?: unknown, shareWithCompanion?: boolean }} input
 * @param {{ now?: Date | number | string, weekKey?: string }} [opts]
 */
export function confirmQuietReflectionPolishedLine(storage, input = {}, opts = {}) {
  const src = input && typeof input === 'object' ? input : {};
  const text = normalizeQuietReflectionLine(src.text);
  const prev = readQuietReflectionWeek(storage, opts);
  if (!text) return { ok: false, reason: 'empty', weekKey: prev.weekKey, record: null };
  const now = resolveQuietReflectionNow(opts.now);
  const record = {
    reflection: text,
    noteToNextWeek: prev.noteToNextWeek,
    chips: prev.chips,
    endedWithoutWriting: false,
    updatedAt: now.toISOString()
  };
  const state = readQuietReflectionState(storage);
  state.weeks[prev.weekKey] = record;
  state.companionShare = {
    summary: text,
    confirmed: true,
    shareWithCompanion: src.shareWithCompanion === true,
    weekKey: prev.weekKey,
    updatedAt: now.toISOString()
  };
  const ok = writeState(storage, state);
  return { ok, weekKey: prev.weekKey, record, companionShare: { ...state.companionShare } };
}

/**
 * Turn the companion-share opt-in off (keeps the confirmed line locally).
 * @param {Storage | null | undefined} storage
 */
export function clearQuietReflectionCompanionShare(storage) {
  const state = readQuietReflectionState(storage);
  if (!state.companionShare) return { ok: true, companionShare: null };
  state.companionShare = { ...state.companionShare, shareWithCompanion: false };
  const ok = writeState(storage, state);
  return { ok, companionShare: { ...state.companionShare } };
}
