/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Co-practice pack 2 — bounded on-device context for the local AI companion reply.
 *
 * Reads, fresh on every call, the user's own local records:
 * - T106 on-device growth journal (Thought Drop / confide originals)
 * - T110 Daily noticing notes (journal rows with source === 'diary')
 * - T109 Inner Mirror summary (recent kept sentences, marked changes, active themes)
 * - Authorized practice goals ("What you want to practice")
 * - Your Focus stage
 * - #2606 cold-start orientation (D1–D4), as gentle background
 *
 * Armstrong 2026-12-25: local AI runs on the user's own device, so this summary
 * is fed directly — no extra consent dialog. Output is a short list of plain
 * lines with strict item and character caps; empty or unreadable storage yields
 * an empty list. Nothing here analyses, judges, or decides a stage.
 *
 * The same sanitizer runs on the renderer side (before the IPC payload leaves)
 * and on the desktop side (before the prompt is built), so a malformed or
 * oversized payload can never bloat or break the prompt.
 */

import {
  readGrowthJournalState,
  listLocalDiaryEntries
} from '../growthJournal/growthJournalStore.js';
import { readInnerMirrorState } from '../innerMirror/innerMirrorStore.js';
import { readGrowthStatePersisted } from '../growthState/growthStateStore.js';
import {
  readGrowthJourneyFocusStage,
  GROWTH_JOURNEY_STAGES
} from '../growthJourneyStage.js';
import { readAuthorizedQuietReflectionSummary } from '../quietReflection/quietReflectionStore.js';
import { isInnerMirrorCrisis } from '../innerMirror/innerMirrorCrisis.js';
import {
  getConfideSafetyGenerateLatchState,
  isConfideSafetyGenerateLatchActive
} from './confideSafetyGenerateLatch.js';

export const LOCAL_COMPANION_CONTEXT_MAX_LINES = 12;
export const LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS = 160;
export const LOCAL_COMPANION_CONTEXT_TOTAL_MAX_CHARS = 1200;
export const LOCAL_COMPANION_CONTEXT_ITEM_TEXT_MAX_CHARS = 110;

const JOURNAL_LIMIT = 3;
const DIARY_LIMIT = 3;
const MIRROR_ENTRY_LIMIT = 2;
const MIRROR_CHANGE_LIMIT = 2;
const MIRROR_THEME_LIMIT = 3;
const GOAL_LIMIT = 3;

/**
 * #2606 persisted cold-start orientation (same key/raw-string contract as
 * coldStartGoalGate.js). Read directly and read-only here, so this module never
 * migrates or drops a stored value and adds no import edge.
 */
export const LOCAL_COMPANION_ORIENTATION_STORAGE_KEY =
  'focus-tiger.cold-start-goal-choice.v1';

/** D1–D4 only: `browse` (just looking) and D5 `growth-journey` add no line. */
const ORIENTATION_BACKGROUND = Object.freeze({
  'study-work': 'focus without the noise',
  breath: 'resetting between moments',
  mindfulness: 'going deeper into stillness',
  confide: 'a quiet place for their thoughts'
});

/**
 * @param {unknown} storage
 * @returns {string | null} gentle background phrase, or null for browse / D5 /
 *   missing / corrupt / unreadable storage
 */
export function readLocalCompanionOrientationBackground(storage) {
  try {
    const raw = storage?.getItem?.(LOCAL_COMPANION_ORIENTATION_STORAGE_KEY);
    if (typeof raw !== 'string') return null;
    const id = raw.trim();
    return Object.prototype.hasOwnProperty.call(ORIENTATION_BACKGROUND, id)
      ? ORIENTATION_BACKGROUND[id]
      : null;
  } catch {
    return null;
  }
}

const FOCUS_LABELS = Object.freeze({
  begin: 'Begin',
  notice: 'Notice',
  practice: 'Practice',
  steady: 'Steady',
  integrated: 'Integrated'
});

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {unknown} value
 * @param {number} max
 * @returns {string}
 */
