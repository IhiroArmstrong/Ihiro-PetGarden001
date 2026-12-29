/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T154-K2g — offline share bridge for a completed Quiet Circle shared sitting.
 * Builds a fresh, anonymous payload from the #2885 memorial summary and renders
 * it with the #30 K1 offline sharing core. Nothing is stored, uploaded or
 * shared automatically.
 */

import slice from '../../locales/slices/quiet-circle-memorial-share.json' with { type: 'json' };
import { isInnerMirrorCrisis, isInnerMirrorCrisisRoute } from '../innerMirror/innerMirrorCrisis.js';
import { canvasToPngDataUrl, canvasToPngBlob } from './canvasPngExport.js';
import {
  SOCIAL_SHARE_ACTIONS,
  SOCIAL_SHARE_FOOTER_DEFAULT,
  runSocialShareAction
} from './index.js';
import {
  INSTAGRAM_4X5_HEIGHT,
  INSTAGRAM_4X5_STYLE,
  INSTAGRAM_4X5_WIDTH,
  SOCIAL_SHARE_FOOTER_TEXT,
  composeInstagram4x5Canvas
} from './instagram4x5Composer.js';

/** @typedef {Record<string, any>} Row */

export const QUIET_CIRCLE_MEMORIAL_SHARE_PHRASE_MAX = 140;
export const QUIET_CIRCLE_MEMORIAL_SHARE_PERIODS = Object.freeze([
  'morning', 'afternoon', 'evening', 'night'
]);
export const QUIET_CIRCLE_MEMORIAL_SHARE_THEME = Object.freeze({
  name: 'warm-rice-paper',
  ...INSTAGRAM_4X5_STYLE,
  ink: '#3a2f26',
  secondaryInk: '#5c4b3c',
  accent: 'rgba(165, 130, 46, 0.45)'
});

const FILENAME = 'quiet-circle-shared-sit.png';
const COMPLETED = new Set(['completed', 'complete', 'finished']);
const PERIODS = new Set(QUIET_CIRCLE_MEMORIAL_SHARE_PERIODS);
const INTL_LOCALES = /** @type {Row} */ ({ en: 'en-US', ja: 'ja-JP', zh: 'zh-CN' });
const CRISIS_FLAGS = [
  'crisis', 'isCrisis', 'crisisSignal', 'crisisDetected', 'hasCrisisSignal',
  'semanticCrisis', 'containsCrisis'
];
const ROUTE_FIELDS = ['route', 'safetyRoute', 'crisisRoute'];
const PRIVATE_TAGS = new Set([
  'confide', 'journal', 'diary', 'crisis', 'private', 'innermirror', 'reflection'
]);
const SENSITIVE_KEYS = new Set([
  'name', 'names', 'displayname', 'displaynames', 'nickname', 'nicknames',
  'realname', 'fullname', 'firstname', 'lastname', 'username', 'usernames',
  'user', 'userid', 'users', 'email', 'emails', 'account', 'accounts',
  'accountid', 'handle', 'handles', 'phone', 'member',
  'members', 'memberid', 'memberids', 'participants', 'companions',
  'invitecode', 'invitecodes', 'invite', 'invitationcode', 'inviteurl',
  'invitelink', 'circlecode', 'sessionid',
  'confide', 'confidetext', 'confidereply', 'journal', 'journaltext',
  'journalentry', 'journalentries', 'diary', 'diarytext', 'diaryentry',
  'privatetext', 'privatenote', 'privatethoughts', 'crisistext',
  'innermirror', 'innermirrortext', 'messages'
]);

