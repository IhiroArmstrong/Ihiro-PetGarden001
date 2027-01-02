/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T167-K2A · Today's Quiet Question.
 *
 * One gentle self-reflection prompt per local calendar day. The rotation walks
 * the whole pool before any prompt repeats, and never shows the same prompt on
 * two consecutive days. Deterministic per YYYY-MM-DD, 100% local, no scoring,
 * no streaks, no counts shown to the user.
 *
 * Saving keeps the prompt plus the user's optional note in
 * Your Reflection Moments through the existing persistent adapter.
 */

import { getLocalDateKey } from '../../utils/localDate.js';
import { createPersistentReflectionCompanionAdapter } from '../reflectionCompanion/reflectionCompanionPersistentAdapter.js';
import { hacpText, normalizeHacpLocale } from './hacpExperiencesCopy.js';
import {
  readHacpQuietExperiencesState,
  writeHacpQuietExperiencesState
} from './hacpQuietExperiencesStore.js';

export const TODAYS_QUIET_QUESTION_IDS = Object.freeze(
  Array.from({ length: 14 }, (_, i) => 'qq-' + String(i + 1).padStart(2, '0'))
);

export const TODAYS_QUIET_QUESTION_NOTE_MAX_CHARS = 600;

const DAY_MS = 86400000;

/** Day number of a YYYY-MM-DD key (UTC arithmetic on the local date parts). */
export function quietQuestionDayNumber(dayKey) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dayKey || ''));
  if (!m) return 0;
  return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY_MS);
}

function promptKey(id) {
  return 'T167_K2A_QQ_P' + String(id).slice(3);
}

/** @param {string} id @param {unknown} [locale] */
export function todaysQuietQuestionText(id, locale = 'en') {
  return TODAYS_QUIET_QUESTION_IDS.includes(id) ? hacpText(promptKey(id), locale) : '';
}

function normalizeSeen(seen) {
  if (!Array.isArray(seen)) return [];
  return [...new Set(seen.filter((id) => TODAYS_QUIET_QUESTION_IDS.includes(id)))];
}

/**
 * Pure rotation step.
 * @param {{ day?: string, promptId?: string, seen?: string[] }} state
 * @param {string} dayKey
 */
export function pickTodaysQuietQuestion(state, dayKey) {
  const pool = TODAYS_QUIET_QUESTION_IDS;
  const prev = state && typeof state === 'object' ? state : {};
  const seenBefore = normalizeSeen(prev.seen);
  if (prev.day === dayKey && pool.includes(prev.promptId)) {
    return { day: dayKey, promptId: prev.promptId, seen: seenBefore, changed: false };
  }
  const previousId = pool.includes(prev.promptId) ? prev.promptId : null;
  let seen = seenBefore;
  let candidates = pool.filter((id) => !seen.includes(id) && id !== previousId);
  if (candidates.length === 0) {
    // Pool exhausted: start a new round, keeping only the last prompt excluded.
    seen = previousId ? [previousId] : [];
    candidates = pool.filter((id) => id !== previousId);
  }
  const dayNumber = quietQuestionDayNumber(dayKey);
  const promptId = candidates[((dayNumber % candidates.length) + candidates.length) % candidates.length];
  return { day: dayKey, promptId, seen: [...seen, promptId], changed: true };
}

function questionState(storage) {
  const all = readHacpQuietExperiencesState(storage);
  const q = all.question && typeof all.question === 'object' ? all.question : {};
  return q;
}

/**
 * Resolve (and persist) today's question.
 * @param {{ date?: Date, locale?: unknown, storage?: any }} [opts]
 */
export function resolveTodaysQuietQuestion(opts = {}) {
  const dayKey = getLocalDateKey(opts.date ?? new Date());
  const prev = questionState(opts.storage);
  const picked = pickTodaysQuietQuestion(prev, dayKey);
  let draft = typeof prev.draft === 'string' ? prev.draft : '';
  let savedDay = typeof prev.savedDay === 'string' ? prev.savedDay : '';
  if (picked.changed) {
    draft = '';
    writeHacpQuietExperiencesState(
      { question: { day: picked.day, promptId: picked.promptId, seen: picked.seen, draft, savedDay } },
      opts.storage
    );
  }
  const locale = normalizeHacpLocale(opts.locale);
  return {
    day: dayKey,
    promptId: picked.promptId,
    text: todaysQuietQuestionText(picked.promptId, locale),
    draft,
    saved: savedDay === dayKey
  };
}

/** Persist the optional note draft for today. */
export function saveTodaysQuietQuestionDraft(text, opts = {}) {
  const current = resolveTodaysQuietQuestion(opts);
  const prev = questionState(opts.storage);
  const draft = String(text ?? '').slice(0, TODAYS_QUIET_QUESTION_NOTE_MAX_CHARS);
  writeHacpQuietExperiencesState(
    { question: { ...prev, day: current.day, promptId: current.promptId, draft } },
    opts.storage
  );
  return draft;
}

/**
 * Save today's prompt + optional note into Your Reflection Moments.
 * @param {{ note?: string, date?: Date, locale?: unknown, storage?: any, adapter?: any, now?: () => Date }} [opts]
 */
export function saveTodaysQuietQuestionToReflectionMoments(opts = {}) {
  const locale = normalizeHacpLocale(opts.locale);
  const current = resolveTodaysQuietQuestion({ ...opts, locale });
  const note = String(opts.note ?? current.draft ?? '').trim().slice(0, TODAYS_QUIET_QUESTION_NOTE_MAX_CHARS);
  const adapter = opts.adapter ?? createPersistentReflectionCompanionAdapter(
    opts.storage !== undefined ? { storage: opts.storage } : {}
  );
  try {
    const state = adapter.read();
    const previous = Array.isArray(state.moments) ? state.moments : [];
    const id = 'hacp-quiet-question-' + current.day;
    if (previous.some((m) => m && m.id === id)) {
      return { ok: true, alreadySaved: true, id };
    }
    const text = note ? current.text + '\n\n' + note : current.text;
    const savedAt = (opts.now ? opts.now() : new Date()).toISOString();
    const moment = {
      id,
      kind: 'moment',
      origin: 'hacp-quiet-question',
      text,
      savedAt,
      locale,
      userSaved: true,
      userConfirmed: true
    };
    let seq = Number.isInteger(state.nextMomentSeq) ? state.nextMomentSeq : previous.length + 1;
    adapter.write({ ...state, moments: [...previous, moment], nextMomentSeq: seq + 1 });
    const after = adapter.read();
    const kept = Array.isArray(after.moments) && after.moments.some((m) => m && m.id === id);
    if (!kept) return { ok: false, reason: 'not_kept' };
    const prev = questionState(opts.storage);
    writeHacpQuietExperiencesState(
      { question: { ...prev, day: current.day, promptId: current.promptId, draft: note, savedDay: current.day } },
      opts.storage
    );
    return { ok: true, alreadySaved: false, id, moment };
  } catch {
    return { ok: false, reason: 'save_error' };
  }
}
