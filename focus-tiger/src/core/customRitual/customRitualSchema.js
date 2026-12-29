/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Custom Rituals (My Practices) v1 schema: validate / normalize / migrate.
 * @see docs/task-briefs/task-custom-rituals-p1.md
 * @see docs/custom-rituals-p0-audit.md §G
 */

export const CUSTOM_RITUAL_SCHEMA_VERSION = 1;
export const CUSTOM_RITUAL_MAX_STEPS = 12;
export const CUSTOM_RITUAL_LIBRARY_SOFT_LIMIT = 50;
export const CUSTOM_RITUAL_TITLE_MAX = 40;
export const CUSTOM_RITUAL_PROMPT_TEXT_MAX = 120;

export const CUSTOM_RITUAL_STEP_KINDS = Object.freeze([
  'breath',
  'silence',
  'bell',
  'prompt',
  'grounding',
  'reflection'
]);

/** Default length of a grounding step (matches the 60s grounding practice). */
export const CUSTOM_RITUAL_GROUNDING_DEFAULT_SEC = 60;
/** Upper bound for a grounding step length (same ceiling as silence in files). */
export const CUSTOM_RITUAL_GROUNDING_MAX_SEC = 86400;
/** Optional grounding guide text / reflection prompt, same cap as prompt text. */
export const CUSTOM_RITUAL_STEP_CUE_TEXT_MAX = CUSTOM_RITUAL_PROMPT_TEXT_MAX;
/** Upper bound for an optional reflection countdown; absent = waits for the user. */
export const CUSTOM_RITUAL_REFLECTION_MAX_SEC = 3600;

export const CUSTOM_RITUAL_BELL_ROLES = Object.freeze([
  'open',
  'interval',
  'close'
]);

export const CUSTOM_RITUAL_ORIGINS = Object.freeze(['user', 'starter']);

export const CUSTOM_RITUAL_LOCALES = Object.freeze(['en', 'ja']);

export const CUSTOM_RITUAL_REJECT = Object.freeze({
  PARSE: 'parse',
  VERSION: 'version',
  STRUCTURE: 'structure',
  TOO_MANY_STEPS: 'too_many_steps',
  INVALID_STEP_KIND: 'invalid_step_kind',
  LIBRARY_LIMIT: 'library_limit',
  NOT_FOUND: 'not_found',
  TITLE: 'title'
});

/**
 * @typedef {'breath' | 'silence' | 'bell' | 'prompt' | 'grounding' | 'reflection'} CustomRitualStepKind
 * @typedef {'user' | 'starter'} CustomRitualOrigin
 * @typedef {'en' | 'ja'} CustomRitualLocale
 */

/**
 * @typedef {object} CustomRitualBreathStep
 * @property {'breath'} kind
 * @property {number} inhaleSec
 * @property {number} holdSec
 * @property {number} exhaleSec
 * @property {number} waitSec
 * @property {number} rounds
 */

/**
 * @typedef {object} CustomRitualSilenceStep
 * @property {'silence'} kind
 * @property {number} durationSec
 * @property {number} [intervalBellSec]
 */

/**
 * @typedef {object} CustomRitualBellStep
 * @property {'bell'} kind
 * @property {'open' | 'interval' | 'close'} role
 */

/**
 * @typedef {object} CustomRitualPromptStep
 * @property {'prompt'} kind
 * @property {string} text
 */

/**
 * T152-K1 grounding step: timed like silence, optional short guide text.
 * @typedef {object} CustomRitualGroundingStep
 * @property {'grounding'} kind
 * @property {number} durationSec
 * @property {string} [text]
 */

/**
 * T152-K1 optional closing one-line reflection. `text` is the optional prompt;
 * `durationSec` is an optional countdown after which the step auto-skips.
 * The user's written line is never stored in the ritual definition.
 * @typedef {object} CustomRitualReflectionStep
 * @property {'reflection'} kind
 * @property {string} [text]
 * @property {number} [durationSec]
 */

/**
 * @typedef {CustomRitualBreathStep | CustomRitualSilenceStep | CustomRitualBellStep | CustomRitualPromptStep | CustomRitualGroundingStep | CustomRitualReflectionStep} CustomRitualStep
 */


/**
 * Optional device-local usage fields (library sorting: Most used / Recent).
 * Kept only when valid; never written into portable practice files.
 * @param {Record<string, unknown>} src
 * @param {Record<string, unknown>} ritual
 */