const EXCLUDED_PHRASE_PATTERNS = [
  /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/u,
  /(?:^|[^\p{L}\p{N}])@[\p{L}\p{N}_.-]+/u,
  /(?:https?:\/\/|www\.)\S+/iu,
  /\b(?:invite|invitation|join)\s*(?:code|link)\b/iu,
  /(?:招待コード|邀請碼|邀请码)/u,
  /\b(?:leaderboards?|rankings?|ranked|streaks?|scores?|badges?)\b/iu,
  /\b(?:first|second|third|1st|2nd|3rd)\s+place\b/iu,
  /\b\d+\s*(?:points?|days?\s+in\s+a\s+row|day\s+streak)\b/iu,
  /(?:排行榜|排名|名次|积分|積分|连续签到|連續簽到|连续打卡|ランキング|順位|ポイント|連続記録|連続日)/u,
  /\b(?:longer|less|more|shorter|fewer)\s+than\s+(?:everyone|anyone|others|the others|other people|him|her|them|you|my friends)\b/iu,
  /\b(?:sat|meditated|lasted|stayed)\s+(?:the\s+)?longest\b/iu,
  /(?:比别人|比其他人|比大家|比他坐|比她坐|坐得最久|坚持得最久|他の人より|みんなより|一番長く)/u
];

/** Trusted payloads are immutable and can only be produced by this module. */
const trusted = new WeakMap();

/** @param {any} value */
function isRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** @param {any} object @param {string} key @returns {any} */
function own(object, key) {
  if (!object || typeof object !== 'object') return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  if (!descriptor) return undefined;
  if (!('value' in descriptor)) throw new TypeError('Unsupported accessor');
  return descriptor.value;
}

/** @param {any} locale @returns {'en'|'ja'|'zh'} */
function normalizeLocale(locale) {
  const tag = typeof locale === 'string' ? locale.toLowerCase().replace(/_/g, '-') : '';
  if (tag === 'ja' || tag.startsWith('ja-')) return 'ja';
  if (tag === 'zh' || tag.startsWith('zh-')) return 'zh';
  return 'en';
}

const FALLBACK = Object.freeze({
  KICKER: 'The Quiet Circle',
  TITLE: 'A Quiet Time Together',
  PEOPLE_ONE: '1 person enjoyed a quiet moment',
  PEOPLE: '{count} people sat quietly together',
  MORNING: 'Morning',
  AFTERNOON: 'Afternoon',
  EVENING: 'Evening',
  NIGHT: 'Night',
  EMPTY: 'There is no completed shared sitting to share yet.',
  UNAVAILABLE: "This shared moment can't be shared right now.",
  PHRASE_OMITTED: 'The optional line was left off this card.'
});

/** @param {'en'|'ja'|'zh'} locale @param {keyof typeof FALLBACK} key @param {Row} [copy] */
function label(locale, key, copy = slice) {
  const full = 'QUIET_CIRCLE_MEMORIAL_SHARE_' + key;
  for (const candidate of [copy?.[locale]?.[full], copy?.en?.[full]]) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate;
  }
  return FALLBACK[key];
}

/** @param {string} key @param {string} [locale] @param {any} [copy] */
export function quietCircleMemorialShareLabel(key, locale = 'en', copy = slice) {
  try {
    if (typeof key !== 'string') return '';
    const short = key.replace(/^QUIET_CIRCLE_MEMORIAL_SHARE_/, '');
    if (!Object.hasOwn(FALLBACK, short)) return '';
    return label(normalizeLocale(locale), /** @type {keyof typeof FALLBACK} */ (short), copy);
  } catch {
    return '';
  }
}

class Stop extends Error {
  /** @param {string} reason */
  constructor(reason) {
    super(reason);
    this.reason = reason;
  }
}

/** @param {string} reason @returns {never} */
function stop(reason) {
  throw new Stop(reason);
}

/** @param {string} reason @param {'en'|'ja'|'zh'} [locale] */
function failure(reason, locale = 'en') {
  const empty = reason === 'empty' || reason === 'not_completed';
  return Object.freeze({
    ok: false,
    status: reason === 'crisis' ? 'blocked' : empty ? 'empty' : 'unavailable',
    reason,
    payload: null,
    canvas: null,
    message: label(locale, empty ? 'EMPTY' : 'UNAVAILABLE')
  });
}

/** @param {any} value */
function active(value) {
  return !(value === undefined || value === null || value === false || value === '');
}

/** @param {any} error @param {any} options */
function caught(error, options) {
  let locale = /** @type {'en'|'ja'|'zh'} */ ('en');
  try {
    locale = normalizeLocale(own(options, 'locale'));
  } catch {
    /* keep default */
  }
  return failure(error instanceof Stop ? error.reason : 'invalid', locale);
}

