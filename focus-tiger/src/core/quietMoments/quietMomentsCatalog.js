/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #32-K1a — Your Quiet Moments catalog. Pure metadata; no timers, permissions or I/O.
 */
import { getLocalDateKey } from '../../utils/localDate.js';
import { buildReminderIcs } from '../icsReminderExport.js';

/** @param {any} value */
export function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

/** @param {any} value @returns {any} */
export function cloneQuietMoments(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

/** @param {any} value */
export function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export const LONG_STRETCH_THRESHOLD_OPTIONS = deepFreeze([60, 90]);
export const DEFAULT_LONG_STRETCH_MINUTES = 60;
export const IDLE_RESET_SECONDS = 300;
export const GROUNDING_DEEP_LINK = 'samatia://practice?start=grounding';
export const QUIET_MOMENT_DAY_RULES = deepFreeze(['weekdays', 'weekends', 'everyday']);
export const QUIET_MOMENT_DELIVERY_MODES = deepFreeze(['gentle_banner', 'tray_subtle']);
export const QUIET_MOMENT_DEDUP_MODES = deepFreeze(['daily', 'window', 'cooldown', 'stretch']);

export const QUIET_MOMENT_BOUNDARIES = deepFreeze({
  forceFocusMainWindow: false,
  requiresCalendarPermission: false,
  monitorsAppContent: false,
  playSound: false,
  dismissible: true,
  isPrivate: true
});

export const AFTER_MEETING_SHORTCUTS = deepFreeze({
  action: 'open_url',
  url: GROUNDING_DEEP_LINK,
  titleKey: 'QUIET_MOMENTS_SHORTCUTS_TITLE',
  tipKey: 'QUIET_MOMENTS_SHORTCUTS_TIP',
  requiresCalendarPermission: false,
  userInitiated: true
});

export const AFTER_MEETING_ICS_BRIDGE = deepFreeze({
  titleKey: 'QUIET_MOMENTS_ICS_TITLE',
  summaryKey: 'QUIET_MOMENTS_ICS_TITLE',
  descriptionKey: 'QUIET_MOMENTS_ICS_DESCRIPTION',
  exportLabelKey: 'QUIET_MOMENTS_ICS_EXPORT',
  guideKey: 'QUIET_MOMENTS_ICS_GUIDE',
  durationMinutes: 3,
  duration: 'PT3M',
  deepLinkUrl: GROUNDING_DEEP_LINK,
  eventUrl: GROUNDING_DEEP_LINK,
  uid: 'samatia-quiet-moment-after-meeting@local',
  filename: 'samatia-after-meeting.ics',
  mimeType: 'text/calendar;charset=utf-8',
  repeat: 'weekdays',
  includeAlarm: false,
  shortcuts: AFTER_MEETING_SHORTCUTS,
  requiresCalendarPermission: false,
  userInitiated: true
});

/** @param {string} id @param {string} key @param {string} trigger @param {string} days @param {string|null} time @param {string|null} endTime @param {any} [extra] */
function moment(id, key, trigger, days, time, endTime, extra = {}) {
  return {
    id,
    trigger,
    enabled: true,
    days,
    time,
    endTime,
    cooldownMinutes: 0,
    dedup: 'daily',
    deliveryMode: 'gentle_banner',
    i18nKeys: {
      name: `QUIET_MOMENTS_${key}_NAME`,
      prompt: `QUIET_MOMENTS_${key}_PROMPT`,
      notification: `QUIET_MOMENTS_${key}_NOTIFICATION`
    },
    ...QUIET_MOMENT_BOUNDARIES,
    ...extra
  };
}

/** @type {Record<string, any>} */
export const QUIET_MOMENTS_CATALOG = deepFreeze({
  beforeWork: moment('beforeWork', 'BEFORE_WORK', 'schedule', 'weekdays', '08:30', '09:30'),
  afterMeeting: moment('afterMeeting', 'AFTER_MEETING', 'meeting', 'everyday', null, null, {
    deepLinkUrl: GROUNDING_DEEP_LINK,
    icsBridge: AFTER_MEETING_ICS_BRIDGE,
    shortcuts: AFTER_MEETING_SHORTCUTS
  }),
  afterLongStretch: moment('afterLongStretch', 'AFTER_LONG_STRETCH', 'continuous', 'everyday', null, null, {
    dedup: 'stretch',
    deliveryMode: 'tray_subtle',
    defaultThresholdMinutes: DEFAULT_LONG_STRETCH_MINUTES,
    thresholdOptionsMinutes: LONG_STRETCH_THRESHOLD_OPTIONS,
    idleResetSeconds: IDLE_RESET_SECONDS
  }),
  afterWork: moment('afterWork', 'AFTER_WORK', 'schedule', 'weekdays', '18:00', '19:00'),
  weekendMorning: moment('weekendMorning', 'WEEKEND_MORNING', 'schedule', 'weekends', '09:00', '11:00'),
  beforeSleep: moment('beforeSleep', 'BEFORE_SLEEP', 'schedule', 'everyday', '22:00', '23:00')
});

export const QUIET_MOMENT_IDS = deepFreeze(Object.keys(QUIET_MOMENTS_CATALOG));

/** @param {unknown} id @returns {id is string} */
export function isQuietMomentId(id) {
  return typeof id === 'string' && QUIET_MOMENT_IDS.includes(id);
}

/** @param {string} id */
export function getQuietMoment(id) {
  return isQuietMomentId(id) ? QUIET_MOMENTS_CATALOG[id] : null;
}

/** @param {unknown} value @returns {number} */
export function assertLongStretchThreshold(value) {
  if (value !== 60 && value !== 90) {
    throw new RangeError('quiet_moments_invalid_threshold');
  }
  return value;
}

/** @param {unknown} value @returns {number} */
export function parseQuietMomentTime(value) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    throw new TypeError('quiet_moments_invalid_time');
  }
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
}

