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
 * Collect the bounded local context as plain prompt lines.
 * @param {unknown} [storage]
 * @returns {string[]}
 */
export function collectLocalCompanionContextLines(storage) {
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

  return sanitizeLocalCompanionContextLines(lines);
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