/** @param {any} result */
function unsafe(result) {
  if (result === false) return false;
  try {
    if (result && (typeof result === 'object' || typeof result === 'function') &&
        typeof result.then === 'function') {
      Promise.resolve(result).catch(() => {});
    }
  } catch {
    /* treat as unsafe */
  }
  return true;
}

/** @param {any} options @param {'en'|'ja'|'zh'} locale */
function safety(options, locale) {
  const extraText = own(options, 'checkCrisis');
  const extraRoute = own(options, 'checkCrisisRoute');
  if (extraText !== undefined && typeof extraText !== 'function') stop('crisis');
  if (extraRoute !== undefined && typeof extraRoute !== 'function') stop('crisis');

  /** @param {string} text */
  function checkText(text) {
    try {
      const input = { text, locale };
      if (unsafe(isInnerMirrorCrisis(input))) stop('crisis');
      if (extraText && unsafe(/** @type {any} */ (extraText)(input))) stop('crisis');
    } catch {
      stop('crisis');
    }
  }

  /** @param {any} route */
  function checkRoute(route) {
    try {
      if (unsafe(isInnerMirrorCrisisRoute(route))) stop('crisis');
      if (extraRoute && unsafe(/** @type {any} */ (extraRoute)(route))) stop('crisis');
    } catch {
      stop('crisis');
    }
  }
  return { checkText, checkRoute };
}

/** @param {any} year @param {any} month @param {any} day */
function validDay(year, month, day) {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (y < 1 || m < 1 || m > 12 || d < 1) return false;
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return d <= days[m - 1];
}

/** @param {any} value */
function isDay(value) {
  if (typeof value !== 'string') return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return Boolean(m && validDay(m[1], m[2], m[3]));
}

