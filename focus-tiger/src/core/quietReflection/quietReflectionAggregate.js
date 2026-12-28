/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T136-K1a — read-only weekly aggregation for A Quiet Reflection.
 *
 * Reads existing local practice records without writing anything:
 * - journey log sittings (`focus-tiger.journey-log.v1`) → quiet moments this week
 * - practice days (`focus-tiger.practice-days.v1`) → fallback quiet days when the
 *   journey log holds no sitting this week
 * - ritual completions (`focus-tiger.ritual-completions.v1`) → ritual practices
 * - custom ritual library (`focus-tiger.custom-rituals.v1`, `lastUsedAt`) → personal rituals
 * - Inner Mirror weekly review, reused as-is so its crisis exclusion stays intact
 *
 * Nothing is invented: with no records the result is a calm empty state.
 * Corrupt JSON never throws.
 */

import { readJourneyLog } from '../journeyLogGate.js';
import {
  PRACTICE_DAYS_STORAGE_KEY,
  migratePracticeDaysEntries
} from '../PracticeDaysStore.js';
import { readRitualCompletionState } from '../RitualCompletionStore.js';
import { readCustomRitualLibrary } from '../customRitual/customRitualStore.js';
import { readInnerMirrorState } from '../innerMirror/innerMirrorStore.js';
import { buildInnerMirrorWeeklyReview } from '../innerMirror/innerMirrorWeeklyReview.js';
import {
  isWithinQuietReflectionWeek,
  parseQuietReflectionTimestamp,
  quietReflectionLocalDateKey,
  quietReflectionWeekEndExclusive,
  quietReflectionWeekKey,
  quietReflectionWeekStart,
  resolveQuietReflectionNow
} from './quietReflectionWeek.js';
import { readQuietReflectionWeek } from './quietReflectionStore.js';

export const QUIET_REFLECTION_PRACTICE_KINDS = Object.freeze([
  'quiet-sit',
  'ritual',
  'personal-ritual'
]);

const RITUAL_LABEL_KEYS = Object.freeze({
  morning: 'QUIET_REFLECTION_PRACTICE_RITUAL_MORNING',
  'emotional-reset': 'QUIET_REFLECTION_PRACTICE_RITUAL_EMOTIONAL_RESET',
  'work-transition': 'QUIET_REFLECTION_PRACTICE_RITUAL_WORK_TRANSITION'
});

function safe(fn, fallback) {
  try {
    const v = fn();
    return v === undefined ? fallback : v;
  } catch {
    return fallback;
  }
}

function readPracticeDays(storage) {
  if (!storage || typeof storage.getItem !== 'function') return [];
  const parsed = JSON.parse(storage.getItem(PRACTICE_DAYS_STORAGE_KEY) ?? 'null');
  if (!parsed || !Array.isArray(parsed.days)) return [];
  return migratePracticeDaysEntries(parsed.days).days;
}

/**
 * Aggregate this week's real practice records (read-only).
 *
 * @param {Storage | null | undefined} storage
 * @param {{ now?: Date | number | string, innerMirrorCopy?: object }} [opts]
 */
export function aggregateQuietReflectionWeek(storage, opts = {}) {
  const now = resolveQuietReflectionNow(opts.now);
  const weekStart = quietReflectionWeekStart(now);
  const weekEnd = quietReflectionWeekEndExclusive(weekStart);
  const weekKey = quietReflectionWeekKey(now);
  const startKey = quietReflectionLocalDateKey(weekStart);
  const endKey = quietReflectionLocalDateKey(new Date(weekEnd.getFullYear(), weekEnd.getMonth(), weekEnd.getDate() - 1));
  const inWeek = (at) => isWithinQuietReflectionWeek(at, weekStart, weekEnd);

  const journey = safe(() => readJourneyLog(storage), { entries: [] });
  const sittings = (Array.isArray(journey?.entries) ? journey.entries : []).filter((row) =>
    inWeek(parseQuietReflectionTimestamp(row?.at))
  );
  const sittingMinutes = sittings.reduce(
    (sum, row) => sum + (Number.isFinite(row.minutes) ? row.minutes : 0),
    0
  );

  const practiceDays = safe(() => readPracticeDays(storage), []).filter(
    (d) => typeof d?.date === 'string' && d.date >= startKey && d.date <= endKey
  );

  let quietCount = sittings.length;
  let quietCountSource = sittings.length > 0 ? 'journey-log' : 'none';
  if (quietCount === 0 && practiceDays.length > 0) {
    quietCount = practiceDays.length;
    quietCountSource = 'practice-days';
  }

  /** @type {Array<{ kind: string, id: string, labelKey?: string, title?: string, count: number }>} */
  const practices = [];
  if (sittings.length > 0) {
    practices.push({
      kind: 'quiet-sit',
      id: 'quiet-sit',
      labelKey: 'QUIET_REFLECTION_PRACTICE_QUIET_SIT',
      count: sittings.length
    });
  }

  const rituals = safe(() => readRitualCompletionState(storage), { entries: [] });
  const ritualCounts = new Map();
  for (const row of Array.isArray(rituals?.entries) ? rituals.entries : []) {
    if (!row || typeof row.ritualId !== 'string') continue;
    if (!inWeek(parseQuietReflectionTimestamp(row.at))) continue;
    ritualCounts.set(row.ritualId, (ritualCounts.get(row.ritualId) || 0) + 1);
  }
  for (const [ritualId, count] of ritualCounts) {
    practices.push({
      kind: 'ritual',
      id: ritualId,
      labelKey: RITUAL_LABEL_KEYS[ritualId] || 'QUIET_REFLECTION_PRACTICE_RITUAL_OTHER',
      count
    });
  }

  const library = safe(() => readCustomRitualLibrary(storage), { rituals: [] });
  for (const ritual of Array.isArray(library?.rituals) ? library.rituals : []) {
    if (!ritual || typeof ritual !== 'object') continue;
    if (!inWeek(parseQuietReflectionTimestamp(ritual.lastUsedAt))) continue;
    const ritualTitle = typeof ritual['title'] === 'string' ? ritual['title'].trim() : '';
    if (!ritualTitle) continue;
    practices.push({
      kind: 'personal-ritual',
      id: typeof ritual.id === 'string' ? ritual.id : ritualTitle,
      ritualTitle,
      count: 1
    });
  }

  // Reuse the Inner Mirror weekly review untouched (crisis rows never enter its counts).
  const innerMirrorState = safe(() => readInnerMirrorState(storage), {
    entries: [],
    themeMarks: {},
    changeMoments: []
  });
  const innerMirror = safe(
    () =>
      buildInnerMirrorWeeklyReview(innerMirrorState, {
        now,
        copy: opts.innerMirrorCopy
      }),
    { kind: 'not-enough', lines: [], ask: '', facts: { leftCount: 0, keys: [] } }
  );

  const saved = safe(() => readQuietReflectionWeek(storage, { now }), {
    weekKey,
    reflection: '',
    noteToNextWeek: '',
    chips: [],
    endedWithoutWriting: false,
    updatedAt: ''
  });

  return {
    weekKey,
    weekStart: startKey,
    weekEnd: endKey,
    quietCount,
    quietCountSource,
    sittingCount: sittings.length,
    sittingMinutes,
    practiceDayCount: practiceDays.length,
    practices,
    isEmpty: quietCount === 0 && practices.length === 0,
    innerMirror,
    saved
  };
}
