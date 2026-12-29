/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T145-K1 — read-only aggregation of the user's own written lines.
 *
 * Sources (never written by this module):
 * - Daily Noticing  — growth journal rows with source 'diary'
 * - Thought Drop    — growth journal rows with source 'thought-drop' or 'confide'
 * - Quiet Reflection — weekly reflection / note to next week / confirmed share line
 * - Inner Mirror    — left lines (user correction wins) and user-clicked change moments
 * - Clarity Moments — the user's own beforeText and afterText around a practice
 *
 * Every candidate line passes through `isInnerMirrorCrisis` from
 * innerMirrorCrisis.js. A line that hits the safety layer is dropped entirely.
 * Practice counts and minutes are never read here.
 */

import {
  GROWTH_JOURNAL_STORAGE_KEY,
  readGrowthJournalState
} from '../growthJournal/growthJournalStore.js';
import {
  QUIET_REFLECTION_STORAGE_KEY,
  readQuietReflectionState
} from '../quietReflection/quietReflectionStore.js';
import {
  INNER_MIRROR_STORAGE_KEY,
  readInnerMirrorState
} from '../innerMirror/innerMirrorStore.js';
import { isInnerMirrorCrisis } from '../innerMirror/innerMirrorCrisis.js';
import {
  CLARITY_MOMENTS_STORAGE_KEY,
  isClarityMomentCrisis,
  listClarityMoments,
  normalizeClarityMoment
} from '../clarityMoments/clarityMomentsStore.js';

export const INNER_CAPABILITY_SOURCE_KEYS = Object.freeze([
  GROWTH_JOURNAL_STORAGE_KEY,
  QUIET_REFLECTION_STORAGE_KEY,
  INNER_MIRROR_STORAGE_KEY,
  CLARITY_MOMENTS_STORAGE_KEY
]);

export const INNER_CAPABILITY_SOURCES = Object.freeze([
  'daily_noticing',
  'thought_drop',
  'quiet_reflection',
  'inner_mirror',
  'clarity_moments'
]);

const DAY_MS = 24 * 60 * 60 * 1000;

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
 * Parse a stored timestamp. Rejects impossible calendar days.
 * @param {unknown} value
 * @returns {number | null} epoch ms
 */
export function parseInnerCapabilityTime(value) {
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value.getTime() : null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  if (typeof value !== 'string' || !value.trim()) return null;
  const text = value.trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const probe = new Date(Date.UTC(y, mo - 1, d));
    if (
      probe.getUTCFullYear() !== y ||
      probe.getUTCMonth() !== mo - 1 ||
      probe.getUTCDate() !== d
    ) {
      return null;
    }
  }
  const t = Date.parse(text.length === 10 && m ? text + 'T12:00:00.000Z' : text);
  return Number.isFinite(t) ? t : null;
}

/**
 * Whole calendar days (UTC) from `earlierMs` to `laterMs`.
 * @param {number} earlierMs
 * @param {number} laterMs
 */
export function innerCapabilityDaySpan(earlierMs, laterMs) {
  const a = Math.floor(earlierMs / DAY_MS);
  const b = Math.floor(laterMs / DAY_MS);
  return b - a;
}

/**
 * Monday (UTC noon) of an ISO week key, used only when a Quiet Reflection
 * week has no `updatedAt`.
 * @param {string} weekKey
 * @returns {string}
 */
function isoWeekMondayIso(weekKey) {
  const m = /^(\d{4})-W(\d{2})$/.exec(weekKey);
  if (!m) return '';
  const year = Number(m[1]);
  const week = Number(m[2]);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const dow = jan4.getUTCDay() || 7;
  const monday = Date.UTC(year, 0, 4 - dow + 1 + (week - 1) * 7, 12);
  return new Date(monday).toISOString();
}

/**
 * True when the existing Inner Mirror safety layer flags the line.
 * Reuses innerMirrorCrisis.js only; no second crisis word list lives here.
 * @param {unknown} text
 * @param {{ locale?: string }} [opts]
 */
export function isInnerCapabilityCrisisText(text, opts = {}) {
  const line = typeof text === 'string' ? text.trim() : '';
  if (!line) return false;
  return (
    isInnerMirrorCrisis({
      text: line,
      locale: typeof opts.locale === 'string' && opts.locale ? opts.locale : 'en'
    }) === true
  );
}

