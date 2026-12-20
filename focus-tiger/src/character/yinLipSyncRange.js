/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Pure range parsing, mouth-shape mapping, and debounce helpers for Yin's
 * 3-frame isomorphic lip-sync overlay (closed / slight / half).
 */

export const MOUTH_SHAPES = Object.freeze({
  CLOSED: 'closed',
  SLIGHT: 'slight',
  HALF: 'half'
});

/** Minimum interval between accepted mouth-shape switches (90–100ms band). */
export const DEFAULT_RANGE_DEBOUNCE_MS = 95;

/** Silence / inter-phrase pause threshold (>180ms) before returning to closed. */
export const DEFAULT_PAUSE_CLOSE_MS = 200;

const PUNCTUATION_OR_SPACE_RE =
  /^[\s.,!?;:…—–\-'"()\[\]{}、。，！？；：「」『』（）【】·~\x60]+$/;

const WIDE_VOWEL_CUE_RE = /[aAoOeEあいうえおアイウエオ啊哦喔哇哈]/;

/**
 * @typedef {{
 *   location: number,
 *   length: number,
 *   charCount: number | null,
 *   elapsedMs: number | null,
 *   text: string | null
 * }} ParsedSpeakRange
 */

/**
 * Parse a native/IPC speech range payload or stdout line into a normalized
 * range object. Returns null when the payload is not a valid speaking range.
 *
 * Supports:
 * - Knife 1 native IPC object: { phase: 'range', location, length, charCount, elapsedMs }
 * - Generic Web/IPC range object: { start | charIndex, length | charLength, text | word | utterance }
 * - JSON string line encoding one of the above objects
 * - Plain text lines: 'RANGE <start> <length> [text]', '<start>:<length>', or 'location=<n> length=<m>'
 *
 * @param {unknown} input
 * @returns {ParsedSpeakRange | null}
 */
export function parseSpeakRangeLine(input) {
  if (input == null) return null;

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return null;

    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        return parseSpeakRangeLine(JSON.parse(trimmed));
      } catch {
        return null;
      }
    }

    const rangeMatch = /^RANGE\s+(\d+)\s+(\d+)(?:\s+(.+))?$/i.exec(trimmed);
    if (rangeMatch) {
      const location = Number(rangeMatch[1]);
      const length = Number(rangeMatch[2]);
      const text = rangeMatch[3] ? rangeMatch[3].trim() : null;
      if (!Number.isFinite(location) || !Number.isFinite(length) || location < 0 || length < 0) {
        return null;
      }
      return { location, length, charCount: null, elapsedMs: null, text };
    }

    const colonMatch = /^(\d+):(\d+)$/.exec(trimmed);
    if (colonMatch) {
      return {
        location: Number(colonMatch[1]),
        length: Number(colonMatch[2]),
        charCount: null,
        elapsedMs: null,
        text: null
      };
    }

    const kvLoc = /\blocation=(\d+)\b/i.exec(trimmed);
    const kvLen = /\blength=(\d+)\b/i.exec(trimmed);
    if (kvLoc && kvLen) {
      return {
        location: Number(kvLoc[1]),
        length: Number(kvLen[1]),
        charCount: null,
        elapsedMs: null,
        text: null
      };
    }

    return null;
  }

  if (typeof input !== 'object') return null;

  /** @type {Record<string, unknown>} */
  const obj = /** @type {Record<string, unknown>} */ (input);
  if (obj.ok === false) return null;
  if (typeof obj.phase === 'string' && obj.phase.toLowerCase() !== 'range') {
    return null;
  }

  const rawLoc = obj.location ?? obj.start ?? obj.charIndex;
  const rawLen = obj.length ?? obj.charLength;
  const location = Number(rawLoc);
  const length = Number(rawLen);

  if (!Number.isFinite(location) || !Number.isFinite(length) || location < 0 || length < 0) {
    return null;
  }

  const charCount =
    obj.charCount != null && Number.isFinite(Number(obj.charCount))
      ? Number(obj.charCount)
      : null;
  const elapsedMs =
    obj.elapsedMs != null && Number.isFinite(Number(obj.elapsedMs))
      ? Number(obj.elapsedMs)
      : null;

  let text = null;
  if (typeof obj.text === 'string') {
    text = obj.text;
  } else if (typeof obj.word === 'string') {
    text = obj.word;
  } else if (typeof obj.utterance === 'string' && length > 0) {
    text = obj.utterance.slice(location, location + length);
  }

  return { location, length, charCount, elapsedMs, text };
}

/**
 * Map a speech range cue to one of the 3 isomorphic mouth shapes.
 * Alternates cleanly between slight and half during active speech so
 * consecutive syllables never freeze on one open frame.
 *
 * @param {unknown} rangeInput
 * @param {'closed' | 'slight' | 'half'} [prevShape]
 * @returns {'closed' | 'slight' | 'half'}
 */
export function mapSpeakRangeToMouthShape(rangeInput, prevShape = MOUTH_SHAPES.CLOSED) {
  const range =
    rangeInput &&
    typeof rangeInput === 'object' &&
    typeof (/** @type {ParsedSpeakRange} */ (rangeInput).location) === 'number' &&
    typeof (/** @type {ParsedSpeakRange} */ (rangeInput).length) === 'number'
      ? /** @type {ParsedSpeakRange} */ (rangeInput)
      : parseSpeakRangeLine(rangeInput);

  if (!range || range.length <= 0) {
    return MOUTH_SHAPES.CLOSED;
  }

  if (typeof range.text === 'string') {
    const token = range.text.trim();
    if (!token || PUNCTUATION_OR_SPACE_RE.test(token)) {
      return MOUTH_SHAPES.CLOSED;
    }
    const wantsHalf = WIDE_VOWEL_CUE_RE.test(token) || token.length >= 4;
    if (wantsHalf) {
      return prevShape === MOUTH_SHAPES.HALF ? MOUTH_SHAPES.SLIGHT : MOUTH_SHAPES.HALF;
    }
    return prevShape === MOUTH_SHAPES.SLIGHT ? MOUTH_SHAPES.HALF : MOUTH_SHAPES.SLIGHT;
  }

  // Native macOS AVSpeechSynthesizer range events carry { location, length }
  // without raw substring; vary naturally across EN words and CJK characters.
  if (prevShape === MOUTH_SHAPES.CLOSED) {
    return range.length >= 3 || range.location % 2 === 1
      ? MOUTH_SHAPES.HALF
      : MOUTH_SHAPES.SLIGHT;
  }
  if (prevShape === MOUTH_SHAPES.SLIGHT) {
    return MOUTH_SHAPES.HALF;
  }
  return MOUTH_SHAPES.SLIGHT;
}

/**
 * Debounce guard for incoming onRange callbacks (~90–100ms default 95ms).
 *
 * @param {number} nowMs
 * @param {number | null | undefined} lastAcceptedMs
 * @param {number} [minIntervalMs]
 * @returns {boolean}
 */
export function shouldAcceptRangeEvent(
  nowMs,
  lastAcceptedMs,
  minIntervalMs = DEFAULT_RANGE_DEBOUNCE_MS
) {
  if (!Number.isFinite(nowMs)) return false;
  if (lastAcceptedMs == null || !Number.isFinite(lastAcceptedMs)) return true;
  return nowMs - lastAcceptedMs >= Math.max(0, Number(minIntervalMs) || 0);
}
