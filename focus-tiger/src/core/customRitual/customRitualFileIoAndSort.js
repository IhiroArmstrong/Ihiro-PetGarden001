/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Custom Rituals — single-practice file export / import + library sort (pure core).
 *
 * Queue #16 core layer. No DOM, no storage, no network: UI wiring comes later.
 *
 * File envelope (UTF-8 JSON):
 *   {
 *     "kind": "samatia-custom-practice-file",
 *     "schemaVersion": 1,
 *     "ritual": {
 *       "schemaVersion": 1,
 *       "title": string,
 *       "locale": "en" | "ja",
 *       "ambientSoundId": string | null,
 *       "steps": CustomRitualStep[]
 *     }
 *   }
 *
 * Only the portable practice definition is kept. Local identity / timestamps /
 * origin / share metadata (id, origin, createdAt, updatedAt, lastUsedAt,
 * editToken, shareId, shareToken, shareUrl, _internal, …) are never written and
 * are dropped on import. Device-local `user-*` ambient tracks are written as
 * null (the audio file does not travel with the practice).
 *
 * Validation rules (import and export share the same step rules):
 * - title: plain text (HTML tags + control chars stripped, trimmed); empty → reject
 *   `invalid_title`; longer than CUSTOM_RITUAL_TITLE_MAX (40) → clipped.
 * - locale: missing / null → "en"; present but not "en" / "ja" → reject `invalid_locale`.
 * - steps: must be an array; 0 steps → `empty_steps`; more than
 *   CUSTOM_RITUAL_MAX_STEPS (12) → `too_many_steps`.
 * - step kind must be breath | silence | bell | prompt, else `invalid_step_kind`.
 * - durations are never silently defaulted: every duration field must be a finite
 *   integer.
 *     breath: inhaleSec / exhaleSec in 1..MAX_BREATH_PHASE_SEC (600);
 *             holdSec / waitSec in 0..MAX_BREATH_PHASE_SEC (600);
 *             rounds in 1..MAX_BREATH_ROUNDS (999).
 *     silence: durationSec in 1..MAX_SILENCE_DURATION_SEC (86400);
 *              intervalBellSec optional, 0..MAX_SILENCE_DURATION_SEC (0 = none).
 *   NaN / Infinity / negative / fractional / non-number / out-of-range / missing
 *   → reject `invalid_duration`.
 * - bell role must be open | interval | close, else `invalid_step`.
 * - prompt text: plain text, clipped to CUSTOM_RITUAL_PROMPT_TEXT_MAX (120);
 *   empty after cleaning → `invalid_step`.
 * - embedded audio bytes / data:audio → `audio_bytes_rejected`.
 * - `__proto__` / `constructor` / `prototype` keys are ignored; output objects
 *   are built field by field, so Object.prototype is never touched.
 */

import {
  CUSTOM_RITUAL_MAX_STEPS,
  CUSTOM_RITUAL_PROMPT_TEXT_MAX,
  CUSTOM_RITUAL_SCHEMA_VERSION,
  CUSTOM_RITUAL_STEP_KINDS,
  CUSTOM_RITUAL_TITLE_MAX
} from './customRitualSchema.js';

export const CUSTOM_RITUAL_FILE_KIND = 'samatia-custom-practice-file';
export const CUSTOM_RITUAL_FILE_SCHEMA_VERSION = 1;
export const CUSTOM_RITUAL_FILE_EXTENSION = '.samatia-practice.json';
export const CUSTOM_RITUAL_FILE_FALLBACK_SLUG = 'custom-practice';
export const CUSTOM_RITUAL_FILE_SLUG_MAX = 60;
/** Hard cap on an imported file, checked (UTF-8 bytes) before JSON.parse. */
export const MAX_SINGLE_RITUAL_FILE_BYTES = 64 * 1024;

export const CUSTOM_RITUAL_FILE_MAX_BREATH_PHASE_SEC = 600;
export const CUSTOM_RITUAL_FILE_MAX_BREATH_ROUNDS = 999;
export const CUSTOM_RITUAL_FILE_MAX_SILENCE_DURATION_SEC = 86400;
export const CUSTOM_RITUAL_FILE_REFLECTION_MAX_SEC = 3600;

