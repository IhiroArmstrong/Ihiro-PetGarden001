/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T70 — user-set desk start anchor (local only).
 * Separate from reminder-preference and work-end-preference.
 */

import { getLocalDateKey } from '../utils/localDate.js';
import { isAtOrPastReminderTime } from './reminderPreference.js';

/** @typedef {{ hour: number, minute: number }} DeskStartTimePreference */

export const DESK_START_PREFERENCE_STORAGE_KEY =
  'focus-tiger.desk-start-preference.v1';

export const DESK_START_INVITE_DAY_STORAGE_KEY =
  'focus-tiger.desk-start-invite-day.v1';

export const DESK_START_INVITE_PROMPT_KEY = 'DESK_START_INVITE_PROMPT';
export const DESK_START_INVITE_YES_KEY = 'DESK_START_INVITE_YES';
export const DESK_START_INVITE_NOT_NOW_KEY = 'DESK_START_INVITE_NOT_NOW';
export const DESK_START_PANEL_TITLE_KEY = 'DESK_START_PANEL_TITLE';
export const DESK_START_ENABLE_LABEL_KEY = 'DESK_START_ENABLE_LABEL';
export const DESK_START_DAILY_BLURB_KEY = 'DESK_START_DAILY_BLURB';

function getDefaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {unknown} value
 * @returns {DeskStartTimePreference | null}
 */
export function normalizeDeskStartPreference(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const rawHour = /** @type {{ hour?: unknown }} */ (value).hour;
  const rawMinute = /** @type {{ minute?: unknown }} */ (value).minute;
  if (typeof rawHour !== 'number' || typeof rawMinute !== 'number') return null;
  const hour = rawHour;
  const minute = rawMinute;
  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }
  return { hour, minute };
}

/**
 * @param {object} [options]
 * @param {Storage | null} [options.storage]
 * @param {string} [options.storageKey]
 * @returns {DeskStartTimePreference | null}
 */
export function getDeskStartPreference({
  storage = getDefaultStorage(),
  storageKey = DESK_START_PREFERENCE_STORAGE_KEY
} = {}) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(storageKey);
    if (raw == null) return null;
    return normalizeDeskStartPreference(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * @param {DeskStartTimePreference | null} preference
 * @param {object} [options]
 * @returns {boolean}
 */
export function setDeskStartPreference(
  preference,
  {
    storage = getDefaultStorage(),
    storageKey = DESK_START_PREFERENCE_STORAGE_KEY
  } = {}
) {
  if (!storage) return false;
  if (preference == null) {
    try {
      storage.removeItem(storageKey);
      return true;
    } catch {
      return false;
    }
  }
  const normalized = normalizeDeskStartPreference(preference);
  if (!normalized) return false;
  try {
    storage.setItem(storageKey, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {DeskStartTimePreference} preference
 * @returns {string}
 */
export function formatDeskStartClock(preference) {
  const h = String(preference.hour).padStart(2, '0');
  const m = String(preference.minute).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * @param {Date} now
 * @returns {string}
 */
export function formatDeskStartNowClock(now) {
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * @param {string} template
 * @param {DeskStartTimePreference} preference
 * @param {Date} now
 * @returns {string}
 */
export function fillDeskStartInvitePrompt(template, preference, now) {
  return String(template || '')
    .replace(/\{\{target\}\}/g, formatDeskStartClock(preference))
    .replace(/\{\{now\}\}/g, formatDeskStartNowClock(now));
}

/**
 * @param {object} [options]
 * @returns {string | null} local date key when invite was shown, else null
 */
export function getDeskStartInviteShownDateKey({
  storage = getDefaultStorage(),
  storageKey = DESK_START_INVITE_DAY_STORAGE_KEY
} = {}) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return typeof parsed?.dateKey === 'string' ? parsed.dateKey : null;
  } catch {
    return null;
  }
}

/**
 * @param {string} dateKey
 * @param {object} [options]
 * @returns {boolean}
 */
export function markDeskStartInviteShownForDate(
  dateKey,
  {
    storage = getDefaultStorage(),
    storageKey = DESK_START_INVITE_DAY_STORAGE_KEY
  } = {}
) {
  if (!storage || typeof dateKey !== 'string' || !dateKey) return false;
  try {
    storage.setItem(storageKey, JSON.stringify({ dateKey }));
    return true;
  } catch {
    return false;
  }
}

/**
 * @typedef {{ shouldShow: boolean, reason?: string }} DeskStartInviteCandidate
 */

/**
 * @param {object} [options]
 * @param {() => Date} [options.now]
 * @param {Storage | null} [options.storage]
 * @param {boolean} [options.focusing]
 * @param {boolean} [options.sessionBusy]
 * @param {boolean} [options.inviteVisible]
 * @param {boolean} [options.adaptationPaused]
 * @returns {DeskStartInviteCandidate}
 */
export function evaluateDeskStartInvite({
  now = () => new Date(),
  storage = getDefaultStorage(),
  focusing = false,
  sessionBusy = false,
  inviteVisible = false,
  adaptationPaused = false
} = {}) {
  const preference = getDeskStartPreference({ storage });
  if (!preference) return { shouldShow: false, reason: 'no-preference' };
  if (focusing) return { shouldShow: false, reason: 'focusing' };
  if (sessionBusy) return { shouldShow: false, reason: 'session-busy' };
  if (inviteVisible) return { shouldShow: false, reason: 'already-visible' };
  if (adaptationPaused) return { shouldShow: false, reason: 'adaptation-pause' };

  const current = now();
  if (!isAtOrPastReminderTime(current, preference)) {
    return { shouldShow: false, reason: 'before-time' };
  }

  const todayKey = getLocalDateKey(current);
  const shownKey = getDeskStartInviteShownDateKey({ storage });
  if (shownKey === todayKey) {
    return { shouldShow: false, reason: 'daily-cap' };
  }

  return { shouldShow: true };
}