function copyCustomRitualUsageFields(src, ritual) {
  const count = src.useCount;
  if (typeof count === 'number' && Number.isFinite(count) && count >= 0) {
    ritual.useCount = Math.floor(count);
  }
  if (typeof src.lastUsedAt === 'string' && src.lastUsedAt && Number.isFinite(Date.parse(src.lastUsedAt))) {
    ritual.lastUsedAt = src.lastUsedAt;
  }
}

/**
 * @typedef {{
 *   schemaVersion: number,
 *   rituals: CustomRitual[]
 * }} CustomRitualLibrary
 */

/**
 * @typedef {{
 *   id: string,
 *   title: string,
 *   locale: CustomRitualLocale,
 *   origin: CustomRitualOrigin,
 *   createdAt: string,
 *   updatedAt: string,
 *   ambientSoundId: string | null,
 *   steps: CustomRitualStep[]
 * }} CustomRitual
 */

/**
 * @typedef {{
 *   ok: boolean,
 *   reason: string | null,
 *   library: CustomRitualLibrary | null,
 *   warnings: string[]
 * }} CustomRitualLibraryValidation
 */

/**
 * @typedef {{
 *   ok: boolean,
 *   reason: string | null,
 *   ritual: CustomRitual | null,
 *   warnings: string[]
 * }} CustomRitualWriteResult
 */

/**
 * @param {string} [prefix]
 * @returns {string}
 */