export function cleanLocalCompanionContextText(value, max = LOCAL_COMPANION_CONTEXT_ITEM_TEXT_MAX_CHARS) {
  if (typeof value !== 'string') return '';
  const cleaned = value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned.length > max ? `${cleaned.slice(0, Math.max(0, max - 1)).trimEnd()}…` : cleaned;
}

function safeCall(fn, fallback) {
  try {
    const out = fn();
    return out ?? fallback;
  } catch {
    return fallback;
  }
}

function newestFirst(rows) {
  return rows
    .slice()
    .sort((a, b) => {
      const x = typeof a?.at === 'string' ? a.at : '';
      const y = typeof b?.at === 'string' ? b.at : '';
      if (x === y) return 0;
      return x < y ? 1 : -1;
    });
}

/**
 * Practice-connected companionship (knife A): 2–3 terse lines of the user's own
 * real practice trajectory, read fresh and read-only from local records:
 * - Journey Log (`focus-tiger.journey-log.v1`): latest completed sitting, minutes + time
 * - Practice days (`focus-tiger.practice-days.v1`): fallback last practice day
 * - Last home practice kind (`focus-tiger.last-home-practice.v1`): type, only when stored
 * - Personal rituals (`focus-tiger.custom-rituals.v1`): most recently completed ritual title
 * - Local clock: morning / midday / evening / night
 * Keys are read directly (same contract as the orientation line) so no new import
 * edge is added. Missing records are omitted, never invented; corrupt or throwing
 * storage yields no trajectory line and never throws.
 */
export const LOCAL_COMPANION_TRAJECTORY_KEYS = Object.freeze({
  journeyLog: 'focus-tiger.journey-log.v1',
  practiceDays: 'focus-tiger.practice-days.v1',
  lastHomePractice: 'focus-tiger.last-home-practice.v1',
  customRituals: 'focus-tiger.custom-rituals.v1'
});

/** Days since the last practice at or above which the line reads as a return visit. */
export const LOCAL_COMPANION_RETURN_AFTER_DAYS = 7;