/** @param {any} value @returns {Date|null} */
function parseTimestamp(value) {
  if (value instanceof Date) {
    const time = Date.prototype.getTime.call(value);
    return Number.isFinite(time) ? new Date(time) : null;
  }
  if (typeof value === 'number') {
    const date = new Date(value);
    return Number.isFinite(value) && Number.isFinite(date.getTime()) ? date : null;
  }
  if (typeof value !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!m || !validDay(m[1], m[2], m[3])) return null;
  if (Number(m[4]) > 23 || Number(m[5]) > 59 || Number(m[6]) > 59) return null;
  if (m[8] !== 'Z') {
    const offset = m[8].slice(1).split(':').map(Number);
    if (offset[0] > 23 || offset[1] > 59) return null;
  }
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

/** @param {Date} date @param {any} timeZone */
function dateParts(date, timeZone) {
  /** @type {Intl.DateTimeFormatOptions} */
  const format = {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', hourCycle: 'h23', calendar: 'gregory', numberingSystem: 'latn'
  };
  if (timeZone !== undefined) {
    if (typeof timeZone !== 'string' || !timeZone.trim()) stop('invalid');
    format.timeZone = timeZone;
  }
  const parts = new Intl.DateTimeFormat('en-US', format).formatToParts(date);
  /** @type {Row} */
  const out = {};
  for (const part of parts) out[part.type] = part.value;
  return {
    day: String(out.year).padStart(4, '0') + '-' + out.month + '-' + out.day,
    hour: Number(out.hour) % 24
  };
}

/** Same coarse periods as the existing practice-time buckets. @param {number} hour */
function periodForHour(hour) {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

/** @param {string} day @param {'en'|'ja'|'zh'} locale */
function formatDay(day, locale) {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(0);
  date.setUTCFullYear(y, m - 1, d);
  return new Intl.DateTimeFormat(INTL_LOCALES[locale], {
    year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC'
  }).format(date);
}

/** @param {string} text */
function clean(text) {
  return text
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ')
    .replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '')
    .replace(/\s+/gu, ' ')
    .trim();
}

/** @param {string} text */
function comparable(text) {
  return clean(text.normalize('NFKC')).toLowerCase();
}

/** @param {string} key */
function keyName(key) {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Inspect bounded plain data. User text is checked before any field is selected.
 * Sensitive values are retained only locally to reject accidental copies.
 * @param {{value: any, sensitive: boolean}[]} roots
 * @param {ReturnType<typeof safety>} guard
 */
function inspect(roots, guard) {
  /** @type {Set<string>} */
  const secrets = new Set();
  const seenPublic = new WeakSet();
  const seenPrivate = new WeakSet();
  let visited = 0;

  /** @param {any} value @param {number} depth @param {boolean} sensitive */
  function walk(value, depth, sensitive) {
    if (value === null || value === undefined) return;
    if (++visited > 1000 || depth > 8) stop('invalid');
    if (typeof value === 'string') {
      if (value.length > 20000) stop('invalid');
      guard.checkText(value);
      const normalized = clean(value.normalize('NFKC'));
      if (normalized !== value && normalized) guard.checkText(normalized);
      if (sensitive) {
        const secret = comparable(value);
        if (secret) secrets.add(secret);
      }
      return;
    }
    if (typeof value === 'number') {
      if (sensitive && Number.isFinite(value)) secrets.add(String(value));
      return;
    }
    if (typeof value !== 'object' || value instanceof Date) return;
    if (!Array.isArray(value) && !isRecord(value)) return;
    const seen = sensitive ? seenPrivate : seenPublic;
    if (seen.has(value)) return;
    seen.add(value);
    for (const key of Object.keys(value)) {
      const item = own(value, key);
      const normalizedKey = keyName(key);
      if (CRISIS_FLAGS.some((flag) => keyName(flag) === normalizedKey) && active(item)) {
        stop('crisis');
      }
      if (ROUTE_FIELDS.includes(key)) guard.checkRoute(item);
      if (['type', 'kind', 'source', 'category'].includes(key) && typeof item === 'string' &&
          keyName(item) === 'crisis') stop('crisis');
      const childSensitive = sensitive || SENSITIVE_KEYS.has(normalizedKey) ||
        (normalizedKey === 'id' && depth > 0);
      walk(item, depth + 1, childSensitive);
    }
  }

  for (const root of roots) walk(root.value, 0, root.sensitive);
  return secrets;
}

/** @param {string} text @param {Set<string>} secrets */
function leaks(text, secrets) {
  const candidate = comparable(text);
  for (const secret of secrets) {
    if (/^[a-z0-9_-]+$/i.test(secret)) {
      const escaped = secret.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
      if (new RegExp('(?:^|[^a-z0-9])' + escaped + '(?:$|[^a-z0-9])', 'i').test(candidate)) {
        return true;
      }
    } else if (candidate.includes(secret)) {
      return true;
    }
  }
  return false;
}

/** @param {any} value */
function validCount(value) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 1000000;
}

/** @template T @param {T} value @returns {T} */
function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

/**
 * Build an anonymous offline share payload from a completed memorial summary.
 * The #2885 reflectionLine is personal and is included only when the user
 * explicitly chooses options.shareReflection === true.
 *
 * @param {unknown} summary
 * @param {{
 *   locale?: string,
 *   timeZone?: string,
 *   includeFooter?: boolean,
 *   voluntaryPhrase?: string,
 *   shareReflection?: boolean,
 *   checkCrisis?: (input: {text: string, locale: string}) => boolean,
 *   checkCrisisRoute?: (route: any) => boolean
 * }} [options]
 */
export function buildQuietCircleMemorialSharePayload(summary, options = {}) {
  try {
    if (!isRecord(options)) stop('invalid');
    const locale = normalizeLocale(own(options, 'locale'));
    if (summary === undefined || summary === null || summary === '') stop('empty');

    let input = summary;
    if (typeof summary === 'string') {
      if (summary.length > 100000) stop('invalid');
      input = JSON.parse(summary);
    }
    if (Array.isArray(input)) stop(input.length === 0 ? 'empty' : 'invalid');
    if (!isRecord(input)) stop('invalid');
    const s = /** @type {Row} */ (input);
    if (Object.keys(s).length === 0) stop('empty');

    const guard = safety(options, locale);
    const optionPhrase = own(options, 'voluntaryPhrase');
    const secrets = inspect([
      { value: s, sensitive: false },
      { value: optionPhrase, sensitive: false }
    ], guard);

    for (const key of ['type', 'kind', 'source', 'category']) {
      const tag = own(s, key);
      if (typeof tag === 'string' && PRIVATE_TAGS.has(keyName(tag))) stop('invalid');
    }
    if (active(own(s, 'deleted')) || active(own(s, 'cancelled')) || active(own(s, 'canceled'))) {
      stop('not_completed');
    }

    let completed = false;
    const completedFlag = own(s, 'completed');
    if (completedFlag !== undefined) {
      if (completedFlag !== true) stop('not_completed');
      completed = true;
    }
    for (const key of ['status', 'state', 'phase']) {
      const value = own(s, key);
      if (value !== undefined && value !== null) {
        if (typeof value !== 'string' || !COMPLETED.has(value.toLowerCase())) stop('not_completed');
        completed = true;
      }
    }

    const completedAt = own(s, 'completedAt');
    /** @type {Date|null} */
    let completedDate = null;
    if (completedAt !== undefined && completedAt !== null && completedAt !== '') {
      completedDate = parseTimestamp(completedAt);
      if (!completedDate) stop('invalid');
      completed = true;
    }
    if (!completed) stop('not_completed');

    const participantCount = own(s, 'participantCount');
    if (participantCount === undefined || participantCount === null) stop('empty');
    if (!validCount(participantCount)) stop('invalid');
    if (participantCount === 0) stop('empty');

    const timeZone = own(options, 'timeZone') ?? own(s, 'timeZone');
    const parts = completedDate ? dateParts(completedDate, timeZone) : null;

    let period = own(s, 'timeOfDay');
    if (period === undefined) period = own(s, 'period');
    if (period !== undefined && period !== null) {
      if (typeof period !== 'string' || !PERIODS.has(period)) stop('invalid');
    } else {
      period = parts ? periodForHour(parts.hour) : null;
    }

    /** @type {{start: string, end: string}|null} */
    let dateWindow = null;
    const rawWindow = own(s, 'dateWindow');
    if (rawWindow !== undefined && rawWindow !== null) {
      if (!isRecord(rawWindow)) stop('invalid');
      const start = own(rawWindow, 'start');
      const end = own(rawWindow, 'end');
      if (!isDay(start) || !isDay(end) || start > end) stop('invalid');
      dateWindow = { start, end };
    } else if (parts) {
      dateWindow = { start: parts.day, end: parts.day };
    }
    if (!period && !dateWindow) stop('invalid');

    /** @type {string[]} */
    const timePieces = [];
    if (dateWindow) {
      const start = formatDay(dateWindow.start, locale);
      const end = formatDay(dateWindow.end, locale);
      timePieces.push(dateWindow.start === dateWindow.end ? start : start + ' – ' + end);
    }
    if (period) {
      timePieces.push(label(locale, /** @type {keyof typeof FALLBACK} */ (period.toUpperCase())));
    }
    const timeLabel = timePieces.join(' · ');

    const reflection = own(s, 'reflectionLine');
    const shareReflection = own(options, 'shareReflection') === true;
    let rawPhrase;
    if (optionPhrase !== undefined) rawPhrase = optionPhrase;
    else if (own(s, 'voluntaryPhrase') !== undefined) rawPhrase = own(s, 'voluntaryPhrase');
    else if (shareReflection) rawPhrase = reflection;

    let phrase = '';
    let phraseOmitted = false;
    if (rawPhrase !== undefined && rawPhrase !== null && rawPhrase !== '') {
      if (typeof rawPhrase !== 'string') {
        phraseOmitted = true;
      } else {
        const text = clean(rawPhrase);
        const comparison = comparable(text);
        const privatePhrase =
          own(s, 'privatePhrase') === true || own(s, 'phraseVisibility') === 'private';
        const copiesPrivateReflection =
          !shareReflection && typeof reflection === 'string' && comparable(reflection).length > 0 &&
          (comparison === comparable(reflection) ||
            (Array.from(comparable(reflection)).length >= 4 && comparison.includes(comparable(reflection))));
        if (text && (
          privatePhrase ||
          copiesPrivateReflection ||
          Array.from(text).length > QUIET_CIRCLE_MEMORIAL_SHARE_PHRASE_MAX ||
          leaks(text, secrets) ||
          EXCLUDED_PHRASE_PATTERNS.some((pattern) => pattern.test(comparison))
        )) {
          phraseOmitted = true;
        } else {
          phrase = text;
        }
      }
    }

    const kicker = label(locale, 'KICKER');
    const title = label(locale, 'TITLE');
    const peopleLabel = participantCount === 1
      ? label(locale, 'PEOPLE_ONE')
      : label(locale, 'PEOPLE').replace('{count}', String(participantCount));
    const includeFooter = own(options, 'includeFooter') === true ? true : SOCIAL_SHARE_FOOTER_DEFAULT;

    for (const line of [kicker, title, peopleLabel, timeLabel, phrase]) {
      if (line) guard.checkText(line);
    }

    const lines = [peopleLabel, timeLabel, ...(phrase ? [phrase] : [])];
    const payload = freeze({
      locale,
      theme: QUIET_CIRCLE_MEMORIAL_SHARE_THEME.name,
      style: QUIET_CIRCLE_MEMORIAL_SHARE_THEME,
      aspect: '4:5',
      width: INSTAGRAM_4X5_WIDTH,
      height: INSTAGRAM_4X5_HEIGHT,
      kicker,
      title,
      participantCount,
      peopleLabel,
      timeOfDay: period,
      dateWindow,
      timeLabel,
      phrase,
      lines,
      text: lines.join('\n'),
      url: '',
      filename: FILENAME,
      includeFooter,
      defaultIncludeFooter: includeFooter,
      footerText: includeFooter ? SOCIAL_SHARE_FOOTER_TEXT : ''
    });
    trusted.set(payload, { guard });
    return freeze({
      ok: true,
      status: 'ready',
      payload,
      phraseOmitted,
      message: phraseOmitted ? label(locale, 'PHRASE_OMITTED') : ''
    });
  } catch (error) {
    return caught(error, options);
  }
}

/** @param {any} input @returns {Row} */
function resolvePayload(input) {
  let payload = input;
  if (isRecord(input) && !trusted.has(input)) {
    const nested = own(input, 'payload');
    if (nested && trusted.has(nested)) payload = nested;
  }
  if (!payload || typeof payload !== 'object' || !trusted.has(payload)) stop('invalid');
  const { guard } = trusted.get(payload);
  for (const line of [payload.kicker, payload.title, ...payload.lines]) {
    if (line) guard.checkText(line);
  }
  return payload;
}

/** @param {any} options @param {Row} payload */
function footerChoice(options, payload) {
  const choice = own(options, 'includeFooter');
  return choice === undefined ? payload.includeFooter === true : choice === true;
}

/** @param {any} options @returns {any} */
function elementFactory(options) {
  const factory = own(options, 'createElement');
  if (factory !== undefined) {
    if (typeof factory !== 'function') stop('unavailable');
    return factory;
  }
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    return document.createElement.bind(document);
  }
  return null;
}

