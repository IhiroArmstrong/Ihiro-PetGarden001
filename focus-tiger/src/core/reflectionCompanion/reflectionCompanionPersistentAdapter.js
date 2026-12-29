/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T155-K2c — device-local persistent adapter for confirmed reflection moments.
 *
 * Same read() / write(next) / clear() contract as
 * createMemoryReflectionCompanionAdapter(). Not wired into Confide yet.
 *
 * Only confirmed moments are kept, field by field. Confide originals, Yin
 * replies and conversation context are never written. Crisis content is
 * dropped on write and on read (fail-closed).
 */

import { REFLECTION_MOMENTS_STORAGE_KEY } from '../localStateKeys.js';
import { isInnerMirrorCrisisRoute } from '../innerMirror/innerMirrorCrisis.js';
import { checkReflectionCompanionCrisis } from './reflectionCompanionCrisisGuard.js';
import {
  defaultReflectionCompanionState,
  normalizeReflectionCompanionState
} from './reflectionCompanionStore.js';

export { REFLECTION_MOMENTS_STORAGE_KEY };

const STRING_FIELDS = [
  'kind',
  'origin',
  'text',
  'momentText',
  'quote',
  'observationText',
  'locale'
];
const NULLABLE_STRING_FIELDS = ['capabilityId'];
const TIME_FIELDS = ['savedAt', 'at', 'createdAt', 'confirmedAt'];
const BOOLEAN_FIELDS = ['edited', 'corrected', 'userSaved', 'userConfirmed'];
const CRISIS_FLAGS = [
  'semanticCrisis',
  'crisis',
  'isCrisis',
  'crisisBlocked',
  'crisisSeen',
  'triggersGenerationLock'
];
const CONTENT_FIELDS = ['text', 'momentText', 'quote', 'observationText'];

function isRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function isScalar(value) {
  return (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  );
}

function hasText(value) {
  return typeof value === 'string' && value.trim() !== '';
}

export function defaultPersistentReflectionCompanionState() {
  return {
    ...defaultReflectionCompanionState(),
    moments: [],
    nextMomentSeq: 1
  };
}

function flaggedCrisis(row) {
  if (!isRecord(row)) return false;
  if (CRISIS_FLAGS.some((flag) => Boolean(row[flag]))) return true;
  if (row.verdict === 'late_crisis' || row.status === 'crisis') return true;
  return isInnerMirrorCrisisRoute(row.route);
}

/** Sanitize a state without losing confirmed moments. Null means malformed. */
function sanitize(data, crisisChecker) {
  if (!isRecord(data)) return null;
  if (data.moments !== undefined && !Array.isArray(data.moments)) return null;
  if (data.observations !== undefined && !Array.isArray(data.observations)) return null;
  if (
    data.nextMomentSeq !== undefined &&
    !(Number.isSafeInteger(data.nextMomentSeq) && data.nextMomentSeq >= 0)
  ) {
    return null;
  }

  const checked = new Map();
  const textBlocked = (text, locale) => {
    if (typeof text !== 'string' || !text.trim()) return false;
    const loc = hasText(locale) ? locale : 'en';
    const key = JSON.stringify([loc, text]);
    if (!checked.has(key)) {
      checked.set(
        key,
        !checkReflectionCompanionCrisis([text], { locale: loc, crisisChecker }).ok
      );
    }
    return checked.get(key);
  };

  // Reuse the existing observation rules on a separate subset. The whole
  // state is never normalized, because that would discard moments.
  const normalized = normalizeReflectionCompanionState({
    optInEnabled: data.optInEnabled,
    observations: (data.observations ?? []).filter(
      (row) =>
        isRecord(row) &&
        !flaggedCrisis(row) &&
        !(Array.isArray(row.evidence) && row.evidence.some(flaggedCrisis))
    ),
    nextSeq: data.nextSeq
  });

  const observations = [];
  for (const row of normalized.observations) {
    const clean = { ...row };
    let valid = true;
    for (const field of ['createdAt', 'confirmedAt']) {
      if (hasOwn(clean, field) && !isScalar(clean[field])) valid = false;
    }
    clean.evidence = row.evidence
      .filter((quote) => isScalar(quote.at))
      .map((quote) => ({ ...quote }));
    if (!valid || clean.evidence.length < 2) continue;
    const texts = [
      clean.id,
      clean.observationText,
      clean.capabilityId,
      ...clean.evidence.flatMap((quote) => [quote.text, quote.source, quote.at])
    ];
    if (texts.some((text) => textBlocked(text, clean.locale))) continue;
    observations.push(clean);
  }

  const moments = [];
  for (const raw of data.moments ?? []) {
    if (!isRecord(raw)) continue;
    if (raw.userConfirmed !== true && raw.userSaved !== true) continue;
    if (
      (hasOwn(raw, 'userConfirmed') && raw.userConfirmed !== true) ||
      (hasOwn(raw, 'userSaved') && raw.userSaved !== true)
    ) {
      continue;
    }
    if (
      raw.confirmed === false ||
      (raw.status !== undefined && raw.status !== 'confirmed' && raw.status !== 'saved')
    ) {
      continue;
    }
    if (flaggedCrisis(raw)) continue;

    const idOk =
      hasText(raw.id) || (typeof raw.id === 'number' && Number.isFinite(raw.id));
    if (!idOk) continue;
    if (!CONTENT_FIELDS.some((field) => hasText(raw[field]))) continue;

    const moment = { id: raw.id };
    let valid = true;
    const keep = (field, allowed) => {
      if (!hasOwn(raw, field) || raw[field] === undefined) return;
      if (allowed(raw[field])) moment[field] = raw[field];
      else valid = false;
    };
    for (const field of STRING_FIELDS) keep(field, (v) => typeof v === 'string');
    for (const field of NULLABLE_STRING_FIELDS) {
      keep(field, (v) => v === null || typeof v === 'string');
    }
    for (const field of TIME_FIELDS) {
      keep(field, (v) => v === null || typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v)));
    }
    for (const field of BOOLEAN_FIELDS) keep(field, (v) => typeof v === 'boolean');
    if (!valid) continue;

    // The original Confide message is not stored, but if the caller attached
    // it, a crisis there still blocks this moment.
    const attached = [raw.originalText, raw.userText, raw.confideText].filter(
      (value) => typeof value === 'string'
    );
    if (
      Object.values(moment).some((value) => textBlocked(value, raw.locale)) ||
      attached.some((value) => textBlocked(value, raw.locale))
    ) {
      continue;
    }
    moments.push(moment);
  }

  return {
    optInEnabled: normalized.optInEnabled,
    observations,
    nextSeq: normalized.nextSeq,
    moments,
    nextMomentSeq:
      data.nextMomentSeq !== undefined ? data.nextMomentSeq : moments.length + 1
  };
}