const TRAJECTORY_KIND_LABELS = Object.freeze({
  sit: 'sit',
  quickstart: 'quick start',
  'five-moments': 'five moments',
  'ground-exercise': 'grounding exercise',
  'micro-ritual': 'micro ritual'
});

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function readStoredJson(storage, key) {
  try {
    const raw = storage?.getItem?.(key);
    if (typeof raw !== 'string' || !raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function resolveNow(now) {
  try {
    const d = now === undefined || now === null ? new Date() : now instanceof Date ? now : new Date(now);
    return Number.isFinite(d.getTime()) ? d : new Date();
  } catch {
    return new Date();
  }
}

/** Whole local calendar days from `then` to `now` (negative when `then` is in the future). */
function localDaysBetween(then, now) {
  const a = Date.UTC(then.getFullYear(), then.getMonth(), then.getDate());
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((b - a) / DAY_MS);
}

function relativeDayPhrase(days) {
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

function dateKeyToLocalDate(key) {
  const m = typeof key === 'string' ? DATE_KEY_RE.exec(key) : null;
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (d.getFullYear() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) {
    return null;
  }
  return d;
}

function readStoredLastHomePracticeLabel(storage) {
  const parsed = readStoredJson(storage, LOCAL_COMPANION_TRAJECTORY_KEYS.lastHomePractice);
  const kind = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed.kind : null;
  return typeof kind === 'string' && Object.prototype.hasOwnProperty.call(TRAJECTORY_KIND_LABELS, kind)
    ? TRAJECTORY_KIND_LABELS[kind]
    : null;
}

function latestJourneyEntry(storage, now) {
  const parsed = readStoredJson(storage, LOCAL_COMPANION_TRAJECTORY_KEYS.journeyLog);
  const rows = Array.isArray(parsed?.entries) ? parsed.entries : [];
  let best = null;
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const at = typeof row.at === 'string' ? new Date(row.at) : null;
    const minutes = Number(row.minutes);
    if (!at || !Number.isFinite(at.getTime())) continue;
    if (!Number.isFinite(minutes) || minutes < 1) continue;
    // A completion stamped well into the future is corrupt; ignore it.
    if (at.getTime() - now.getTime() > DAY_MS) continue;
    if (!best || at.getTime() > best.at.getTime()) {
      best = { at, minutes: Math.min(90, Math.floor(minutes)) };
    }
  }
  return best;
}

function latestPracticeDay(storage) {
  const parsed = readStoredJson(storage, LOCAL_COMPANION_TRAJECTORY_KEYS.practiceDays);
  const rows = Array.isArray(parsed?.days) ? parsed.days : Array.isArray(parsed) ? parsed : [];
  let best = null;
  for (const row of rows) {
    const key = typeof row === 'string' ? row : row && typeof row === 'object' ? row.date : null;
    const d = dateKeyToLocalDate(key);
    if (!d) continue;
    if (!best || d.getTime() > best.getTime()) best = d;
  }
  return best;
}

function recentPracticeLine(storage, now) {
  const latest = latestJourneyEntry(storage, now);
  if (latest) {
    const days = localDaysBetween(latest.at, now);
    const label = readStoredLastHomePracticeLabel(storage) || 'practice';
    const unit = 'minute';
    if (days >= LOCAL_COMPANION_RETURN_AFTER_DAYS) {
      return `Returning after ${days} days; last completed practice: ${latest.minutes}-${unit} ${label}, ${relativeDayPhrase(days)}`;
    }
    return `Most recent completed practice: ${latest.minutes}-${unit} ${label}, ${relativeDayPhrase(days)}`;
  }
  const day = latestPracticeDay(storage);
  if (!day) return null;
  const days = localDaysBetween(day, now);
  if (days < 0) return null;
  if (days >= LOCAL_COMPANION_RETURN_AFTER_DAYS) {
    return `Returning after ${days} days; last practice day was ${relativeDayPhrase(days)}`;
  }
  return `Most recent practice day: ${relativeDayPhrase(days)}`;
}

function recentPersonalRitualLine(storage) {
  const parsed = readStoredJson(storage, LOCAL_COMPANION_TRAJECTORY_KEYS.customRituals);
  const rituals = Array.isArray(parsed?.rituals) ? parsed.rituals : [];
  let best = null;
  for (const ritual of rituals) {
    if (!ritual || typeof ritual !== 'object') continue;
    if (typeof ritual.lastUsedAt !== 'string') continue;
    const used = Date.parse(ritual.lastUsedAt);
    if (!Number.isFinite(used)) continue;
    const title = cleanLocalCompanionContextText(ritual.title, 60);
    if (!title) continue;
    const count = Number(ritual.useCount);
    if (!best || used > best.used || (used === best.used && count > best.count)) {
      best = { used, title, count: Number.isFinite(count) ? count : 0 };
    }
  }
  return best ? `Personal ritual they completed most recently: ${best.title}` : null;
}

/**
 * @param {Date} now
 * @returns {'morning' | 'midday' | 'evening' | 'night'}
 */
export function localCompanionDaypart(now) {
  const hour = resolveNow(now).getHours();
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 17) return 'midday';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

/**
 * @param {unknown} storage
 * @param {Date} now
 * @returns {string[]} 0 lines when no practice record exists, else 2–3 lines
 */
export function collectLocalCompanionTrajectoryLines(storage, now) {
  const clock = resolveNow(now);
  const practice = safeCall(() => recentPracticeLine(storage, clock), null);
  const ritual = safeCall(() => recentPersonalRitualLine(storage), null);
  if (!practice && !ritual) return [];
  const lines = [];
  if (practice) lines.push(practice);
  if (ritual) lines.push(ritual);
  lines.push(`Current local time of day: ${localCompanionDaypart(clock)}`);
  return lines;
}

/**
 * Keep the trajectory lines inside the hard caps by dropping earlier
 * background lines from the end (orientation, then Your Focus, ...) first.
 */
function fitTrajectoryWithinBudget(head, trajectory, tail) {
  const keptHead = head.slice();
  const keptTail = tail.slice();
  const fits = () => {
    const all = sanitizeLocalCompanionContextLines([...keptHead, ...trajectory, ...keptTail]);
    return trajectory.every((line) =>
      all.includes(cleanLocalCompanionContextText(line, LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS))
    );
  };
  while (!fits() && keptTail.length) keptTail.pop();
  while (!fits() && keptHead.length) keptHead.pop();
  return [...keptHead, ...trajectory, ...keptTail];
}

/**
 * T136-K2 — at most one Quiet Reflection line the user explicitly confirmed
 * AND opted in to share ("Share with Yin as recent companion context").
 * Crisis circuit-breaker: omitted while the process safety latch is armed, when
 * the caller marks the crisis safety gate active, or when the line itself hits
 * crisis wording (a check that cannot run counts as crisis). Read-only.
 */
export const LOCAL_COMPANION_QUIET_REFLECTION_PREFIX =
  'Quiet reflection they chose to share with Yin: ';

function quietReflectionCrisisBlocked(summary, opts) {
  if (opts && typeof opts === 'object' && opts.crisisSafetyGateActive === true) return true;
  try {
    if (isConfideSafetyGenerateLatchActive(getConfideSafetyGenerateLatchState())) return true;
  } catch {
    return true;
  }
  try {
    return isInnerMirrorCrisis({ text: summary }) === true;
  } catch {
    return true;
  }
}

function appendAuthorizedQuietReflectionLine(store, lines, opts) {
  try {
    const summary = readAuthorizedQuietReflectionSummary(store);
    if (!summary) return lines;
    if (quietReflectionCrisisBlocked(summary, opts)) return lines;
    const text = cleanLocalCompanionContextText(summary, LOCAL_COMPANION_CONTEXT_ITEM_TEXT_MAX_CHARS);
    if (!text) return lines;
    const line = cleanLocalCompanionContextText(
      `${LOCAL_COMPANION_QUIET_REFLECTION_PREFIX}${text}`,
      LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS
    );
    const base = Array.isArray(lines) ? lines : [];
    if (!line || base.includes(line)) return base;
    // Budget: only add when the line fits without pushing out existing lines.
    const candidate = sanitizeLocalCompanionContextLines([...base, line]);
    return candidate.length === base.length + 1 && candidate[candidate.length - 1] === line
      ? candidate
      : base;
  } catch {
    return lines;
  }
}

/**
 * Collect the bounded local context as plain prompt lines.
 * @param {unknown} [storage]
 * @param {Date | number | string} [now] optional clock for deterministic tests
 * @returns {string[]}
 */
export function collectLocalCompanionContextLines(storage, now, opts) {
  const store = storage === undefined ? defaultStorage() : storage;
  /** @type {string[]} */
  const lines = [];

  const journal = safeCall(() => readGrowthJournalState(store).entries, []);
  const journalRows = newestFirst(
    (Array.isArray(journal) ? journal : []).filter(
      (row) => row && row.source !== 'diary' && typeof row.text === 'string'
    )
  ).slice(0, JOURNAL_LIMIT);
  for (const row of journalRows) {
    const text = cleanLocalCompanionContextText(row.text);
    if (text) lines.push(`Journal note they wrote: ${text}`);
  }

  const diary = safeCall(() => listLocalDiaryEntries(store), []);
  for (const row of (Array.isArray(diary) ? diary : []).slice(0, DIARY_LIMIT)) {
    const text = cleanLocalCompanionContextText(row?.text);
    if (text) lines.push(`Daily noticing: ${text}`);
  }

  const mirror = safeCall(() => readInnerMirrorState(store), null);
  if (mirror && typeof mirror === 'object') {
    const entries = newestFirst(
      (Array.isArray(mirror.entries) ? mirror.entries : []).filter(
        (row) => row && row.themeStatus !== 'void'
      )
    ).slice(0, MIRROR_ENTRY_LIMIT);
    for (const row of entries) {
      const text = cleanLocalCompanionContextText(
        row.themeStatus === 'corrected' && row.replacement ? row.replacement : row.text
      );
      if (text) lines.push(`Inner Mirror note: ${text}`);
    }
    const changes = newestFirst(
      (Array.isArray(mirror.changeMoments) ? mirror.changeMoments : []).filter(
        (row) => row && typeof row.text === 'string'
      )
    ).slice(0, MIRROR_CHANGE_LIMIT);
    for (const row of changes) {
      const text = cleanLocalCompanionContextText(row.text);
      if (text) lines.push(`Change they marked in Inner Mirror: ${text}`);
    }
    const marks = mirror.themeMarks && typeof mirror.themeMarks === 'object' ? mirror.themeMarks : {};
    const themes = [];
    for (const row of Array.isArray(mirror.entries) ? mirror.entries : []) {
      if (!row || row.themeStatus === 'void' || row.themeStatus === 'corrected') continue;
      for (const key of Array.isArray(row.themes) ? row.themes : []) {
        const mark = marks[key];
        if (mark?.status === 'void' || mark?.status === 'corrected') continue;
        if (typeof key === 'string' && !themes.includes(key)) themes.push(key);
      }
    }
    if (themes.length) {
      const label = cleanLocalCompanionContextText(
        themes
          .slice(0, MIRROR_THEME_LIMIT)
          .map((key) => key.replace(/[_-]+/g, ' '))
          .join(', ')
      );
      if (label) lines.push(`Inner Mirror themes they kept: ${label}`);
    }
  }

  const persisted = safeCall(() => readGrowthStatePersisted(undefined, store), null);
  const goals = Array.isArray(persisted?.goals) ? persisted.goals : [];
  const activeGoals = goals
    .filter((g) => g && g.status !== 'done' && typeof g.text === 'string')
    .slice(0, GOAL_LIMIT);
  for (const goal of activeGoals) {
    const text = cleanLocalCompanionContextText(goal.text);
    if (text) lines.push(`What they want to practice: ${text}`);
  }

  const focus = safeCall(() => readGrowthJourneyFocusStage(store), null);
  if (typeof focus === 'string' && GROWTH_JOURNEY_STAGES.includes(focus)) {
    lines.push(`Your Focus they chose: ${FOCUS_LABELS[focus] || focus}`);
  }

  // #2606 orientation is background only: it sits after the records above, never
  // replaces an authorized goal, and is skipped when a goal already says it.
  const orientation = readLocalCompanionOrientationBackground(store);
  if (orientation) {
    const alreadySaid = activeGoals.some(
      (goal) =>
        typeof goal?.text === 'string' &&
        goal.text.toLowerCase().includes(orientation.toLowerCase())
    );
    const line = `Orientation they chose at the start: ${orientation}`;
    if (!alreadySaid && !lines.includes(line)) lines.push(line);
  }

  // Practice trajectory sits after the records and before the orientation
  // background. With no practice record nothing is added, so the summary is
  // unchanged for users without history.
  const trajectory = collectLocalCompanionTrajectoryLines(store, resolveNow(now));
  if (trajectory.length) {
    const tail =
      lines.length && lines[lines.length - 1].startsWith('Orientation they chose at the start:')
        ? [lines.pop()]
        : [];
    return appendAuthorizedQuietReflectionLine(
      store,
      sanitizeLocalCompanionContextLines(
        fitTrajectoryWithinBudget(lines, trajectory, tail)
      ),
      opts
    );
  }

  return appendAuthorizedQuietReflectionLine(
    store,
    sanitizeLocalCompanionContextLines(lines),
    opts
  );
}

/**
 * Defensive sanitizer for context lines crossing the renderer → IPC → prompt
 * boundary. Drops non-strings and empties, strips control characters, caps
 * line count, per-line length and total length.
 * @param {unknown} raw
 * @returns {string[]}
 */
export function sanitizeLocalCompanionContextLines(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  let total = 0;
  for (const row of raw) {
    if (out.length >= LOCAL_COMPANION_CONTEXT_MAX_LINES) break;
    const text = cleanLocalCompanionContextText(row, LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS);
    if (!text) continue;
    if (total + text.length > LOCAL_COMPANION_CONTEXT_TOTAL_MAX_CHARS) break;
    out.push(text);
    total += text.length;
  }
  return out;
}