export const CUSTOM_RITUAL_SORT_MODES = Object.freeze([
  'recent',
  'title',
  'duration',
  'manual'
]);

export const CUSTOM_RITUAL_FILE_ERROR = Object.freeze({
  NOT_STRING: 'not_string',
  EMPTY: 'empty',
  TOO_LARGE: 'too_large',
  PARSE: 'parse',
  STRUCTURE: 'structure',
  KIND: 'invalid_kind',
  SCHEMA_VERSION: 'unsupported_schema_version',
  RITUAL_SCHEMA_VERSION: 'unsupported_ritual_schema_version',
  TITLE: 'invalid_title',
  LOCALE: 'invalid_locale',
  STEPS: 'invalid_steps',
  EMPTY_STEPS: 'empty_steps',
  TOO_MANY_STEPS: 'too_many_steps',
  INVALID_STEP_KIND: 'invalid_step_kind',
  INVALID_DURATION: 'invalid_duration',
  INVALID_STEP: 'invalid_step',
  AUDIO_BYTES: 'audio_bytes_rejected'
});

const BELL_ROLES = new Set(['open', 'interval', 'close']);
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const AUDIO_BYTE_FIELD_RE =
  /^(audioBytes|audioData|audioBuffer|fileBytes|fileData|bytes|dataUrl|base64|blob|arrayBuffer|pcm|ogg|mp3)$/i;