/** @param {string} text @param {string} locale @returns {string[]} */
function segments(text, locale) {
  if (typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter(INTL_LOCALES[locale], { granularity: 'word' });
    const result = [];
    // Keep Latin words with punctuation together and split Japanese into words.
    for (const part of segmenter.segment(text)) result.push(part.segment);
    return result;
  }
  return text.match(/\s+|[A-Za-z0-9]+|[^\s]/gu) || [];
}

/** @param {any} ctx @param {string} text @param {number} size */
function measure(ctx, text, size) {
  if (typeof ctx.measureText === 'function') {
    try {
      ctx.font = ctx.font;
      const previous = ctx.font;
      ctx.font = '400 ' + size + 'px system-ui, -apple-system, sans-serif';
      const width = ctx.measureText(text).width;
      ctx.font = previous;
      if (Number.isFinite(width)) return width;
    } catch {
      /* use a conservative estimate */
    }
  }
  return Array.from(text).reduce(
    (sum, char) => sum + (/[^\u0000-\u00ff]/u.test(char) ? size : size * 0.62),
    0
  );
}

/** @param {any} ctx @param {string} text @param {number} maxWidth @param {number} size @param {string} locale */
function wrap(ctx, text, maxWidth, size, locale) {
  /** @type {string[]} */
  const lines = [];
  let line = '';
  for (const part of segments(text, locale)) {
    if (/^\s+$/u.test(part)) {
      if (line) line += ' ';
      continue;
    }
    if (line && measure(ctx, (line + part).trimEnd(), size) > maxWidth) {
      lines.push(line.trimEnd());
      line = '';
    }
    if (measure(ctx, part, size) > maxWidth) {
      for (const char of Array.from(part)) {
        if (line && measure(ctx, line + char, size) > maxWidth) {
          lines.push(line.trimEnd());
          line = '';
        }
        line += char;
      }
    } else {
      line += part;
    }
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

/** @param {Row} payload @param {any} createElement */
function drawSource(payload, createElement) {
  if (!createElement) stop('unavailable');
  const canvas = createElement('canvas');
  if (!canvas) stop('unavailable');
  canvas.width = 936;
  canvas.height = 1100;
  const ctx = canvas.getContext?.('2d');
  if (!ctx) stop('unavailable');
  const style = QUIET_CIRCLE_MEMORIAL_SHARE_THEME;
  ctx.fillStyle = style.paper;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  /** @param {string} line @param {number} y @param {number} size @param {string} color @param {number} [weight] */
  function draw(line, y, size, color, weight = 400) {
    ctx.fillStyle = color;
    ctx.font = weight + ' ' + size + 'px system-ui, -apple-system, sans-serif';
    ctx.fillText(line, canvas.width / 2, y);
  }

  draw(payload.kicker, 170, 34, style.secondaryInk);
  wrap(ctx, payload.title, 800, 58, payload.locale)
    .forEach((line, index) => draw(line, 280 + index * 76, 58, style.ink, 600));

  ctx.fillStyle = style.accent;
  ctx.fillRect(canvas.width / 2 - 70, 430, 140, 2);

  wrap(ctx, payload.peopleLabel, 800, 44, payload.locale)
    .forEach((line, index) => draw(line, 515 + index * 60, 44, style.ink, 500));
  wrap(ctx, payload.timeLabel, 800, 34, payload.locale)
    .forEach((line, index) => draw(line, 650 + index * 48, 34, style.secondaryInk));

  if (payload.phrase) {
    let size = 40;
    let lines = wrap(ctx, payload.phrase, 780, size, payload.locale);
    while (lines.length > 5 && size > 20) {
      size -= 2;
      lines = wrap(ctx, payload.phrase, 780, size, payload.locale);
    }
    lines.forEach((line, index) => draw(line, 790 + index * (size + 16), size, style.ink));
  }
  return canvas;
}

/** @param {Row} payload @param {any} createElement @param {boolean} includeFooter */
function drawFinal(payload, createElement, includeFooter) {
  const source = drawSource(payload, createElement);
  const canvas = composeInstagram4x5Canvas({ source, includeFooter, createElement });
  if (!canvas) stop('unavailable');
  return canvas;
}

/** @param {any} input */
function localeOptions(input) {
  try {
    if (input && typeof input === 'object') {
      if (trusted.has(input)) return { locale: input.locale };
      const nested = own(input, 'payload');
      if (nested && trusted.has(nested)) return { locale: nested.locale };
    }
  } catch {
    /* keep default */
  }
  return {};
}

/**
 * Render the final 1080×1350 warm rice-paper card.
 * @param {any} input
 * @param {{createElement?: any, includeFooter?: boolean}} [options]
 */
export function renderQuietCircleMemorialShareCanvas(input, options = {}) {
  try {
    if (!isRecord(options)) stop('invalid');
    const payload = resolvePayload(input);
    const includeFooter = footerChoice(options, payload);
    const canvas = drawFinal(payload, elementFactory(options), includeFooter);
    return { ok: true, status: 'ready', canvas, includeFooter, payload };
  } catch (error) {
    return caught(error, localeOptions(input));
  }
}

/**
 * Create an in-memory PNG. Does not download, copy or open any sharing surface.
 * @param {any} input
 * @param {{createElement?: any, includeFooter?: boolean, deps?: any}} [options]
 */
export async function exportQuietCircleMemorialSharePng(input, options = {}) {
  try {
    if (!isRecord(options)) stop('invalid');
    const rendered = renderQuietCircleMemorialShareCanvas(input, options);
    if (!rendered.ok) return rendered;
    const deps = own(options, 'deps') ?? {};
    if (!isRecord(deps)) stop('invalid');
    const blob = await canvasToPngBlob(/** @type {any} */ (rendered.canvas), deps);
    if (!blob) stop('unavailable');
    return {
      ok: true,
      status: 'ready',
      blob,
      dataUrl: canvasToPngDataUrl(/** @type {any} */ (rendered.canvas)),
      canvas: rendered.canvas,
      filename: FILENAME,
      includeFooter: rendered.includeFooter,
      payload: rendered.payload
    };
  } catch (error) {
    return caught(error, localeOptions(input));
  }
}

/**
 * Perform one explicitly requested share action through the #30 K1 core.
 * @param {string} action
 * @param {any} input
 * @param {{createElement?: any, includeFooter?: boolean, deps?: any}} [options]
 */
export async function runQuietCircleMemorialShareAction(action, input, options = {}) {
  try {
    if (!isRecord(options)) stop('invalid');
    if (!SOCIAL_SHARE_ACTIONS.includes(action)) stop('invalid');
    const payload = resolvePayload(input);
    const includeFooter = footerChoice(options, payload);
    const createElement = elementFactory(options);
    const deps = own(options, 'deps') ?? {};
    if (!isRecord(deps)) stop('invalid');

    // Instagram performs its own composition and draws the footer.
    const canvas = action === 'instagram'
      ? drawSource(payload, createElement)
      : drawFinal(payload, createElement, includeFooter);
    const result = await runSocialShareAction(/** @type {any} */ (action), /** @type {any} */ ({
      canvas,
      includeFooter,
      overlayFooter: false,
      createElement,
      title: payload.title,
      text: payload.text,
      url: '',
      filename: FILENAME,
      deps
    }));
    if (!result || !result.ok) {
      return { ...failure('unavailable', payload.locale), action };
    }
    return {
      ok: true,
      status: 'ready',
      action,
      canvas: result.canvas,
      includeFooter,
      payload
    };
  } catch (error) {
    return caught(error, localeOptions(input));
  }
}

/**
 * Options compatible with the #30 K1 share sheet and runSocialShareAction.
 * The custom runAction keeps the share sheet from drawing the footer twice.
 * @param {any} input
 * @param {{createElement?: any}} [options]
 */
export function createQuietCircleMemorialShareOptions(input, options = {}) {
  try {
    if (!isRecord(options)) stop('invalid');
    const payload = resolvePayload(input);
    const factory = own(options, 'createElement');
    if (factory !== undefined && typeof factory !== 'function') stop('invalid');

    /** @param {{includeFooter?: boolean}} [choice] */
    const renderCanvas = (choice = {}) => {
      try {
        const includeFooter = Boolean(choice) && own(choice, 'includeFooter') === true;
        const result = renderQuietCircleMemorialShareCanvas(payload, {
          includeFooter,
          ...(factory ? { createElement: factory } : {})
        });
        return result.ok ? result.canvas : null;
      } catch {
        return null;
      }
    };

    return {
      ok: true,
      status: 'ready',
      shareOptions: {
        locale: payload.locale,
        title: payload.title,
        text: payload.text,
        url: '',
        filename: FILENAME,
        includeFooter: payload.includeFooter,
        defaultIncludeFooter: payload.includeFooter,
        renderCanvas,
        /** @param {string} action @param {any} [actionOptions] */
        runAction: async (action, actionOptions = {}) => {
          try {
            const enabled = isRecord(actionOptions) && own(actionOptions, 'includeFooter') === true;
            const creator = factory || (isRecord(actionOptions) ? own(actionOptions, 'createElement') : undefined);
            const deps = isRecord(actionOptions) ? own(actionOptions, 'deps') : undefined;
            return await runQuietCircleMemorialShareAction(action, payload, {
              includeFooter: enabled,
              ...(creator ? { createElement: creator } : {}),
              ...(deps ? { deps } : {})
            });
          } catch (error) {
            return caught(error, { locale: payload.locale });
          }
        }
      }
    };
  } catch (error) {
    return caught(error, localeOptions(input));
  }
}
