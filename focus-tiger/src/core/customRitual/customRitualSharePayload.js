/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Custom-ritual share JSON (T119 knife 2b): export + client-side validate.
 * Production path — not gated on DEV-only hooks.
 * @see docs/task-briefs/task-custom-rituals-p3-share.md §2.2 / §4.1
 */

import { isUserAmbientTrackId } from '../../audio/UserAmbientLibrary.js';
import {
  CUSTOM_RITUAL_MAX_STEPS,
  CUSTOM_RITUAL_PROMPT_TEXT_MAX,
  CUSTOM_RITUAL_SCHEMA_VERSION,
  CUSTOM_RITUAL_TITLE_MAX,
  validateStepsForWrite
} from './customRitualSchema.js';

export const CUSTOM_RITUAL_SHARE_KIND = 'custom-ritual-share';
export const CUSTOM_RITUAL_SHARE_VERSION = 1;
export const CUSTOM_RITUAL_SHARE_MAX_BODY_BYTES = 8 * 1024;
export const CUSTOM_RITUAL_SHARE_QUERY_PARAM = 'practiceShare';

export const CUSTOM_RITUAL_SHARE_ID_RE = /^[A-Za-z0-9]{10,32}$/;

/**
 * @param {unknown} value
 * @returns {value is string}
 */
export function isCustomRitualShareId(value) {
  return typeof value === 'string' && CUSTOM_RITUAL_SHARE_ID_RE.test(value);
}


/** Must match Worker `OFFICIAL_AMBIENT_SOUND_IDS` (not `off`, not `user-*`). */
export const CUSTOM_RITUAL_SHARE_OFFICIAL_AMBIENT_IDS = Object.freeze([
  'morning-stillness',
  'morning-clarity',
  'one-minute-stillness',
  'box-breathing-cadence',
  'extended-exhale-flute',
  'morning-stillness-ii',
  'morning-clarity-ii',
  'one-minute-stillness-ii',
  'box-breathing-cadence-ii',
  'extended-exhale-release'
]);

const OFFICIAL_AMBIENT_SET = new Set(CUSTOM_RITUAL_SHARE_OFFICIAL_AMBIENT_IDS);

const AUDIO_BYTE_FIELD_RE =
  /^(audioBytes|audioData|audioBuffer|fileBytes|fileData|bytes|byteLength|dataUrl|base64|blob|arrayBuffer|pcm|ogg|mp3)$/i;

const SHARE_TOP_KEYS = new Set(['kind', 'shareVersion', 'ritual']);
const RITUAL_KEYS = new Set([
  'schemaVersion',
  'title',
  'locale',
  'ambientSoundId',
  'steps'
]);
/**
 * Transport metadata that share responses / stored records may carry at the top
 * level (`id` = share code, `editToken` = revoke token, `v` = record version).
 * Stripped silently: these are known fields, not forward-compat unknowns, so the
 * preview must not warn "Ignored unknown field: id" on an ordinary deep link.
 */
const STRIPPED_TOP_KEYS = new Set(['id', 'editToken', 'v']);
const STRIPPED_RITUAL_KEYS = new Set([
  'id',
  'origin',
  'createdAt',
  'updatedAt'
]);

export const CUSTOM_RITUAL_SHARE_REJECT = Object.freeze({
  STRUCTURE: 'structure',
  KIND: 'invalid_kind',
  SHARE_VERSION: 'invalid_share_version',
  SCHEMA_VERSION: 'invalid_schema_version',
  TITLE: 'invalid_title',
  LOCALE: 'invalid_locale',
  STEPS: 'invalid_steps',
  AUDIO_BYTES: 'audio_bytes_rejected',
  RECIPE: 'recipe_shape_rejected',
  TOO_LARGE: 'payload_too_large'
});

/**
 * @param {unknown} value
 * @returns {string}
 */
