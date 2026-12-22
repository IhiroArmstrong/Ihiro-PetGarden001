/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Voice command duration rules (Brief B · Slice 0).
 * English keyword + duration only. No model, no microphone, no start-session call.
 */

/** Fixed-length start, or open-ended count-up. */
export const VOICE_DURATION_MODES = Object.freeze({
  fixed: 'fixed',
  open: 'open'
});

const MAX_MINUTES = 24 * 60;
const POMODORO_MINUTES = 25;

const WORD_NUMBERS = Object.freeze({
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  fifteen: 15,
  twenty: 20,
  twentyfive: 25,
  thirty: 30,
  forty: 40,
  fortyfive: 45,
  fifty: 50,
  sixty: 60,
  ninety: 90
});

/**
 * @typedef {'start' | 'end' | 'ask_duration' | 'refuse' | 'unsupported'} VoiceCommandAction
 * @typedef {'fixed' | 'open'} VoiceDurationMode
 * @typedef {{
 *   action: VoiceCommandAction,
 *   durationMode?: VoiceDurationMode,
 *   minutes?: number,
 *   reason?: string
 * }} VoiceCommandParse
 */

/**
 * @param {unknown} text
 * @returns {VoiceCommandParse}
 */
export function parseVoiceCommandDuration(text) {
  const normalized = normalizeUtterance(text);
  if (!normalized) return { action: 'refuse', reason: 'empty' };
  if (isBareStopOrCancel(normalized)) {
    return { action: 'unsupported', reason: 'stop_not_in_v1' };
  }
  if (isEndSitPhrase(normalized)) {
    return { action: 'end' };
  }
  if (!hasFocusIntent(normalized)) {
    return { action: 'refuse', reason: 'unknown' };
  }

  if (hasSplitNumericNotation(text)) {
    // "2.5 hours", "1,440 minutes", "-5 minutes" or "25-30 minutes" lose their
    // separator during normalization and would otherwise start a wrong length.
    return { action: 'refuse', reason: 'ambiguous' };
  }
  const openEnded = hasOpenEndedMarker(normalized);
  const minutes = extractMinutes(normalized);
  if (minutes === 'ambiguous' || (openEnded && typeof minutes === 'number')) {
    return { action: 'refuse', reason: 'ambiguous' };
  }
  if (typeof minutes === 'number' && (minutes < 1 || minutes > MAX_MINUTES)) {
    return { action: 'refuse', reason: 'over_cap' };
  }
  if (openEnded) {
    return { action: 'start', durationMode: VOICE_DURATION_MODES.open };
  }
  if (typeof minutes === 'number') {
    return {
      action: 'start',
      durationMode: VOICE_DURATION_MODES.fixed,
      minutes
    };
  }
  if (hasPomodoro(normalized)) {
    return {
      action: 'start',
      durationMode: VOICE_DURATION_MODES.fixed,
      minutes: POMODORO_MINUTES
    };
  }
  return { action: 'ask_duration' };
}

/**
 * @param {unknown} text
 * @returns {string}
 */
function normalizeUtterance(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[-–—]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Decimal / grouped numbers, signed numbers and numeric ranges, detected on the
 * raw utterance because normalization turns "." "," and "-" into spaces.
 * Hyphens joining a number to a word ("25-minute") are not matched.
 * @param {unknown} text
 * @returns {boolean}
 */
function hasSplitNumericNotation(text) {
  const raw = String(text ?? '');
  return (
    /\d[.,]\d/.test(raw) ||
    /(^|[^\d])[.,]\d/.test(raw) ||
    /(^|[^\p{L}\p{N}_])[-\u2212]\s*\d/u.test(raw) ||
    /\d\s*[-\u2013\u2014]\s*\d/.test(raw)
  );
}

/**
 * @param {string} normalized
 * @returns {boolean}
 */
function isBareStopOrCancel(normalized) {
  return /^(please )?(stop|cancel)( please)?$/.test(normalized);
}

/**
 * Whole-utterance end phrases (Brief Slice 3). Not a substring of a start command.
 * @param {string} normalized
 * @returns {boolean}
 */
function isEndSitPhrase(normalized) {
  return (
    /^(please )?(im done|i am done)( please)?$/.test(normalized) ||
    /^(please )?end (this )?focus( please)?$/.test(normalized) ||
    /^(please )?rise( please)?$/.test(normalized)
  );
}

/**
 * @param {string} normalized
 * @returns {boolean}
 */
function hasFocusIntent(normalized) {
  return /\bfocus(?:ing)?\b/.test(normalized) || hasPomodoro(normalized);
}

/**
 * @param {string} normalized
 * @returns {boolean}
 */
function hasPomodoro(normalized) {
  return /\bpomodoro\b/.test(normalized);
}

/**
 * @param {string} normalized
 * @returns {boolean}
 */
function hasOpenEndedMarker(normalized) {
  return (
    /\bopen ended\b/.test(normalized) ||
    /\bno time limit\b/.test(normalized) ||
    /\bunlimited\b/.test(normalized)
  );
}

/**
 * @param {string} normalized
 * @returns {number | 'ambiguous' | null}
 */
function extractMinutes(normalized) {
  /** @type {number[]} */
  const found = [];

  const minuteRe = /\b(\d+|an|a|one|twenty five|forty five|fifteen|ten|thirty|forty|fifty|sixty|ninety|zero)\s+minutes?\b/g;
  const minRe = /\b(\d+)\s+mins?\b/g;
  const hourRe = /\b(\d+|an|a|one)\s+hours?\b/g;

  for (const match of normalized.matchAll(minuteRe)) {
    const n = tokenToNumber(match[1]);
    if (n == null) return 'ambiguous';
    found.push(n);
  }
  for (const match of normalized.matchAll(minRe)) {
    found.push(Number(match[1]));
  }
  for (const match of normalized.matchAll(hourRe)) {
    const n = tokenToNumber(match[1]);
    if (n == null) return 'ambiguous';
    found.push(n * 60);
  }

  const unique = [...new Set(found)];
  if (unique.length > 1) return 'ambiguous';
  if (unique.length === 1) return unique[0];
  return null;
}

/**
 * @param {string} token
 * @returns {number | null}
 */
function tokenToNumber(token) {
  if (/^\d+$/.test(token)) return Number(token);
  if (token === 'a' || token === 'an') return 1;
  const key = token.replace(/\s+/g, '');
  return Object.prototype.hasOwnProperty.call(WORD_NUMBERS, key) ? WORD_NUMBERS[key] : null;
}