/** @param {number} minutes */
export function formatQuietMomentTime(minutes) {
  const n = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}

/** @param {unknown} value @returns {Date} */
export function toQuietMomentDate(value) {
  if (!(value instanceof Date) && typeof value !== 'number' && typeof value !== 'string') {
    throw new TypeError('quiet_moments_invalid_date');
  }
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError('quiet_moments_invalid_date');
  return date;
}

/** @param {unknown} days */
export function normalizeQuietMomentDays(days) {
  const normalized = days === 'weekend' ? 'weekends' : days;
  if (typeof normalized !== 'string' || !QUIET_MOMENT_DAY_RULES.includes(normalized)) {
    throw new TypeError('quiet_moments_invalid_days');
  }
  return normalized;
}

/** @param {Date} date @param {string} days */
export function matchesQuietMomentDay(date, days) {
  const rule = normalizeQuietMomentDays(days);
  const weekend = date.getDay() === 0 || date.getDay() === 6;
  if (rule === 'weekends') return weekend;
  if (rule === 'weekdays') return !weekend;
  return true;
}

/**
 * Half-open local window [start, end). Overnight windows belong to the day on which they start.
 * @param {Date} date
 * @param {{ start: string, end: string }} window
 * @returns {{ dateKey: string, startDate: Date } | null}
 */
export function matchQuietMomentWindow(date, window) {
  const start = parseQuietMomentTime(window?.start);
  const end = parseQuietMomentTime(window?.end);
  if (start === end) throw new RangeError('quiet_moments_empty_window');
  const minute = date.getHours() * 60 + date.getMinutes();
  let offset = 0;
  if (start < end) {
    if (minute < start || minute >= end) return null;
  } else {
    if (minute >= end && minute < start) return null;
    if (minute < end) offset = -1;
  }
  const startDate = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset, 12);
  return { dateKey: getLocalDateKey(startDate), startDate };
}

/**
 * Build localized options compatible with the existing buildReminderIcs().
 * The caller exports or downloads only after an explicit user action.
 * @param {{
 *   translate: (key: string) => string,
 *   time?: string,
 *   days?: string,
 *   now?: Date,
 *   includeAlarm?: boolean,
 *   sequence?: number
 * }} options
 */
export function buildAfterMeetingIcsOptions(options) {
  if (!options || typeof options.translate !== 'function') {
    throw new TypeError('quiet_moments_translate_required');
  }
  const bridge = AFTER_MEETING_ICS_BRIDGE;
  const time = options.time ?? '12:00';
  const minutes = parseQuietMomentTime(time);
  const days = normalizeQuietMomentDays(options.days ?? 'weekdays');
  const summary = options.translate(bridge.summaryKey);
  const description = options.translate(bridge.descriptionKey);
  if (typeof summary !== 'string' || !summary || typeof description !== 'string' || !description) {
    throw new TypeError('quiet_moments_translation_missing');
  }
  return {
    preference: { hour: Math.floor(minutes / 60), minute: minutes % 60 },
    repeat: /** @type {'daily' | 'weekdays'} */ (days === 'weekdays' ? 'weekdays' : 'daily'),
    includeAlarm: options.includeAlarm === true,
    summary,
    description: description.includes(GROUNDING_DEEP_LINK)
      ? description
      : `${description}\n${GROUNDING_DEEP_LINK}`,
    eventUrl: GROUNDING_DEEP_LINK,
    uid: bridge.uid,
    sequence: Number.isInteger(options.sequence) && /** @type {number} */ (options.sequence) >= 0
      ? /** @type {number} */ (options.sequence)
      : 1,
    now: options.now === undefined ? new Date() : toQuietMomentDate(options.now),
    durationMinutes: bridge.durationMinutes
  };
}

/**
 * Generate a local .ics string through the existing exporter without touching storage.
 * @param {Parameters<typeof buildAfterMeetingIcsOptions>[0]} options
 */
export function buildAfterMeetingIcs(options) {
  const ics = buildReminderIcs(buildAfterMeetingIcsOptions(options));
  const days = normalizeQuietMomentDays(options.days ?? 'weekdays');
  return days === 'weekends'
    ? ics.replace('RRULE:FREQ=DAILY\r\n', 'RRULE:FREQ=WEEKLY;BYDAY=SA,SU\r\n')
    : ics;
}