export function generateCustomRitualId(prefix = 'crt_') {
  const bytes =
    globalThis.crypto?.randomUUID?.().replace(/-/g, '') ||
    `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
  return `${prefix}${bytes.slice(0, 20)}`;
}

/**
 * @returns {CustomRitualLibrary}
 */
export function createEmptyCustomRitualLibrary() {
  return {
    schemaVersion: CUSTOM_RITUAL_SCHEMA_VERSION,
    rituals: []
  };
}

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
 * @param {unknown} value
 * @param {number} fallback
 * @returns {number}
 */
function asNonNegativeInt(value, fallback) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n;
}

/**
 * @param {unknown} value
 * @param {number} min
 * @param {number} fallback
 * @returns {number}
 */
function asPositiveInt(value, min, fallback) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < min) return fallback;
  return n;
}

/**
 * @param {unknown} raw
 * @param {string[]} warnings
 * @returns {CustomRitualStep | null}
 */
export function normalizeStepForLoad(raw, warnings) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    warnings.push('dropped_invalid_step');
    return null;
  }
  const src = /** @type {Record<string, unknown>} */ (raw);
  const kind = src.kind;
  if (kind === 'ambient') {
    warnings.push('dropped_ambient_step_kind');
    return null;
  }
  if (typeof kind !== 'string' || !CUSTOM_RITUAL_STEP_KINDS.includes(kind)) {
    warnings.push('dropped_unknown_step_kind');
    return null;
  }

  if (kind === 'breath') {
    return {
      kind: 'breath',
      inhaleSec: asPositiveInt(src.inhaleSec, 1, 4),
      holdSec: asNonNegativeInt(src.holdSec, 0),
      exhaleSec: asPositiveInt(src.exhaleSec, 1, 4),
      waitSec: asNonNegativeInt(src.waitSec, 0),
      rounds: asPositiveInt(src.rounds, 1, 1)
    };
  }
  if (kind === 'silence') {
    const durationSec = asPositiveInt(src.durationSec, 1, 60);
    const step = {
      kind: 'silence',
      durationSec
    };
    if (src.intervalBellSec != null && src.intervalBellSec !== '') {
      const intervalBellSec = asNonNegativeInt(src.intervalBellSec, 0);
      if (intervalBellSec > 0) {
        return { ...step, intervalBellSec };
      }
    }
    return step;
  }
  if (kind === 'bell') {
    const role = src.role;
    if (
      role === 'open' ||
      role === 'interval' ||
      role === 'close'
    ) {
      return { kind: 'bell', role };
    }
    warnings.push('bell_role_clamped_open');
    return { kind: 'bell', role: 'open' };
  }
  if (kind === 'grounding') {
    let durationSec = asPositiveInt(src.durationSec, 1, CUSTOM_RITUAL_GROUNDING_DEFAULT_SEC);
    if (durationSec > CUSTOM_RITUAL_GROUNDING_MAX_SEC) {
      durationSec = CUSTOM_RITUAL_GROUNDING_MAX_SEC;
    }
    const cue = asPlainText(src.text).slice(0, CUSTOM_RITUAL_STEP_CUE_TEXT_MAX);
    return cue
      ? { kind: 'grounding', durationSec, text: cue }
      : { kind: 'grounding', durationSec };
  }
  if (kind === 'reflection') {
    // Optional closing step: never dropped for missing text.
    const cue = asPlainText(src.text).slice(0, CUSTOM_RITUAL_STEP_CUE_TEXT_MAX);
    /** @type {{ kind: 'reflection', text?: string, durationSec?: number }} */
    const step = cue ? { kind: 'reflection', text: cue } : { kind: 'reflection' };
    if (src.durationSec != null && src.durationSec !== '') {
      let durationSec = asPositiveInt(src.durationSec, 1, 0);
      if (durationSec > CUSTOM_RITUAL_REFLECTION_MAX_SEC) {
        durationSec = CUSTOM_RITUAL_REFLECTION_MAX_SEC;
      }
      if (durationSec > 0) step.durationSec = durationSec;
    }
    return step;
  }
  // prompt
  let text = asPlainText(src.text).slice(0, CUSTOM_RITUAL_PROMPT_TEXT_MAX);
  if (!text) {
    warnings.push('dropped_empty_prompt_step');
    return null;
  }
  return { kind: 'prompt', text };
}

/**
 * @param {unknown} raw
 * @param {string[]} warnings
 * @returns {CustomRitual | null}
 */
export function normalizeRitualForLoad(raw, warnings) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    warnings.push('skipped_invalid_ritual');
    return null;
  }
  const src = /** @type {Record<string, unknown>} */ (raw);
  const id =
    typeof src.id === 'string' && src.id.trim() ? src.id.trim() : null;
  if (!id) {
    warnings.push('skipped_ritual_missing_id');
    return null;
  }

  const title = asPlainText(src.title).slice(0, CUSTOM_RITUAL_TITLE_MAX);
  if (!title) {
    warnings.push('skipped_ritual_missing_title');
    return null;
  }

  /** @type {CustomRitualLocale} */
  let locale = 'en';
  if (src.locale === 'ja' || src.locale === 'en') {
    locale = src.locale;
  } else if (src.locale != null) {
    warnings.push('locale_clamped_en');
  }

  /** @type {CustomRitualOrigin} */
  let origin = 'user';
  if (src.origin === 'starter' || src.origin === 'user') {
    origin = src.origin;
  } else if (src.origin != null) {
    warnings.push('origin_clamped_user');
  }

  const createdAt =
    typeof src.createdAt === 'string' && src.createdAt
      ? src.createdAt
      : new Date(0).toISOString();
  const updatedAt =
    typeof src.updatedAt === 'string' && src.updatedAt
      ? src.updatedAt
      : createdAt;

  /** @type {string | null} */
  let ambientSoundId = null;
  if (src.ambientSoundId != null && src.ambientSoundId !== '') {
    if (typeof src.ambientSoundId === 'string') {
      ambientSoundId = src.ambientSoundId.trim() || null;
    } else {
      warnings.push('ambient_sound_id_dropped');
    }
  }

  const stepsRaw = Array.isArray(src.steps) ? src.steps : [];
  /** @type {CustomRitualStep[]} */
  const steps = [];
  for (const stepRaw of stepsRaw) {
    const step = normalizeStepForLoad(stepRaw, warnings);
    if (step) steps.push(step);
    if (steps.length >= CUSTOM_RITUAL_MAX_STEPS) {
      if (stepsRaw.length > CUSTOM_RITUAL_MAX_STEPS) {
        warnings.push('steps_truncated_to_max');
      }
      break;
    }
  }

  const ritual = {
    id,
    title,
    locale,
    origin,
    createdAt,
    updatedAt,
    ambientSoundId,
    steps
  };
  copyCustomRitualUsageFields(src, ritual);
  return ritual;
}

/**
 * Load path: tolerate unknown fields, skip bad rituals, never throw.
 * @param {unknown} raw
 * @returns {CustomRitualLibraryValidation}
 */
export function migrateAndNormalizeLibrary(raw) {
  const warnings = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: true,
      reason: null,
      library: createEmptyCustomRitualLibrary(),
      warnings: [...warnings, 'structure_fallback_empty']
    };
  }
  const src = /** @type {Record<string, unknown>} */ (raw);
  const version = Number(src.schemaVersion);
  if (!Number.isFinite(version)) {
    return {
      ok: true,
      reason: null,
      library: createEmptyCustomRitualLibrary(),
      warnings: [...warnings, 'schema_version_fallback_empty']
    };
  }
  if (version > CUSTOM_RITUAL_SCHEMA_VERSION) {
    return {
      ok: false,
      reason: CUSTOM_RITUAL_REJECT.VERSION,
      library: createEmptyCustomRitualLibrary(),
      warnings: [...warnings, 'schema_version_too_high']
    };
  }

  const ritualsRaw = Array.isArray(src.rituals) ? src.rituals : [];
  /** @type {CustomRitual[]} */
  const rituals = [];
  for (const item of ritualsRaw) {
    const ritual = normalizeRitualForLoad(item, warnings);
    if (ritual) rituals.push(ritual);
    if (rituals.length >= CUSTOM_RITUAL_LIBRARY_SOFT_LIMIT) {
      if (ritualsRaw.length > CUSTOM_RITUAL_LIBRARY_SOFT_LIMIT) {
        warnings.push('rituals_truncated_to_soft_limit');
      }
      break;
    }
  }

  return {
    ok: true,
    reason: null,
    library: {
      schemaVersion: CUSTOM_RITUAL_SCHEMA_VERSION,
      rituals
    },
    warnings
  };
}

/**
 * @param {unknown} steps
 * @returns {{ ok: true, steps: CustomRitualStep[] } | { ok: false, reason: string }}
 */
export function validateStepsForWrite(steps) {
  if (!Array.isArray(steps)) {
    return { ok: false, reason: CUSTOM_RITUAL_REJECT.STRUCTURE };
  }
  if (steps.length > CUSTOM_RITUAL_MAX_STEPS) {
    return { ok: false, reason: CUSTOM_RITUAL_REJECT.TOO_MANY_STEPS };
  }
  /** @type {CustomRitualStep[]} */
  const normalized = [];
  const warnings = [];
  for (const raw of steps) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ok: false, reason: CUSTOM_RITUAL_REJECT.STRUCTURE };
    }
    const kind = /** @type {Record<string, unknown>} */ (raw).kind;
    if (kind === 'ambient') {
      return { ok: false, reason: CUSTOM_RITUAL_REJECT.INVALID_STEP_KIND };
    }
    if (typeof kind !== 'string' || !CUSTOM_RITUAL_STEP_KINDS.includes(kind)) {
      return { ok: false, reason: CUSTOM_RITUAL_REJECT.INVALID_STEP_KIND };
    }
    const step = normalizeStepForLoad(raw, warnings);
    if (!step) {
      return { ok: false, reason: CUSTOM_RITUAL_REJECT.STRUCTURE };
    }
    normalized.push(step);
  }
  return { ok: true, steps: normalized };
}

/**
 * @param {unknown} input
 * @param {{ id?: string, createdAt?: string }} [options]
 * @returns {CustomRitualWriteResult}
 */
export function buildCustomRitualFromInput(input, options = {}) {
  const warnings = [];
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {
      ok: false,
      reason: CUSTOM_RITUAL_REJECT.STRUCTURE,
      ritual: null,
      warnings
    };
  }
  const src = /** @type {Record<string, unknown>} */ (input);
  const title = asPlainText(src.title).slice(0, CUSTOM_RITUAL_TITLE_MAX);
  if (!title) {
    return {
      ok: false,
      reason: CUSTOM_RITUAL_REJECT.TITLE,
      ritual: null,
      warnings
    };
  }

  /** @type {CustomRitualLocale} */
  let locale = 'en';
  if (src.locale === 'ja' || src.locale === 'en') {
    locale = src.locale;
  }

  /** @type {CustomRitualOrigin} */
  let origin = 'user';
  if (src.origin === 'starter') {
    origin = 'starter';
  } else if (src.origin === 'user') {
    origin = 'user';
  } else if (src.origin != null) {
    return {
      ok: false,
      reason: CUSTOM_RITUAL_REJECT.STRUCTURE,
      ritual: null,
      warnings
    };
  }

  const stepsResult = validateStepsForWrite(src.steps ?? []);
  if (!stepsResult.ok) {
    return {
      ok: false,
      reason: stepsResult.reason,
      ritual: null,
      warnings
    };
  }

  /** @type {string | null} */
  let ambientSoundId = null;
  if (src.ambientSoundId != null && src.ambientSoundId !== '') {
    if (typeof src.ambientSoundId !== 'string') {
      return {
        ok: false,
        reason: CUSTOM_RITUAL_REJECT.STRUCTURE,
        ritual: null,
        warnings
      };
    }
    ambientSoundId = src.ambientSoundId.trim() || null;
  }

  const now = new Date().toISOString();
  const id =
    options.id ??
    (typeof src.id === 'string' && src.id.trim()
      ? src.id.trim()
      : generateCustomRitualId());
  const createdAt = options.createdAt ?? now;

  const built = {
    ok: true,
    reason: null,
    ritual: {
      id,
      title,
      locale,
      origin,
      createdAt,
      updatedAt: now,
      ambientSoundId,
      steps: stepsResult.steps
    },
    warnings
  };
  copyCustomRitualUsageFields(src, built.ritual);
  return built;
}