function asPlainText(value) {
  return String(value ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim();
}

/**
 * @param {unknown} node
 * @param {string} key
 */
function objectHasOwnKey(node, key) {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some((item) => objectHasOwnKey(item, key));
  const rec = /** @type {Record<string, unknown>} */ (node);
  if (Object.prototype.hasOwnProperty.call(rec, key)) return true;
  return Object.values(rec).some((value) => objectHasOwnKey(value, key));
}

/**
 * @param {unknown} node
 */
function objectHasAudioByteKey(node) {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some((item) => objectHasAudioByteKey(item));
  const rec = /** @type {Record<string, unknown>} */ (node);
  for (const key of Object.keys(rec)) {
    if (AUDIO_BYTE_FIELD_RE.test(key)) return true;
    if (objectHasAudioByteKey(rec[key])) return true;
  }
  return false;
}

/**
 * @param {unknown} parsed
 * @param {string} [rawText]
 * @returns {boolean}
 */
export function sharePayloadContainsAudioBytes(parsed, rawText = '') {
  const text = rawText || JSON.stringify(parsed ?? '');
  if (/data:audio\//i.test(text)) return true;
  if (/"audioBytes"\s*:/i.test(text)) return true;
  if (/"audioData"\s*:/i.test(text)) return true;
  if (/"fileBytes"\s*:/i.test(text)) return true;
  return objectHasAudioByteKey(parsed);
}

/**
 * @param {unknown} value
 * @returns {{ ambientSoundId: string | null, strippedUserAmbient: boolean, strippedUnknownAmbient: boolean }}
 */
export function normalizeShareAmbientSoundId(value) {
  if (value == null || value === '') {
    return {
      ambientSoundId: null,
      strippedUserAmbient: false,
      strippedUnknownAmbient: false
    };
  }
  if (typeof value !== 'string') {
    return {
      ambientSoundId: null,
      strippedUserAmbient: false,
      strippedUnknownAmbient: true
    };
  }
  const id = value.trim();
  if (!id) {
    return {
      ambientSoundId: null,
      strippedUserAmbient: false,
      strippedUnknownAmbient: false
    };
  }
  if (isUserAmbientTrackId(id) || id.startsWith('user-')) {
    return {
      ambientSoundId: null,
      strippedUserAmbient: true,
      strippedUnknownAmbient: false
    };
  }
  if (OFFICIAL_AMBIENT_SET.has(id)) {
    return {
      ambientSoundId: id,
      strippedUserAmbient: false,
      strippedUnknownAmbient: false
    };
  }
  return {
    ambientSoundId: null,
    strippedUserAmbient: false,
    strippedUnknownAmbient: true
  };
}

/**
 * @param {unknown} node
 * @param {Set<string>} allowed
 * @returns {string[]}
 */
function extraKeys(node, allowed) {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return [];
  return Object.keys(/** @type {object} */ (node)).filter((key) => !allowed.has(key));
}

/**
 * @param {unknown} raw
 * @returns {{
 *   ok: boolean,
 *   reason: string | null,
 *   payload: {
 *     kind: 'custom-ritual-share',
 *     shareVersion: 1,
 *     ritual: {
 *       schemaVersion: 1,
 *       title: string,
 *       locale: 'en' | 'ja',
 *       ambientSoundId: string | null,
 *       steps: object[]
 *     }
 *   } | null,
 *   warnings: string[],
 *   strippedUserAmbient: boolean
 * }}
 */
export function validateCustomRitualSharePayload(raw) {
  const warnings = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return emptyReject(CUSTOM_RITUAL_SHARE_REJECT.STRUCTURE, warnings);
  }
  if (objectHasOwnKey(raw, 'moments')) {
    return emptyReject(CUSTOM_RITUAL_SHARE_REJECT.RECIPE, warnings);
  }
  if (sharePayloadContainsAudioBytes(raw)) {
    return emptyReject(CUSTOM_RITUAL_SHARE_REJECT.AUDIO_BYTES, warnings);
  }

  const src = /** @type {Record<string, unknown>} */ (raw);
  for (const key of extraKeys(src, SHARE_TOP_KEYS)) {
    if (STRIPPED_TOP_KEYS.has(key)) continue;
    warnings.push(`dropped_unknown_field:${key}`);
  }
  if (src.kind !== CUSTOM_RITUAL_SHARE_KIND) {
    return emptyReject(CUSTOM_RITUAL_SHARE_REJECT.KIND, warnings);
  }
  if (src.shareVersion !== CUSTOM_RITUAL_SHARE_VERSION) {
    return emptyReject(CUSTOM_RITUAL_SHARE_REJECT.SHARE_VERSION, warnings);
  }
  if (!src.ritual || typeof src.ritual !== 'object' || Array.isArray(src.ritual)) {
    return emptyReject(CUSTOM_RITUAL_SHARE_REJECT.STRUCTURE, warnings);
  }

  const ritualSrc = /** @type {Record<string, unknown>} */ (src.ritual);
  for (const key of extraKeys(ritualSrc, RITUAL_KEYS)) {
    if (STRIPPED_RITUAL_KEYS.has(key) || AUDIO_BYTE_FIELD_RE.test(key)) continue;
    warnings.push(`dropped_unknown_ritual_field:${key}`);
  }
  if (ritualSrc.schemaVersion !== CUSTOM_RITUAL_SCHEMA_VERSION) {
    return emptyReject(CUSTOM_RITUAL_SHARE_REJECT.SCHEMA_VERSION, warnings);
  }

  const title = asPlainText(ritualSrc.title).slice(0, CUSTOM_RITUAL_TITLE_MAX);
  if (!title) {
    return emptyReject(CUSTOM_RITUAL_SHARE_REJECT.TITLE, warnings);
  }
  if (ritualSrc.locale !== 'en' && ritualSrc.locale !== 'ja') {
    return emptyReject(CUSTOM_RITUAL_SHARE_REJECT.LOCALE, warnings);
  }

  const stepsResult = validateStepsForWrite(ritualSrc.steps);
  if (!stepsResult.ok || stepsResult.steps.length < 1) {
    return emptyReject(CUSTOM_RITUAL_SHARE_REJECT.STEPS, warnings);
  }
  if (stepsResult.steps.length > CUSTOM_RITUAL_MAX_STEPS) {
    return emptyReject(CUSTOM_RITUAL_SHARE_REJECT.STEPS, warnings);
  }

  const ambient = normalizeShareAmbientSoundId(ritualSrc.ambientSoundId);
  if (ambient.strippedUserAmbient) warnings.push('stripped_user_ambient');
  if (ambient.strippedUnknownAmbient) warnings.push('stripped_unknown_ambient');

  const payload = {
    kind: CUSTOM_RITUAL_SHARE_KIND,
    shareVersion: CUSTOM_RITUAL_SHARE_VERSION,
    ritual: {
      schemaVersion: 1,
      title,
      locale: /** @type {'en' | 'ja'} */ (ritualSrc.locale),
      ambientSoundId: ambient.ambientSoundId,
      steps: stepsResult.steps.map(cloneShareStep)
    }
  };

  const bytes = new TextEncoder().encode(JSON.stringify(payload)).byteLength;
  if (bytes > CUSTOM_RITUAL_SHARE_MAX_BODY_BYTES) {
    return emptyReject(CUSTOM_RITUAL_SHARE_REJECT.TOO_LARGE, warnings);
  }

  return {
    ok: true,
    reason: null,
    payload,
    warnings,
    strippedUserAmbient: ambient.strippedUserAmbient
  };
}

/**
 * Build allowlisted share JSON from a stored custom ritual (export path).
 * Always strips `id` / `origin` / timestamps and forces `user-*` ambient to null.
 * @param {unknown} ritual
 */
export function buildCustomRitualSharePayload(ritual) {
  if (!ritual || typeof ritual !== 'object' || Array.isArray(ritual)) {
    return emptyReject(CUSTOM_RITUAL_SHARE_REJECT.STRUCTURE, []);
  }
  if (sharePayloadContainsAudioBytes(ritual)) {
    return emptyReject(CUSTOM_RITUAL_SHARE_REJECT.AUDIO_BYTES, []);
  }
  const src = /** @type {Record<string, unknown>} */ (ritual);
  const envelope = {
    kind: CUSTOM_RITUAL_SHARE_KIND,
    shareVersion: CUSTOM_RITUAL_SHARE_VERSION,
    ritual: {
      schemaVersion: CUSTOM_RITUAL_SCHEMA_VERSION,
      title: src.title,
      locale: src.locale,
      ambientSoundId: src.ambientSoundId,
      steps: src.steps
    }
  };
  return validateCustomRitualSharePayload(envelope);
}

/**
 * @param {string} shareId
 * @param {string} [pageOrigin]
 * @returns {string}
 */
export function buildPracticeShareUrl(shareId, pageOrigin) {
  const id = String(shareId || '').trim();
  const q = `product=1&${CUSTOM_RITUAL_SHARE_QUERY_PARAM}=${encodeURIComponent(id)}`;
  const origin = String(pageOrigin || '').replace(/\/+$/, '');
  if (!origin) return `/?${q}`;
  return `${origin}/?${q}`;
}

/**
 * @param {object} step
 */
function cloneShareStep(step) {
  if (step.kind === 'breath') {
    return {
      kind: 'breath',
      inhaleSec: step.inhaleSec,
      holdSec: step.holdSec,
      exhaleSec: step.exhaleSec,
      waitSec: step.waitSec,
      rounds: step.rounds
    };
  }
  if (step.kind === 'silence') {
    /** @type {{ kind: 'silence', durationSec: number, intervalBellSec?: number }} */
    const next = { kind: 'silence', durationSec: step.durationSec };
    if (step.intervalBellSec != null && step.intervalBellSec > 0) {
      next.intervalBellSec = step.intervalBellSec;
    }
    return next;
  }
  if (step.kind === 'bell') {
    return { kind: 'bell', role: step.role };
  }
  if (step.kind === 'grounding') {
    const next = { kind: 'grounding', durationSec: step.durationSec };
    if (typeof step.text === 'string' && step.text) {
      next.text = step.text.slice(0, CUSTOM_RITUAL_PROMPT_TEXT_MAX);
    }
    return next;
  }
  if (step.kind === 'reflection') {
    const next = { kind: 'reflection' };
    if (typeof step.text === 'string' && step.text) {
      next.text = step.text.slice(0, CUSTOM_RITUAL_PROMPT_TEXT_MAX);
    }
    if (step.durationSec != null && step.durationSec > 0) {
      next.durationSec = step.durationSec;
    }
    return next;
  }
  return {
    kind: 'prompt',
    text: String(step.text || '').slice(0, CUSTOM_RITUAL_PROMPT_TEXT_MAX)
  };
}

function emptyReject(reason, warnings) {
  return {
    ok: false,
    reason,
    payload: null,
    warnings,
    strippedUserAmbient: false
  };
}