const WINDOWS_RESERVED_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function asPlainText(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

/**
 * @param {unknown} node
 * @param {number} [depth]
 * @returns {boolean}
 */
function containsAudioBytes(node, depth = 0) {
  if (depth > 8 || !node || typeof node !== 'object') return false;
  if (Array.isArray(node)) {
    return node.some((item) => containsAudioBytes(item, depth + 1));
  }
  for (const key of Object.keys(node)) {
    if (AUDIO_BYTE_FIELD_RE.test(key)) return true;
    const value = /** @type {Record<string, unknown>} */ (node)[key];
    if (typeof value === 'string' && /^data:audio\//i.test(value)) return true;
    if (containsAudioBytes(value, depth + 1)) return true;
  }
  return false;
}

/**
 * @param {unknown} value
 * @param {number} min
 * @param {number} max
 * @returns {boolean}
 */
function isIntInRange(value, min, max) {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}

/**
 * @param {string} errorCode
 */
function fail(errorCode) {
  return { ok: false, errorCode };
}

/**
 * Strict step validation. Returns a fresh allowlisted step or an error code.
 * @param {unknown} raw
 * @returns {{ ok: true, step: object } | { ok: false, errorCode: string }}
 */
function validatePortableStep(raw) {
  if (!isPlainObject(raw)) return fail(CUSTOM_RITUAL_FILE_ERROR.INVALID_STEP);
  const src = /** @type {Record<string, unknown>} */ (raw);
  const kind = src.kind;
  if (typeof kind !== 'string' || !CUSTOM_RITUAL_STEP_KINDS.includes(kind)) {
    return fail(CUSTOM_RITUAL_FILE_ERROR.INVALID_STEP_KIND);
  }
  const E = CUSTOM_RITUAL_FILE_ERROR;
  if (kind === 'breath') {
    const maxPhase = CUSTOM_RITUAL_FILE_MAX_BREATH_PHASE_SEC;
    if (
      !isIntInRange(src.inhaleSec, 1, maxPhase) ||
      !isIntInRange(src.exhaleSec, 1, maxPhase) ||
      !isIntInRange(src.holdSec, 0, maxPhase) ||
      !isIntInRange(src.waitSec, 0, maxPhase) ||
      !isIntInRange(src.rounds, 1, CUSTOM_RITUAL_FILE_MAX_BREATH_ROUNDS)
    ) {
      return fail(E.INVALID_DURATION);
    }
    return {
      ok: true,
      step: {
        kind: 'breath',
        inhaleSec: src.inhaleSec,
        holdSec: src.holdSec,
        exhaleSec: src.exhaleSec,
        waitSec: src.waitSec,
        rounds: src.rounds
      }
    };
  }
  if (kind === 'silence') {
    const maxSilence = CUSTOM_RITUAL_FILE_MAX_SILENCE_DURATION_SEC;
    if (!isIntInRange(src.durationSec, 1, maxSilence)) {
      return fail(E.INVALID_DURATION);
    }
    /** @type {{ kind: 'silence', durationSec: number, intervalBellSec?: number }} */
    const step = { kind: 'silence', durationSec: /** @type {number} */ (src.durationSec) };
    const interval = src.intervalBellSec;
    if (interval != null && interval !== '') {
      if (!isIntInRange(interval, 0, maxSilence)) return fail(E.INVALID_DURATION);
      if (/** @type {number} */ (interval) > 0) {
        step.intervalBellSec = /** @type {number} */ (interval);
      }
    }
    return { ok: true, step };
  }
  if (kind === 'bell') {
    if (typeof src.role !== 'string' || !BELL_ROLES.has(src.role)) {
      return fail(E.INVALID_STEP);
    }
    return { ok: true, step: { kind: 'bell', role: src.role } };
  }
  if (kind === 'grounding') {
    // T152-K1: grounding is timed like silence; optional guide text.
    if (!isIntInRange(src.durationSec, 1, CUSTOM_RITUAL_FILE_MAX_SILENCE_DURATION_SEC)) {
      return fail(E.INVALID_DURATION);
    }
    const step = { kind: 'grounding', durationSec: src.durationSec };
    if (src.text != null && src.text !== '') {
      if (typeof src.text !== 'string') return fail(E.INVALID_STEP);
      const cue = asPlainText(src.text).slice(0, CUSTOM_RITUAL_PROMPT_TEXT_MAX);
      if (cue) step.text = cue;
    }
    return { ok: true, step };
  }
  if (kind === 'reflection') {
    // T152-K1: optional closing reflection; prompt and countdown both optional.
    const step = { kind: 'reflection' };
    if (src.text != null && src.text !== '') {
      if (typeof src.text !== 'string') return fail(E.INVALID_STEP);
      const cue = asPlainText(src.text).slice(0, CUSTOM_RITUAL_PROMPT_TEXT_MAX);
      if (cue) step.text = cue;
    }
    const duration = src.durationSec;
    if (duration != null && duration !== '') {
      if (!isIntInRange(duration, 0, CUSTOM_RITUAL_FILE_REFLECTION_MAX_SEC)) {
        return fail(E.INVALID_DURATION);
      }
      if (duration > 0) step.durationSec = duration;
    }
    return { ok: true, step };
  }
  // prompt
  if (typeof src.text !== 'string') return fail(E.INVALID_STEP);
  const text = asPlainText(src.text).slice(0, CUSTOM_RITUAL_PROMPT_TEXT_MAX);
  if (!text) return fail(E.INVALID_STEP);
  return { ok: true, step: { kind: 'prompt', text } };
}

/**
 * Validate + strip a ritual-like object into the portable definition.
 * @param {unknown} raw
 * @param {{ checkRitualSchemaVersion: boolean }} options
 * @returns {{ ok: true, ritual: object } | { ok: false, errorCode: string }}
 */
function toPortableRitual(raw, options) {
  const E = CUSTOM_RITUAL_FILE_ERROR;
  if (!isPlainObject(raw)) return fail(E.STRUCTURE);
  if (containsAudioBytes(raw)) return fail(E.AUDIO_BYTES);
  const src = /** @type {Record<string, unknown>} */ (raw);

  if (
    options.checkRitualSchemaVersion &&
    src.schemaVersion != null &&
    src.schemaVersion !== CUSTOM_RITUAL_SCHEMA_VERSION
  ) {
    return fail(E.RITUAL_SCHEMA_VERSION);
  }

  const title = asPlainText(src.title).slice(0, CUSTOM_RITUAL_TITLE_MAX);
  if (!title) return fail(E.TITLE);

  let locale = 'en';
  if (src.locale != null) {
    if (src.locale !== 'en' && src.locale !== 'ja') return fail(E.LOCALE);
    locale = src.locale;
  }

  if (!Array.isArray(src.steps)) return fail(E.STEPS);
  if (src.steps.length === 0) return fail(E.EMPTY_STEPS);
  if (src.steps.length > CUSTOM_RITUAL_MAX_STEPS) return fail(E.TOO_MANY_STEPS);
  const steps = [];
  for (const rawStep of src.steps) {
    const result = validatePortableStep(rawStep);
    if (!result.ok) return fail(result.errorCode);
    steps.push(result.step);
  }

  /** @type {string | null} */
  let ambientSoundId = null;
  if (typeof src.ambientSoundId === 'string') {
    const id = src.ambientSoundId.trim();
    if (id && !id.startsWith('user-') && id.length <= 64 && !/[\/\\]/.test(id)) {
      ambientSoundId = id;
    }
  }

  return {
    ok: true,
    ritual: {
      schemaVersion: CUSTOM_RITUAL_SCHEMA_VERSION,
      title,
      locale,
      ambientSoundId,
      steps
    }
  };
}

/**
 * Safe download slug from a title. Keeps Unicode letters / numbers (CJK, kana),
 * replaces everything else with "-", strips path / reserved / control chars.
 * @param {unknown} title
 * @returns {string}
 */
export function customRitualFileSlug(title) {
  let text = typeof title === 'string' ? title : '';
  try {
    text = text.normalize('NFKC');
  } catch {
    // ignore
  }
  let slug = text
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  const chars = Array.from(slug);
  if (chars.length > CUSTOM_RITUAL_FILE_SLUG_MAX) {
    slug = chars.slice(0, CUSTOM_RITUAL_FILE_SLUG_MAX).join('').replace(/-+$/g, '');
  }
  if (!slug || WINDOWS_RESERVED_RE.test(slug)) {
    return slug ? `practice-${slug}` : CUSTOM_RITUAL_FILE_FALLBACK_SLUG;
  }
  return slug;
}

/**
 * Serialize one stored custom ritual into a downloadable practice file.
 * Never throws.
 * @param {unknown} ritual
 * @returns {{ ok: true, filename: string, json: string, byteLength: number, payload: object } | { ok: false, errorCode: string }}
 */
export function serializeSingleCustomRitualFile(ritual) {
  try {
    const portable = toPortableRitual(ritual, { checkRitualSchemaVersion: false });
    if (!portable.ok) return fail(portable.errorCode);
    const payload = {
      kind: CUSTOM_RITUAL_FILE_KIND,
      schemaVersion: CUSTOM_RITUAL_FILE_SCHEMA_VERSION,
      ritual: portable.ritual
    };
    const json = `${JSON.stringify(payload, null, 2)}\n`;
    const byteLength = new TextEncoder().encode(json).byteLength;
    if (byteLength > MAX_SINGLE_RITUAL_FILE_BYTES) {
      return fail(CUSTOM_RITUAL_FILE_ERROR.TOO_LARGE);
    }
    const filename = `${customRitualFileSlug(portable.ritual.title)}${CUSTOM_RITUAL_FILE_EXTENSION}`;
    return { ok: true, filename, json, byteLength, payload };
  } catch {
    return fail(CUSTOM_RITUAL_FILE_ERROR.STRUCTURE);
  }
}

/**
 * Parse + validate a single-practice file. Never throws, never leaks raw errors.
 * On success `ritual` is a portable definition ({ schemaVersion, title, locale,
 * ambientSoundId, steps }) ready to pass to createCustomRitual with origin 'user'.
 * @param {unknown} rawText
 * @returns {{ ok: true, ritual: object } | { ok: false, errorCode: string }}
 */
export function parseSingleCustomRitualFile(rawText) {
  const E = CUSTOM_RITUAL_FILE_ERROR;
  try {
    if (typeof rawText !== 'string') return fail(E.NOT_STRING);
    if (new TextEncoder().encode(rawText).byteLength > MAX_SINGLE_RITUAL_FILE_BYTES) {
      return fail(E.TOO_LARGE);
    }
    let text = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;
    text = text.trim();
    if (!text) return fail(E.EMPTY);

    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return fail(E.PARSE);
    }
    if (!isPlainObject(parsed)) return fail(E.STRUCTURE);
    if (containsAudioBytes(parsed)) return fail(E.AUDIO_BYTES);
    if (parsed.kind !== CUSTOM_RITUAL_FILE_KIND) return fail(E.KIND);
    if (parsed.schemaVersion !== CUSTOM_RITUAL_FILE_SCHEMA_VERSION) {
      return fail(E.SCHEMA_VERSION);
    }
    if (!isPlainObject(parsed.ritual)) return fail(E.STRUCTURE);
    const portable = toPortableRitual(parsed.ritual, { checkRitualSchemaVersion: true });
    if (!portable.ok) return fail(portable.errorCode);
    return { ok: true, ritual: portable.ritual };
  } catch {
    return fail(E.STRUCTURE);
  }
}

/**
 * @param {unknown} value
 * @returns {number | null} epoch ms
 */
function toEpochMs(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  if (typeof value === 'string' && value.trim()) {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

/**
 * @param {unknown} item
 * @returns {number | null}
 */
function recentTimestamp(item) {
  if (!isPlainObject(item)) return null;
  for (const key of ['lastUsedAt', 'updatedAt', 'createdAt']) {
    if (DANGEROUS_KEYS.has(key)) continue;
    const ms = toEpochMs(item[key]);
    if (ms != null) return ms;
  }
  return null;
}

/**
 * Timed length of a ritual in seconds. Bell and prompt steps are untimed (0).
 * Invalid / non-finite step durations are ignored.
 * @param {unknown} item
 * @returns {number}
 */
export function customRitualTotalDurationSec(item) {
  if (!isPlainObject(item) || !Array.isArray(item.steps)) return 0;
  let total = 0;
  for (const step of item.steps) {
    if (!isPlainObject(step)) continue;
    if (step.kind === 'breath') {
      const parts = [step.inhaleSec, step.holdSec, step.exhaleSec, step.waitSec].map((v) =>
        typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0
      );
      const rounds =
        typeof step.rounds === 'number' && Number.isFinite(step.rounds) && step.rounds > 0
          ? step.rounds
          : 1;
      total += (parts[0] + parts[1] + parts[2] + parts[3]) * rounds;
    } else if (step.kind === 'silence' || step.kind === 'grounding') {
      if (
        typeof step.durationSec === 'number' &&
        Number.isFinite(step.durationSec) &&
        step.durationSec > 0
      ) {
        total += step.durationSec;
      }
    }
  }
  return Number.isFinite(total) ? total : 0;
}

/**
 * @param {unknown} item
 * @returns {string}
 */
function titleKey(item) {
  if (!isPlainObject(item) || typeof item.title !== 'string') return '';
  return item.title.trim().toLowerCase();
}

/**
 * Pure, stable sort of a custom ritual list. Never mutates `list` or its items.
 * @param {unknown} list
 * @param {'recent' | 'title' | 'duration' | 'manual'} [mode]
 * @returns {unknown[]}
 */
export function sortCustomRituals(list, mode = 'manual') {
  if (!Array.isArray(list)) return [];
  const copy = list.slice();
  const resolved = CUSTOM_RITUAL_SORT_MODES.includes(mode) ? mode : 'manual';
  if (resolved === 'manual' || copy.length < 2) return copy;

  const decorated = copy.map((item, index) => ({ item, index }));
  if (resolved === 'title') {
    decorated.sort((a, b) => {
      const ka = titleKey(a.item);
      const kb = titleKey(b.item);
      if (ka < kb) return -1;
      if (ka > kb) return 1;
      return a.index - b.index;
    });
  } else if (resolved === 'duration') {
    const durations = new Map(decorated.map((d) => [d.index, customRitualTotalDurationSec(d.item)]));
    decorated.sort(
      (a, b) => durations.get(a.index) - durations.get(b.index) || a.index - b.index
    );
  } else {
    const stamps = new Map(decorated.map((d) => [d.index, recentTimestamp(d.item)]));
    decorated.sort((a, b) => {
      const ta = stamps.get(a.index);
      const tb = stamps.get(b.index);
      if (ta == null && tb == null) return a.index - b.index;
      if (ta == null) return 1;
      if (tb == null) return -1;
      return tb - ta || a.index - b.index;
    });
  }
  return decorated.map((d) => d.item);
}