/** Privacy filter for the user-initiated local backup file. */
export function sanitizeReflectionCompanionBackupValue(value) {
  try {
    const clean = sanitize(value, undefined);
    return clean ?? defaultPersistentReflectionCompanionState();
  } catch {
    return defaultPersistentReflectionCompanionState();
  }
}

/**
 * @param {{
 *   storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null,
 *   crisisChecker?: Function
 * }} [options]
 */
export function createPersistentReflectionCompanionAdapter(options = {}) {
  const opts = isRecord(options) ? options : {};
  const key = REFLECTION_MOMENTS_STORAGE_KEY;

  function resolveStorage() {
    if (hasOwn(opts, 'storage')) return opts.storage ?? null;
    try {
      return globalThis.localStorage ?? null;
    } catch {
      return null;
    }
  }

  function load() {
    const storage = resolveStorage();
    if (!storage) return null;
    const raw = storage.getItem(key);
    if (raw == null) return null;
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }
    return sanitize(parsed, opts.crisisChecker);
  }

  return {
    kind: 'persistent',

    read() {
      try {
        return load() ?? defaultPersistentReflectionCompanionState();
      } catch {
        return defaultPersistentReflectionCompanionState();
      }
    },

    /** @param {object} next */
    write(next) {
      try {
        const storage = resolveStorage();
        if (!storage) throw new Error('unavailable');
        if (!isRecord(next) || flaggedCrisis(next)) throw new Error('invalid');

        let input = next;
        // Existing pattern helpers write only optInEnabled, observations and
        // nextSeq. Keep the saved moments when those fields are omitted.
        // Pass moments: [] explicitly to remove all moments, or call clear().
        if (!hasOwn(next, 'moments') || !hasOwn(next, 'nextMomentSeq')) {
          const previous = load();
          if (previous) {
            input = { ...next };
            if (!hasOwn(next, 'moments')) input.moments = previous.moments;
            if (!hasOwn(next, 'nextMomentSeq')) {
              input.nextMomentSeq = previous.nextMomentSeq;
            }
          }
        }

        const clean = sanitize(input, opts.crisisChecker);
        if (!clean) throw new Error('invalid');
        storage.setItem(key, JSON.stringify(clean));
      } catch {
        // A generic error lets the caller show "could not be saved" without
        // exposing the underlying storage error or any private text.
        throw new Error('reflection_moments_write_failed');
      }
    },

    clear() {
      try {
        const storage = resolveStorage();
        if (!storage) throw new Error('unavailable');
        storage.removeItem(key);
      } catch {
        throw new Error('reflection_moments_clear_failed');
      }
    }
  };
}