function cleanText(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

/**
 * @typedef {{ source: string, at: string, atMs: number, text: string, ref: string }} InnerCapabilityLine
 */

/**
 * Fail closed for the whole before/after pair. Reuses the Clarity store filter
 * and the shared Inner Mirror safety layer.
 * @param {any} row
 * @param {string} locale
 */
function excludeClarityMoment(row, locale) {
  try {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return true;
    if (row.crisis === true || row.isCrisis === true || row.safety === true) return true;
    if (isClarityMomentCrisis(row, locale) !== false) return true;
    for (const value of [row.beforeText, row.afterText]) {
      const text = cleanText(value);
      if (text && isInnerMirrorCrisis({ text, locale }) !== false) return true;
    }
    return false;
  } catch {
    return true;
  }
}

/**
 * Read Clarity Moments without writing. Any failure drops only this source.
 * @param {any} store
 * @param {Function} reader
 * @param {boolean} isDefault
 * @param {string} locale
 */
function collectClarityLines(store, reader, isDefault, locale) {
  /** @type {{ source: string, at: string, text: string, ref: string }[]} */
  const lines = [];
  let excluded = 0;
  try {
    if (isDefault && !store) return { lines, excluded };
    /** @type {unknown} */
    let storedRaw = null;
    const readOnly = store
      ? {
          /** @param {string} key */
          getItem(key) {
            const value = store.getItem(key);
            if (key === CLARITY_MOMENTS_STORAGE_KEY) storedRaw = value;
            return value;
          }
        }
      : null;
    const moments = reader({ storage: readOnly, locale });
    if (!Array.isArray(moments)) return { lines, excluded };

    const blockedIds = new Set();
    if (isDefault && storedRaw) {
      const parsed = JSON.parse(String(storedRaw));
      const rows = Array.isArray(parsed)
        ? parsed
        : parsed && Array.isArray(parsed.moments)
          ? parsed.moments
          : [];
      for (const entry of rows) {
        const normalized = normalizeClarityMoment(entry);
        if (!normalized) continue;
        // Also check original text, which the store may truncate on read.
        if (excludeClarityMoment(entry, locale)) {
          excluded += 1;
          if (typeof entry.id === 'string' && entry.id.trim()) {
            blockedIds.add(normalized.id);
          } else {
            // Id-less rows get a new id on each normalization; fail closed.
            return { lines: [], excluded };
          }
        }
      }
    }

    const seenIds = new Set();
    for (const moment of moments) {
      const rec = normalizeClarityMoment(moment);
      if (!rec || seenIds.has(rec.id) || blockedIds.has(rec.id)) continue;
      seenIds.add(rec.id);
      if (excludeClarityMoment(moment, locale) || excludeClarityMoment(rec, locale)) {
        excluded += 1;
        continue;
      }
      if (parseInnerCapabilityTime(rec.createdAt) == null) continue;
      for (const field of /** @type {const} */ (['beforeText', 'afterText'])) {
        const text = cleanText(rec[field]);
        if (!text) continue;
        const part = field === 'beforeText' ? '1-before' : '2-after';
        lines.push({
          source: 'clarity_moments',
          at: rec.createdAt,
          text,
          ref: `clarity-moment:${rec.id}:${part}`
        });
      }
    }
    return { lines, excluded };
  } catch {
    return { lines: [], excluded: 0 };
  }
}

/**
 * Read the stored sources without writing anything, drop crisis lines, and
 * return the user's own lines oldest first.
 *
 * `stats` (sessionCount, totalMinutes, days, streak…) may be passed by a
 * caller but is deliberately ignored: numbers never become lines.
 *
 * @param {unknown} [storage]
 * @param {{ locale?: string, readers?: { growthJournal?: Function, quietReflection?: Function, innerMirror?: Function, clarityMoments?: Function } }} [opts]
 * @returns {{ lines: InnerCapabilityLine[], excludedCrisisCount: number }}
 */
export function collectInnerCapabilityLines(storage, opts = {}) {
  const store = resolveStorage(storage);
  const readers = opts.readers && typeof opts.readers === 'object' ? opts.readers : {};
  const readJournal = readers.growthJournal || readGrowthJournalState;
  const readQuiet = readers.quietReflection || readQuietReflectionState;
  const readMirror = readers.innerMirror || readInnerMirrorState;

  /** @type {{ source: string, at: string, text: string, ref: string }[]} */
  const raw = [];

  const journal = readJournal(store) || {};
  for (const row of Array.isArray(journal.entries) ? journal.entries : []) {
    const text = cleanText(row?.text);
    const at = typeof row?.at === 'string' ? row.at : '';
    if (!text || !at) continue;
    const source = row.source === 'diary' ? 'daily_noticing' : 'thought_drop';
    raw.push({ source, at, text, ref: `growth-journal:${at}` });
  }

  const quiet = readQuiet(store) || {};
  const weeks = quiet.weeks && typeof quiet.weeks === 'object' ? quiet.weeks : {};
  for (const [weekKey, rec] of Object.entries(weeks)) {
    if (!rec || typeof rec !== 'object') continue;
    const at =
      typeof rec.updatedAt === 'string' && rec.updatedAt
        ? rec.updatedAt
        : isoWeekMondayIso(weekKey);
    if (!at) continue;
    for (const field of ['reflection', 'noteToNextWeek']) {
      const text = cleanText(rec[field]);
      if (text) raw.push({ source: 'quiet_reflection', at, text, ref: `quiet-reflection:${weekKey}:${field}` });
    }
  }
  const share = quiet.companionShare;
  if (share && share.confirmed === true) {
    const text = cleanText(share.summary);
    const at =
      typeof share.updatedAt === 'string' && share.updatedAt
        ? share.updatedAt
        : isoWeekMondayIso(String(share.weekKey || ''));
    const weekRec = weeks[share.weekKey];
    const duplicate = weekRec && cleanText(weekRec.reflection) === text;
    if (text && at && !duplicate) {
      raw.push({ source: 'quiet_reflection', at, text, ref: `quiet-reflection:${share.weekKey}:share` });
    }
  }

  const mirror = readMirror(store) || {};
  for (const row of Array.isArray(mirror.entries) ? mirror.entries : []) {
    if (!row || row.themeStatus === 'void') continue;
    const replacement = cleanText(row.replacement);
    const text = row.themeStatus === 'corrected' && replacement ? replacement : cleanText(row.text);
    const at = typeof row.at === 'string' ? row.at : '';
    if (!text || !at) continue;
    raw.push({ source: 'inner_mirror', at, text, ref: `inner-mirror:${row.id || at}` });
    if (replacement && replacement !== text && row.themeStatus !== 'corrected') {
      raw.push({ source: 'inner_mirror', at, text: replacement, ref: `inner-mirror:${row.id || at}:replacement` });
    }
  }
  for (const moment of Array.isArray(mirror.changeMoments) ? mirror.changeMoments : []) {
    const text = cleanText(moment?.text);
    const at = typeof moment?.at === 'string' ? moment.at : '';
    if (!text || !at) continue;
    raw.push({ source: 'inner_mirror', at, text, ref: `inner-mirror-moment:${moment.id || at}` });
  }

  const locale = typeof opts.locale === 'string' && opts.locale ? opts.locale : 'en';
  const customClarity = typeof readers.clarityMoments === 'function';
  const clarity = collectClarityLines(
    store,
    customClarity ? readers.clarityMoments : listClarityMoments,
    !customClarity,
    locale
  );

  let excludedCrisisCount = clarity.excluded;
  raw.push(...clarity.lines);

  /** @type {InnerCapabilityLine[]} */
  const lines = [];
  for (const row of raw) {
    const atMs = parseInnerCapabilityTime(row.at);
    if (atMs == null) continue;
    // Clarity pairs were already checked together, failing closed.
    if (row.source === 'clarity_moments') {
      lines.push({ ...row, atMs });
      continue;
    }
    if (isInnerCapabilityCrisisText(row.text, opts)) {
      excludedCrisisCount += 1;
      continue;
    }
    lines.push({ ...row, atMs });
  }
  lines.sort((a, b) => a.atMs - b.atMs || a.ref.localeCompare(b.ref));
  return { lines, excludedCrisisCount };
}
