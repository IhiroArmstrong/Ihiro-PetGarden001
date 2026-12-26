/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * UGC × Focus Circle bridge — pure core (queue #15, #649 / #650).
 *
 * No UI, storage, or network. Future UI wiring calls these few functions:
 *   1. validateCustomRitualCircleShareSteps — empty-steps share pre-check with a
 *      gentle locale key ("at least one step is required").
 *   2. buildCustomRitualCircleShareCard / parseCustomRitualCircleShareCard —
 *      lightweight share card + short sentence for sharing a custom ritual
 *      into a Focus Circle, with strict sanitizing and length caps.
 *   3. buildCustomRitualCircleWitnessPayload — post-practice witness_leave
 *      payload aligned with the existing Focus Circle witness contract.
 *
 * Every export is total: malformed, oversized, null, or non-string input
 * returns a structured result and never throws.
 *
 * @see docs/task-briefs/task-circle-share-infrastructure.md
 */

import {
  CUSTOM_RITUAL_MAX_STEPS,
  CUSTOM_RITUAL_TITLE_MAX,
  validateStepsForWrite
} from './customRitual/customRitualSchema.js';
import { isCustomRitualShareId } from './customRitual/customRitualSharePayload.js';
import { creditSecondsForCustomRitualSteps } from './customRitual/customRitualPracticeCredit.js';
import {
  FOCUS_CIRCLE_WITNESS_MIN_SESSION_SECONDS,
  isWitnessEligibleSession
} from './focusCircleWitness.js';
import { isWitnessLeavePhraseKey } from './focusCircleWitnessPhrases.js';
import { FOCUS_CIRCLE_SCHEMA_VERSION } from './focusCircleMembership.js';

/** Gentle error code for sharing a practice that has no usable step. */
export const CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS = 'empty_steps';
/** Locale key (slice `custom-ritual-circle-bridge.json`) for the empty-steps hint. */
export const CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS_LOCALE_KEY =
  'CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS';

export const CUSTOM_RITUAL_CIRCLE_SHARE_REJECT = Object.freeze({
  EMPTY_STEPS: CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS,
  INVALID_STEPS: 'invalid_steps',
  TOO_MANY_STEPS: 'too_many_steps',
  INVALID_TITLE: 'invalid_title',
  INVALID_SHARE_CODE: 'invalid_share_code',
  INVALID_INPUT: 'invalid_input',
  TOO_LARGE: 'input_too_large',
  NOT_A_CARD: 'not_a_card'
});

export const CUSTOM_RITUAL_CIRCLE_WITNESS_REJECT = Object.freeze({
  NOT_COMPLETED: 'not_completed',
  LEFT_EARLY: 'left_early',
  TOO_SHORT: 'too_short',
  BAD_PHRASE: 'bad_phrase',
  NO_MEMBERSHIP: 'no_membership',
  INVALID_INPUT: 'invalid_input'
});

export const CUSTOM_RITUAL_CIRCLE_CARD_KIND = 'custom-ritual-circle-card';
export const CUSTOM_RITUAL_CIRCLE_CARD_VERSION = 1;
/** Marker that opens every share sentence, so a paste can be recognized. */
export const CUSTOM_RITUAL_CIRCLE_CARD_MARKER = 'Samatia Practice';
export const CUSTOM_RITUAL_CIRCLE_CARD_SEPARATOR = ' · ';
export const CUSTOM_RITUAL_CIRCLE_CARD_TITLE_MAX = CUSTOM_RITUAL_TITLE_MAX;
export const CUSTOM_RITUAL_CIRCLE_CARD_MAX_MINUTES = 24 * 60;
/** Longest pasted text the parser will scan. */
export const CUSTOM_RITUAL_CIRCLE_CARD_PARSE_MAX_CHARS = 2000;
export const CUSTOM_RITUAL_CIRCLE_ID_MAX = 128;

const CARD_LOCALES = Object.freeze(['en', 'zh', 'ja']);

const MINUTE_LABEL = Object.freeze({
  en: (n) => `${n} min`,
  zh: (n) => `${n} 分钟`,
  ja: (n) => `${n} 分`
});

const CODE_LABEL = Object.freeze({
  en: 'Share code',
  zh: '分享码',
  ja: '共有コード'
});

const SENTENCE_HEAD = Object.freeze({
  en: (title) => `I made a practice on Samatia: “${title}”`,
  zh: (title) => `我在 Samatia 做了一个练习：「${title}」`,
  ja: (title) => `Samatia で練習をつくりました：「${title}」`
});

// Control chars, DEL/C1, zero-width, bidi controls, word joiner, BOM, line/para separators.
const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g;
const INVISIBLE_CHARS_RE =
  /[\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF\uFFF9-\uFFFB]/g;
const MARKUP_RE = /<[^>]*>/g;

/**
 * @param {unknown} locale
 * @returns {'en' | 'zh' | 'ja'}
 */
export function normalizeCustomRitualCircleLocale(locale) {
  if (typeof locale !== 'string') return 'en';
  const lang = locale.trim().toLowerCase();
  if (lang === 'ja' || lang.startsWith('ja-')) return 'ja';
  if (lang === 'zh' || lang.startsWith('zh-')) return 'zh';
  return 'en';
}

/**
 * Strip markup, control, zero-width and bidi characters; collapse whitespace.
 * Non-strings (except finite numbers) become ''.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCustomRitualCircleText(value) {
  let raw;
  if (typeof value === 'string') raw = value;
  else if (typeof value === 'number' && Number.isFinite(value)) raw = String(value);
  else return '';
  return raw
    .replace(MARKUP_RE, ' ')
    .replace(INVISIBLE_CHARS_RE, '')
    .replace(CONTROL_CHARS_RE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Title for a card: sanitized, separators and quote marks removed so the
 * sentence stays parseable, capped at the ritual title limit.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCustomRitualCircleTitle(value) {
  const clean = sanitizeCustomRitualCircleText(value)
    .replace(/[·•|｜「」“”"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(clean).slice(0, CUSTOM_RITUAL_CIRCLE_CARD_TITLE_MAX).join('');
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function sanitizeId(value) {
  if (typeof value !== 'string') return '';
  return value.replace(INVISIBLE_CHARS_RE, '').replace(CONTROL_CHARS_RE, '').replace(/\s+/g, '').slice(0, CUSTOM_RITUAL_CIRCLE_ID_MAX);
}

/**
 * Steps that would survive a write, or null when the list itself is unusable.
 * @param {unknown} ritual
 * @returns {{ steps: object[] | null, reason: string | null }}
 */
function usableSteps(ritual) {
  if (!ritual || typeof ritual !== 'object' || Array.isArray(ritual)) {
    return { steps: null, reason: CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.INVALID_INPUT };
  }
  const steps = /** @type {Record<string, unknown>} */ (ritual).steps;
  if (steps == null) return { steps: [], reason: null };
  if (!Array.isArray(steps)) {
    return { steps: null, reason: CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.INVALID_STEPS };
  }
  if (steps.length > CUSTOM_RITUAL_MAX_STEPS) {
    return { steps: null, reason: CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.TOO_MANY_STEPS };
  }
  const checked = validateStepsForWrite(steps);
  if (checked.ok) return { steps: checked.steps, reason: null };
  // Mixed lists: keep only steps that normalize on their own.
  const kept = [];
  for (const step of steps) {
    const one = validateStepsForWrite([step]);
    if (one.ok) kept.push(...one.steps);
  }
  return { steps: kept, reason: null };
}

/**
 * Pre-share check: a custom ritual needs at least one usable step.
 * Empty / missing / all-invalid steps → gentle `empty_steps` + locale key.
 * @param {unknown} ritual
 * @returns {{ ok: boolean, code: string | null, localeKey: string | null, stepCount: number }}
 */
export function validateCustomRitualCircleShareSteps(ritual) {
  try {
    const { steps, reason } = usableSteps(ritual);
    if (steps && steps.length > 0) {
      return { ok: true, code: null, localeKey: null, stepCount: steps.length };
    }
    if (reason && reason !== CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.INVALID_INPUT) {
      return { ok: false, code: reason, localeKey: null, stepCount: 0 };
    }
    return {
      ok: false,
      code: CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS,
      localeKey: CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS_LOCALE_KEY,
      stepCount: 0
    };
  } catch {
    return {
      ok: false,
      code: CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS,
      localeKey: CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS_LOCALE_KEY,
      stepCount: 0
    };
  }
}

/**
 * Planned practice length in whole minutes (same seconds as practice credit).
 * @param {unknown} steps
 * @returns {number}
 */
export function customRitualCircleDurationMinutes(steps) {
  try {
    const seconds = creditSecondsForCustomRitualSteps(steps);
    if (!Number.isFinite(seconds) || seconds <= 0) return 0;
    return Math.min(
      CUSTOM_RITUAL_CIRCLE_CARD_MAX_MINUTES,
      Math.max(0, Math.round(seconds / 60))
    );
  } catch {
    return 0;
  }
}

/**
 * @param {unknown} value
 * @returns {number | null}
 */
function normalizeMinutes(value) {
  if (value == null || value === '') return null;
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value.trim()) : NaN;
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.min(CUSTOM_RITUAL_CIRCLE_CARD_MAX_MINUTES, Math.round(n));
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function normalizeShareCode(value) {
  if (typeof value !== 'string') return '';
  return value.replace(INVISIBLE_CHARS_RE, '').replace(CONTROL_CHARS_RE, '').replace(/\s+/g, '');
}

/**
 * @param {{ title: string, durationMinutes: number, shareCode: string }} card
 * @param {'en' | 'zh' | 'ja'} locale
 */
function formatSentence(card, locale) {
  const parts = [
    SENTENCE_HEAD[locale](card.title),
    MINUTE_LABEL[locale](card.durationMinutes)
  ];
  if (card.shareCode) parts.push(`${CODE_LABEL[locale]} ${card.shareCode}`);
  return parts.join(CUSTOM_RITUAL_CIRCLE_CARD_SEPARATOR);
}

/**
 * Build a lightweight share card + short sentence for a custom ritual.
 *
 * @param {unknown} ritual stored custom ritual ({ title, steps, ... })
 * @param {{ shareCode?: unknown, locale?: unknown, durationMinutes?: unknown }} [options]
 * @returns {{
 *   ok: boolean,
 *   code: string | null,
 *   localeKey: string | null,
 *   card: null | {
 *     kind: string,
 *     version: number,
 *     title: string,
 *     durationMinutes: number,
 *     stepCount: number,
 *     shareCode: string,
 *     locale: 'en' | 'zh' | 'ja'
 *   },
 *   text: string
 * }}
 */
export function buildCustomRitualCircleShareCard(ritual, options = {}) {
  const fail = (code, localeKey = null) => ({ ok: false, code, localeKey, card: null, text: '' });
  try {
    const opts = options && typeof options === 'object' ? options : {};
    const stepsCheck = validateCustomRitualCircleShareSteps(ritual);
    if (!stepsCheck.ok) return fail(stepsCheck.code, stepsCheck.localeKey);

    const src = /** @type {Record<string, unknown>} */ (ritual);
    const title = sanitizeCustomRitualCircleTitle(src.title);
    if (!title) return fail(CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.INVALID_TITLE);

    let shareCode = '';
    if (opts.shareCode != null && opts.shareCode !== '') {
      shareCode = normalizeShareCode(opts.shareCode);
      if (!isCustomRitualShareId(shareCode)) {
        return fail(CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.INVALID_SHARE_CODE);
      }
    }

    const override = normalizeMinutes(opts.durationMinutes);
    const durationMinutes =
      override ?? customRitualCircleDurationMinutes(usableSteps(ritual).steps);
    const locale = normalizeCustomRitualCircleLocale(opts.locale);
    const card = {
      kind: CUSTOM_RITUAL_CIRCLE_CARD_KIND,
      version: CUSTOM_RITUAL_CIRCLE_CARD_VERSION,
      title,
      durationMinutes,
      stepCount: stepsCheck.stepCount,
      shareCode,
      locale
    };
    return { ok: true, code: null, localeKey: null, card, text: formatSentence(card, locale) };
  } catch {
    return fail(CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.INVALID_INPUT);
  }
}

const MINUTES_RE = /^(\d{1,6})\s*(?:min|分钟|分鐘|分)$/i;
const CODE_RE = /^(?:Share code|分享码|分享碼|共有コード)\s+([A-Za-z0-9]+)$/i;
const HEAD_RES = [
  /^I made a practice on Samatia:\s*[“"](.+)[”"]$/i,
  /^我在 Samatia 做了一个练习：\s*[「"](.+)[」"]$/,
  /^我在 Samatia 做了一個練習：\s*[「"](.+)[」"]$/,
  /^Samatia で練習をつくりました：\s*[「"](.+)[」"]$/
];

/**
 * Parse a pasted share sentence (any of en / zh / ja) back into card fields.
 * Never throws. Returns `{ ok: false, code }` for non-card text.
 * @param {unknown} raw
 * @returns {{ ok: boolean, code: string | null, title: string, durationMinutes: number, shareCode: string }}
 */
export function parseCustomRitualCircleShareCard(raw) {
  const fail = (code) => ({ ok: false, code, title: '', durationMinutes: 0, shareCode: '' });
  try {
    if (typeof raw !== 'string') return fail(CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.INVALID_INPUT);
    if (raw.length > CUSTOM_RITUAL_CIRCLE_CARD_PARSE_MAX_CHARS) {
      return fail(CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.TOO_LARGE);
    }
    const text = sanitizeCustomRitualCircleText(raw);
    if (!text) return fail(CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.NOT_A_CARD);
    const parts = text.split(/\s*·\s*/).map((p) => p.trim()).filter(Boolean);
    if (parts.length < 2 || parts.length > 3) {
      return fail(CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.NOT_A_CARD);
    }
    let title = '';
    for (const re of HEAD_RES) {
      const m = re.exec(parts[0]);
      if (m) {
        title = sanitizeCustomRitualCircleTitle(m[1]);
        break;
      }
    }
    if (!title) return fail(CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.NOT_A_CARD);

    const mm = MINUTES_RE.exec(parts[1]);
    if (!mm) return fail(CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.NOT_A_CARD);
    const durationMinutes = normalizeMinutes(mm[1]);
    if (durationMinutes == null) return fail(CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.NOT_A_CARD);

    let shareCode = '';
    if (parts.length === 3) {
      const cm = CODE_RE.exec(parts[2]);
      if (!cm || !isCustomRitualShareId(cm[1])) {
        return fail(CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.INVALID_SHARE_CODE);
      }
      shareCode = cm[1];
    }
    return { ok: true, code: null, title, durationMinutes, shareCode };
  } catch {
    return fail(CUSTOM_RITUAL_CIRCLE_SHARE_REJECT.INVALID_INPUT);
  }
}

/**
 * Witness-leave payload after a completed custom ritual, shaped exactly like
 * the existing `postFocusCircleWitness` `witness_leave` body:
 * `{ schemaVersion, action: 'witness_leave', circleId, memberId, phraseKey }`.
 *
 * Eligibility mirrors the preset flow: completed, not left early, and the
 * practiced seconds reach FOCUS_CIRCLE_WITNESS_MIN_SESSION_SECONDS (60).
 * Seconds come from `elapsedSeconds` when given, else the planned step length.
 *
 * @param {unknown} input
 * @returns {{
 *   ok: boolean,
 *   eligible: boolean,
 *   reason: string | null,
 *   durationSeconds: number,
 *   payload: null | { schemaVersion: number, action: 'witness_leave', circleId: string, memberId: string, phraseKey: string }
 * }}
 */
export function buildCustomRitualCircleWitnessPayload(input) {
  const fail = (reason, eligible = false, durationSeconds = 0) => ({
    ok: false,
    eligible,
    reason,
    durationSeconds,
    payload: null
  });
  try {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return fail(CUSTOM_RITUAL_CIRCLE_WITNESS_REJECT.INVALID_INPUT);
    }
    const src = /** @type {Record<string, unknown>} */ (input);
    const view =
      src.view && typeof src.view === 'object'
        ? /** @type {Record<string, unknown>} */ (src.view)
        : src;
    if (view.leftEarly === true) return fail(CUSTOM_RITUAL_CIRCLE_WITNESS_REJECT.LEFT_EARLY);
    if (view.completed !== true) return fail(CUSTOM_RITUAL_CIRCLE_WITNESS_REJECT.NOT_COMPLETED);

    const ritual =
      src.ritual && typeof src.ritual === 'object'
        ? /** @type {Record<string, unknown>} */ (src.ritual)
        : null;
    const explicit = Number(src.elapsedSeconds);
    const durationSeconds =
      src.elapsedSeconds != null && Number.isFinite(explicit) && explicit >= 0
        ? Math.floor(explicit)
        : Math.max(0, Math.floor(creditSecondsForCustomRitualSteps(ritual?.steps) || 0));
    if (!isWitnessEligibleSession(durationSeconds)) {
      return fail(CUSTOM_RITUAL_CIRCLE_WITNESS_REJECT.TOO_SHORT, false, durationSeconds);
    }

    const phraseKey = typeof src.phraseKey === 'string' ? src.phraseKey.trim() : '';
    if (!isWitnessLeavePhraseKey(phraseKey)) {
      return fail(CUSTOM_RITUAL_CIRCLE_WITNESS_REJECT.BAD_PHRASE, true, durationSeconds);
    }

    const membership =
      src.membership && typeof src.membership === 'object'
        ? /** @type {Record<string, unknown>} */ (src.membership)
        : {};
    const circleId = sanitizeId(src.circleId) || sanitizeId(membership.circleId);
    const memberId = sanitizeId(src.memberId) || sanitizeId(membership.memberId);
    if (!circleId || !memberId) {
      return fail(CUSTOM_RITUAL_CIRCLE_WITNESS_REJECT.NO_MEMBERSHIP, true, durationSeconds);
    }

    return {
      ok: true,
      eligible: true,
      reason: null,
      durationSeconds,
      payload: {
        schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
        action: 'witness_leave',
        circleId,
        memberId,
        phraseKey
      }
    };
  } catch {
    return fail(CUSTOM_RITUAL_CIRCLE_WITNESS_REJECT.INVALID_INPUT);
  }
}

export { FOCUS_CIRCLE_WITNESS_MIN_SESSION_SECONDS };
export { CARD_LOCALES as CUSTOM_RITUAL_CIRCLE_CARD_LOCALES };
