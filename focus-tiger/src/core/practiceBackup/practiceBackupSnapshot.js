/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Local export/import + cloud backup · whitelist + snapshot helpers (client).
 */

import {
  PRACTICE_BACKUP_EXPORT_KEYS,
  PRACTICE_BACKUP_V5_ADDED_KEYS,
  PRACTICE_BACKUP_V6_ADDED_KEYS,
  PRACTICE_BACKUP_V7_ADDED_KEYS,
  PRACTICE_BACKUP_V8_ADDED_KEYS,
  PRACTICE_BACKUP_V9_ADDED_KEYS,
  PRACTICE_BACKUP_V10_ADDED_KEYS,
  PRACTICE_BACKUP_V11_ADDED_KEYS,
  PRACTICE_BACKUP_V12_ADDED_KEYS,
  PRACTICE_BACKUP_V13_ADDED_KEYS
} from './localBackupStorageRegistry.js';
import { sanitizeCustomRitualLibraryForBackup } from '../customRitual/customRitualBackup.js';
import { sanitizeReflectionCompanionBackupValue } from '../reflectionCompanion/reflectionCompanionPersistentAdapter.js';
import { sanitizeQuietMomentsBackupValue } from '../quietMomentsPersistentAdapter.js';
import { sanitizeFocusCompanionBackupValue } from '../focusCompanionPersistentAdapter.js';
import { sanitizeQuietWisdomCollectionBackupValue } from '../quietWisdomCollectionPersistentAdapter.js';
import { CUSTOM_RITUAL_STORAGE_KEY } from '../customRitual/customRitualStore.js';
import {
  applyGrowthJourneyFocusStageFromBackup,
  attachStageFloorToLotusValue,
  GROWTH_JOURNEY_FOCUS_STAGE_KEY,
  GROWTH_JOURNEY_STAGE_FLOOR_KEY,
  mergeGrowthJourneyStageFloorFromLotus,
  lotusValueWithoutStageFloor,
  normalizeGrowthJourneyStage,
  readGrowthJourneyStageFloor,
  sanitizeGrowthJourneyFocusStageValue
} from '../growthJourneyStage.js';
import { mergePracticeBackupCloudStoreValue } from './practiceBackupCloudMerge.js';
import {
  LOCAL_SENTENCE_STORAGE_KEY,
  normalizeLocalSentenceBackup,
  readLocalSentenceBackup
} from '../localSentence/localSentencePolicy.js';

export const PRACTICE_BACKUP_SCHEMA_VERSION = 12;

/** Dispatched after a successful local import or cloud restore so in-memory views refresh. */
export const PRACTICE_DATA_IMPORTED_EVENT = 'ft:practice-data-imported';

/**
 * @param {EventTarget | undefined} [target]
 */
export function dispatchPracticeDataImported(target = globalThis) {
  if (typeof Event !== 'function') return;
  target?.dispatchEvent?.(new Event(PRACTICE_DATA_IMPORTED_EVENT));
}

/**
 * @param {EventListener} handler
 * @param {EventTarget | undefined} [target]
 * @returns {() => void} unsubscribe
 */
export function subscribePracticeDataImported(handler, target = globalThis) {
  if (!target?.addEventListener) return () => {};
  target.addEventListener(PRACTICE_DATA_IMPORTED_EVENT, handler);
  return () => {
    target.removeEventListener(PRACTICE_DATA_IMPORTED_EVENT, handler);
  };
}

/** Legacy cloud snapshot (6 keys). Import still accepted via migration. */
export const PRACTICE_BACKUP_V1_STORE_KEYS = Object.freeze([
  'focus-tiger.journey-log.v1',
  'focus-tiger.practice-days.v1',
  'focus-tiger.milestone-glow.v1',
  'focus-tiger.entitlement-ownership.v1',
  'focus-tiger.ritual-completions.v1',
  'focus-tiger.mustard-seed-seal.v1'
]);

export const PRACTICE_BACKUP_V2_STORE_KEYS = Object.freeze([
  ...PRACTICE_BACKUP_V1_STORE_KEYS,
  'focus-tiger.presence-signals.v1',
  'focus-tiger.presence-freetext-l3-consent.v1',
  'focus-tiger.reflections.v1',
  'focus-tiger.locale.v1',
  'focus-tiger.reminder-preference.v1',
  'focus-tiger.companion-mode.v1',
  'focus-tiger.ambient-pref.v1',
  'focus-tiger.session-cues.v1',
  'focus-tiger.system-tts-pref.v1',
  'focus-tiger.contemplative-archive-seals.v1'
]);

export const PRACTICE_BACKUP_V3_STORE_KEYS = Object.freeze([
  ...PRACTICE_BACKUP_V2_STORE_KEYS,
  'focus-tiger.lotus-pond.v1',
  'focus-tiger.tip-jar.v1',
  'focus-tiger.sanctuary-entitlement.v1'
]);

export const PRACTICE_BACKUP_V4_STORE_KEYS = Object.freeze([
  ...PRACTICE_BACKUP_V3_STORE_KEYS,
  'focus-tiger.focus-coins.v1'
]);

export const PRACTICE_BACKUP_V5_STORE_KEYS = Object.freeze([
  ...PRACTICE_BACKUP_V4_STORE_KEYS,
  ...PRACTICE_BACKUP_V5_ADDED_KEYS
]);

export const PRACTICE_BACKUP_V6_STORE_KEYS = Object.freeze([
  ...PRACTICE_BACKUP_V5_STORE_KEYS,
  ...PRACTICE_BACKUP_V6_ADDED_KEYS
]);

export const PRACTICE_BACKUP_V7_STORE_KEYS = Object.freeze([
  ...PRACTICE_BACKUP_V6_STORE_KEYS,
  ...PRACTICE_BACKUP_V7_ADDED_KEYS
]);

export const PRACTICE_BACKUP_V8_STORE_KEYS = Object.freeze([
  ...PRACTICE_BACKUP_V7_STORE_KEYS,
  ...PRACTICE_BACKUP_V8_ADDED_KEYS
]);

export const PRACTICE_BACKUP_V9_STORE_KEYS = Object.freeze([
  ...PRACTICE_BACKUP_V8_STORE_KEYS,
  ...PRACTICE_BACKUP_V9_ADDED_KEYS
]);

export const PRACTICE_BACKUP_V10_STORE_KEYS = Object.freeze([
  ...PRACTICE_BACKUP_V9_STORE_KEYS,
  ...PRACTICE_BACKUP_V10_ADDED_KEYS
]);

export const PRACTICE_BACKUP_V11_STORE_KEYS = Object.freeze([
  ...PRACTICE_BACKUP_V10_STORE_KEYS,
  ...PRACTICE_BACKUP_V11_ADDED_KEYS
]);

/** Schema v12 before practice-imprint.v1 joined the local export whitelist. */
export const PRACTICE_BACKUP_V12_STORE_KEYS = Object.freeze([
  ...PRACTICE_BACKUP_V11_STORE_KEYS,
  ...PRACTICE_BACKUP_V12_ADDED_KEYS
]);

/** Current schema v12 whitelist, including practice-imprint.v1. */
export const PRACTICE_BACKUP_V12_WITH_IMPRINT_STORE_KEYS = Object.freeze([
  ...PRACTICE_BACKUP_V12_STORE_KEYS,
  ...PRACTICE_BACKUP_V13_ADDED_KEYS
]);

export const PRACTICE_BACKUP_STORE_KEYS = PRACTICE_BACKUP_EXPORT_KEYS;

export const PRACTICE_BACKUP_OPT_IN_KEY = 'focus-tiger.practice-backup.v1';

const PRACTICE_IMPRINT_BACKUP_KEY = 'focus-tiger.practice-imprint.v1';
const REFLECTION_MOMENTS_BACKUP_KEY = 'focus-tiger.reflection-moments.v1';

// Marks a parsed legacy backup that predates reflection moments. Object spread
// carries enumerable symbols; JSON backup files never serialize them.
const PRESERVE_REFLECTION_MOMENTS = Symbol('preserveReflectionMoments');

/** @param {any} snapshot */
export function backupPreservesReflectionMoments(snapshot) {
  return Boolean(snapshot && snapshot[PRESERVE_REFLECTION_MOMENTS]);
}

const QUIET_MOMENTS_BACKUP_KEY = 'focus-tiger.quiet-moments.v1';
const APPLE_FOCUS_BACKUP_KEY = 'focus-tiger.apple-focus.v1';
const DEVICE_SETTINGS_BACKUP_KEYS = Object.freeze([
  QUIET_MOMENTS_BACKUP_KEY,
  APPLE_FOCUS_BACKUP_KEY
]);

// Marks a parsed v12 backup written before Quiet Moments / Apple Focus joined
// the local export whitelist.
const PRESERVE_DEVICE_SETTINGS = Symbol('preserveDeviceSettings');

/** @param {any} snapshot */
export function backupPreservesDeviceSettings(snapshot) {
  return Boolean(snapshot && snapshot[PRESERVE_DEVICE_SETTINGS]);
}

function sanitizeDeviceSettingsBackupValue(key, value) {
  return key === QUIET_MOMENTS_BACKUP_KEY
    ? sanitizeQuietMomentsBackupValue(value)
    : sanitizeFocusCompanionBackupValue(value);
}

const QUIET_WISDOM_COLLECTION_BACKUP_KEY = 'focus-tiger.quiet-wisdom-collection.v1';

// Marks a parsed v12 backup written before the Quiet Wisdom collection joined
// the local export whitelist.
const PRESERVE_QUIET_WISDOM_COLLECTION = Symbol('preserveQuietWisdomCollection');

/** @param {any} snapshot */
export function backupPreservesQuietWisdomCollection(snapshot) {
  return Boolean(snapshot && snapshot[PRESERVE_QUIET_WISDOM_COLLECTION]);
}

export const T159_GROWTH_EXTRAS_BACKUP_KEYS = Object.freeze([
  'focus-tiger.clarity-moments.v1',
  'focus-tiger.clarity-moments-prompt-pref.v1',
  'focus-tiger.quiet-reflection.v1',
  'focus-tiger.daily-noticing.v1',
  'focus-tiger.quiet-room-desk-ornaments.v1',
  'focus-tiger.work-end-preference.v1'
]);

// Marks a parsed v12 backup written before T159 promoted these local growth &
// preference keys to the local export whitelist.
const PRESERVE_T159_GROWTH_EXTRAS = Symbol('preserveT159GrowthExtras');

/** @param {any} snapshot */
export function backupPreservesT159GrowthExtras(snapshot) {
  return Boolean(snapshot && snapshot[PRESERVE_T159_GROWTH_EXTRAS]);
}

/** Cloud practice-backup schema (separate from local file schema v1–v6). */
export const PRACTICE_BACKUP_CLOUD_SCHEMA_VERSION = 4;

/** Legacy cloud snapshot (6 keys). Restore still accepted. */
export const PRACTICE_BACKUP_CLOUD_V1_STORE_KEYS = PRACTICE_BACKUP_V1_STORE_KEYS;

/** Current cloud snapshot: v1 keys + lotus + Journey stage floor. */
export const PRACTICE_BACKUP_CLOUD_V2_STORE_KEYS = Object.freeze([
  ...PRACTICE_BACKUP_V1_STORE_KEYS,
  'focus-tiger.lotus-pond.v1',
  GROWTH_JOURNEY_STAGE_FLOOR_KEY
]);

export const PRACTICE_BACKUP_CLOUD_V3_STORE_KEYS = Object.freeze([
  ...PRACTICE_BACKUP_CLOUD_V2_STORE_KEYS,
  'focus-tiger.in-app-notifications.v1'
]);

export const PRACTICE_BACKUP_CLOUD_V4_STORE_KEYS = Object.freeze([
  ...PRACTICE_BACKUP_CLOUD_V3_STORE_KEYS,
  GROWTH_JOURNEY_FOCUS_STAGE_KEY
]);

/**
 * Electron companion-l2 files carried in local backup snapshots.
 * `confideTurnsJsonl` is accepted on **import** of legacy files only; export strips it.
 *
 * @typedef {{
 *   yinPersonalMemory?: unknown | null,
 *   confideTurnsJsonl?: string | null
 * }} PracticeBackupCompanionFiles
 */

/**
 * @typedef {{
 *   schemaVersion: number,
 *   savedAt: string,
 *   stores: Record<string, unknown | null>,
 *   companionFiles?: PracticeBackupCompanionFiles | null,
 *   localSentences?: { entries: { at: string, source: string, text: string }[] } | null
 * }} PracticeBackupSnapshot
 */

/**
 * @param {number} schemaVersion
 * @returns {readonly string[] | null}
 */
export function practiceBackupStoreKeysForSchemaVersion(schemaVersion) {
  if (schemaVersion === 1) return PRACTICE_BACKUP_V1_STORE_KEYS;
  if (schemaVersion === 2) return PRACTICE_BACKUP_V2_STORE_KEYS;
  if (schemaVersion === 3) return PRACTICE_BACKUP_V3_STORE_KEYS;
  if (schemaVersion === 4) return PRACTICE_BACKUP_V4_STORE_KEYS;
  if (schemaVersion === 5) return PRACTICE_BACKUP_V5_STORE_KEYS;
  if (schemaVersion === 6) {
    return PRACTICE_BACKUP_V6_STORE_KEYS;
  }
  if (schemaVersion === 7) {
    return PRACTICE_BACKUP_V7_STORE_KEYS;
  }
  if (schemaVersion === 8) {
    return PRACTICE_BACKUP_V8_STORE_KEYS;
  }
  if (schemaVersion === 9) {
    return PRACTICE_BACKUP_V9_STORE_KEYS;
  }
  if (schemaVersion === 10) {
    return PRACTICE_BACKUP_V10_STORE_KEYS;
  }
  if (schemaVersion === 11) {
    return PRACTICE_BACKUP_V11_STORE_KEYS;
  }
  if (schemaVersion === 12) {
    return PRACTICE_BACKUP_STORE_KEYS;
  }
  if (schemaVersion === PRACTICE_BACKUP_SCHEMA_VERSION) {
    return PRACTICE_BACKUP_STORE_KEYS;
  }
  return null;
}

/**
 * @param {number} cloudSchemaVersion
 * @returns {readonly string[] | null}
 */
export function practiceBackupCloudStoreKeysForSchemaVersion(cloudSchemaVersion) {
  if (cloudSchemaVersion === 1) return PRACTICE_BACKUP_CLOUD_V1_STORE_KEYS;
  if (cloudSchemaVersion === 2) {
    return PRACTICE_BACKUP_CLOUD_V2_STORE_KEYS;
  }
  if (cloudSchemaVersion === 3) {
    return PRACTICE_BACKUP_CLOUD_V3_STORE_KEYS;
  }
  if (cloudSchemaVersion === 4) {
    return PRACTICE_BACKUP_CLOUD_V4_STORE_KEYS;
  }
  if (cloudSchemaVersion === PRACTICE_BACKUP_CLOUD_SCHEMA_VERSION) {
    return PRACTICE_BACKUP_CLOUD_V4_STORE_KEYS;
  }
  return null;
}

/**
 * @param {string | null} raw
 * @returns {unknown | null}
 */
export function parsePracticeBackupStorageRaw(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

/**
 * @param {unknown | null} val
 * @returns {string}
 */
export function stringifyPracticeBackupStorageValue(val) {
  if (val == null) return '';
  if (typeof val === 'string') return val;
  return JSON.stringify(val);
}

/**
 * @param {unknown} companionFiles
 * @returns {PracticeBackupCompanionFiles | undefined}
 */
export function normalizePracticeBackupCompanionFiles(companionFiles) {
  if (!companionFiles || typeof companionFiles !== 'object') return undefined;
  const o = /** @type {Record<string, unknown>} */ (companionFiles);
  /** @type {PracticeBackupCompanionFiles} */
  const out = {};
  if ('yinPersonalMemory' in o) {
    out.yinPersonalMemory = o.yinPersonalMemory ?? null;
  }
  if ('confideTurnsJsonl' in o) {
    const turns = o.confideTurnsJsonl;
    out.confideTurnsJsonl =
      turns == null ? null : typeof turns === 'string' ? turns : null;
  }
  if (
    out.yinPersonalMemory == null &&
    out.confideTurnsJsonl == null &&
    !('yinPersonalMemory' in o) &&
    !('confideTurnsJsonl' in o)
  ) {
    return undefined;
  }
  return out;
}

/**
 * Strip debug-only Confide turns log from backup export / restore apply paths.
 * @param {PracticeBackupCompanionFiles | null | undefined} bundle
 * @returns {PracticeBackupCompanionFiles | null | undefined}
 */
export function stripConfideTurnsFromCompanionBackup(bundle) {
  if (!bundle || typeof bundle !== 'object') return bundle ?? undefined;
  if (!('yinPersonalMemory' in bundle)) {
    return undefined;
  }
  return { yinPersonalMemory: bundle.yinPersonalMemory ?? null };
}

/**
 * @param {Storage | null | undefined} storage
 * @param {() => Date} [now]
 * @returns {PracticeBackupSnapshot}
 */
export function serializePracticeBackupSnapshot(
  storage,
  now = () => new Date()
) {
  /** @type {Record<string, unknown | null>} */
  const stores = {};
  for (const key of PRACTICE_BACKUP_STORE_KEYS) {
    if (!storage) {
      stores[key] = null;
      continue;
    }
    try {
      const raw = storage.getItem(key);
      if (!raw) {
        stores[key] = null;
        continue;
      }
      stores[key] = parsePracticeBackupStorageRaw(raw);
      if (key === REFLECTION_MOMENTS_BACKUP_KEY) {
        stores[key] = sanitizeReflectionCompanionBackupValue(stores[key]);
      }
      if (DEVICE_SETTINGS_BACKUP_KEYS.includes(key) && stores[key] != null) {
        stores[key] = sanitizeDeviceSettingsBackupValue(key, stores[key]);
      }
      if (key === QUIET_WISDOM_COLLECTION_BACKUP_KEY && stores[key] != null) {
        stores[key] = sanitizeQuietWisdomCollectionBackupValue(stores[key]);
      }
      if (key === CUSTOM_RITUAL_STORAGE_KEY && stores[key]) {
        stores[key] = sanitizeCustomRitualLibraryForBackup(stores[key]).library;
      }
      if (key === GROWTH_JOURNEY_FOCUS_STAGE_KEY && stores[key]) {
        stores[key] = sanitizeGrowthJourneyFocusStageValue(stores[key]);
      }
    } catch {
      stores[key] = null;
    }
  }
  const lotusKey = 'focus-tiger.lotus-pond.v1';
  const floor = readGrowthJourneyStageFloor(storage);
  if (floor && stores[lotusKey] && typeof stores[lotusKey] === 'object') {
    stores[lotusKey] = attachStageFloorToLotusValue(stores[lotusKey], floor);
  }
  return {
    schemaVersion: PRACTICE_BACKUP_SCHEMA_VERSION,
    savedAt: now().toISOString(),
    stores,
    localSentences: readLocalSentenceBackup(storage)
  };
}

/**
 * Cloud upload: v4 whitelist. Stage floor and focusStage are separate keys, not embedded in lotus.
 * @param {Storage | null | undefined} storage
 * @param {() => Date} [now]
 * @returns {PracticeBackupSnapshot}
 */
export function serializePracticeBackupCloudSnapshot(
  storage,
  now = () => new Date()
) {
  /** @type {Record<string, unknown | null>} */
  const stores = {};
  for (const key of PRACTICE_BACKUP_CLOUD_V4_STORE_KEYS) {
    if (!storage) {
      stores[key] = null;
      continue;
    }
    try {
      const raw = storage.getItem(key);
      if (!raw) {
        stores[key] = null;
        continue;
      }
      stores[key] = parsePracticeBackupStorageRaw(raw);
      if (key === GROWTH_JOURNEY_FOCUS_STAGE_KEY && stores[key]) {
        stores[key] = sanitizeGrowthJourneyFocusStageValue(stores[key]);
      }
    } catch {
      stores[key] = null;
    }
  }
  const lotusKey = 'focus-tiger.lotus-pond.v1';
  if (stores[lotusKey] && typeof stores[lotusKey] === 'object') {
    stores[lotusKey] = lotusValueWithoutStageFloor(stores[lotusKey]);
  }
  delete stores[LOCAL_SENTENCE_STORAGE_KEY];
  return {
    schemaVersion: PRACTICE_BACKUP_CLOUD_SCHEMA_VERSION,
    savedAt: now().toISOString(),
    stores
  };
}

/**
 * Reject unknown keys; require exact whitelist for schema version.
 * @param {unknown} raw
 * @returns {{ ok: true, snapshot: PracticeBackupSnapshot } | { ok: false, reason: string }}
 */
const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Recursively strip prototype-pollution keys from parsed JSON values.
 * @param {unknown} value
 * @returns {unknown}
 */
function stripPrototypePollutionKeys(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripPrototypePollutionKeys(item));
  }
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) continue;
    out[key] = stripPrototypePollutionKeys(
      /** @type {Record<string, unknown>} */ (value)[key]
    );
  }
  return out;
}

const STRING_STORE_KEYS = new Set([
  'focus-tiger.presence-freetext-l3-consent.v1',
  'focus-tiger.locale.v1',
  'focus-tiger.companion-mode.v1'
]);

const ARRAY_STORE_KEYS = new Set([
  'focus-tiger.reflections.v1',
  'focus-tiger.intentions.v1',
  'focus-tiger.focus-circle-witness-responded.v1'
]);

const CUSTOM_RITUAL_REJECT_WARNINGS = new Set([
  'structure_fallback_empty',
  'schema_version_too_high'
]);

/**
 * @param {unknown} val
 * @returns {val is Record<string, unknown>}
 */
function isPlainRecord(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Validate a single non-null backup store value so malformed values are rejected
 * instead of being normalized to empty or written raw over existing data.
 * @param {string} key
 * @param {unknown} val
 * @returns {boolean}
 */
export function validatePracticeBackupStoreValue(key, val) {
  if (val == null) return true;
  if (STRING_STORE_KEYS.has(key)) {
    return typeof val === 'string';
  }
  if (ARRAY_STORE_KEYS.has(key)) {
    return Array.isArray(val);
  }
  if (
    key === 'focus-tiger.quiet-wisdom-collection.v1' ||
    key === 'focus-tiger.clarity-moments.v1' ||
    key === 'focus-tiger.daily-noticing.v1'
  ) {
    // Stored as a JSON array; non-array shapes degrade safely in their stores.
    return Array.isArray(val) || isPlainRecord(val);
  }
  if (!isPlainRecord(val)) {
    return false;
  }
  switch (key) {
    case 'focus-tiger.journey-log.v1':
    case 'focus-tiger.ritual-completions.v1':
    case 'focus-tiger.presence-signals.v1':
      return Array.isArray(val.entries);
    case 'focus-tiger.practice-days.v1':
      return Array.isArray(val.days);
    case 'focus-tiger.milestone-glow.v1':
      return Array.isArray(val.records) || Array.isArray(val.played);
    case 'focus-tiger.entitlement-ownership.v1':
      return val.owned === undefined || isPlainRecord(val.owned);
    case 'focus-tiger.contemplative-archive-seals.v1':
      return val.revealedEntryIds === undefined || Array.isArray(val.revealedEntryIds);
    case 'focus-tiger.tip-jar.v1':
    case 'focus-tiger.sanctuary-entitlement.v1':
      return val.badgeIds === undefined || Array.isArray(val.badgeIds);
    case 'focus-tiger.focus-coins.v1':
      return val.ownedIds === undefined || Array.isArray(val.ownedIds);
    case 'focus-tiger.stable-prefs.v1':
      return val.focusVoteWindow === undefined || Array.isArray(val.focusVoteWindow);
    case 'focus-tiger.menu-favorites.v1':
      return val.itemIds === undefined || Array.isArray(val.itemIds);
    case 'focus-tiger.growth-state.v1':
      return val.goals === undefined || Array.isArray(val.goals);
    case 'focus-tiger.in-app-notifications.v1':
      return val.items === undefined || Array.isArray(val.items);
    case 'focus-tiger.reflection-moments.v1':
      return (
        (val.moments === undefined || Array.isArray(val.moments)) &&
        (val.observations === undefined || Array.isArray(val.observations)) &&
        (val.nextMomentSeq === undefined ||
          (Number.isSafeInteger(val.nextMomentSeq) && /** @type {number} */ (val.nextMomentSeq) >= 0))
      );
    case 'focus-tiger.quiet-moments.v1':
    case 'focus-tiger.apple-focus.v1':
      return isPlainRecord(val);
    case 'focus-tiger.quiet-wisdom-collection.v1':
      // Corrupt or unexpected shapes are sanitized to the valid saved cards.
      return true;
    case 'focus-tiger.practice-imprint.v1':
      return (
        (val.awardedIds === undefined || Array.isArray(val.awardedIds)) &&
        (val.revealedIds === undefined || Array.isArray(val.revealedIds)) &&
        (val.awardedAt === undefined || isPlainRecord(val.awardedAt))
      );
    case CUSTOM_RITUAL_STORAGE_KEY: {
      if (
        Object.prototype.hasOwnProperty.call(val, 'rituals') &&
        !Array.isArray(val.rituals)
      ) {
        return false;
      }
      const { warnings } = sanitizeCustomRitualLibraryForBackup(val);
      return !warnings.some((w) => CUSTOM_RITUAL_REJECT_WARNINGS.has(w));
    }
    default:
      return true;
  }
}

/**
 * Validate top-level `localSentences` payload in a local backup file.
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isValidLocalSentenceBackupPayload(raw) {
  return isPlainRecord(raw) && Array.isArray(raw.entries);
}

export function parsePracticeBackupSnapshotClient(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, reason: 'not_object' };
  }
  const o = /** @type {Record<string, unknown>} */ (raw);
  const schemaVersion = o.schemaVersion;
  if (typeof schemaVersion !== 'number') {
    return { ok: false, reason: 'schema' };
  }
  let expectedKeys = practiceBackupStoreKeysForSchemaVersion(schemaVersion);
  if (!expectedKeys) {
    return { ok: false, reason: 'schema' };
  }
  if (typeof o.savedAt !== 'string' || !o.savedAt) {
    return { ok: false, reason: 'savedAt' };
  }
  if (!o.stores || typeof o.stores !== 'object' || Array.isArray(o.stores)) {
    return { ok: false, reason: 'stores' };
  }
  let storesIn = /** @type {Record<string, unknown>} */ (o.stores);
  const preserveReflectionMoments =
    schemaVersion === 12 &&
    !Object.prototype.hasOwnProperty.call(storesIn, REFLECTION_MOMENTS_BACKUP_KEY);
  const preserveDeviceSettings =
    schemaVersion === 12 &&
    DEVICE_SETTINGS_BACKUP_KEYS.every(
      (key) => !Object.prototype.hasOwnProperty.call(storesIn, key)
    );
  const preserveQuietWisdomCollection =
    schemaVersion === 12 &&
    !Object.prototype.hasOwnProperty.call(storesIn, QUIET_WISDOM_COLLECTION_BACKUP_KEY);
  const preserveT159GrowthExtras =
    schemaVersion === 12 &&
    T159_GROWTH_EXTRAS_BACKUP_KEYS.every(
      (key) => !Object.prototype.hasOwnProperty.call(storesIn, key)
    );
  if (schemaVersion === 12) {
    const allKnown = Object.keys(storesIn).every((key) => expectedKeys.includes(key));
    const hasCoreV12 = PRACTICE_BACKUP_V12_STORE_KEYS.every((key) =>
      Object.prototype.hasOwnProperty.call(storesIn, key)
    );
    if (allKnown && hasCoreV12) {
      let patched = false;
      const copy = { ...storesIn };
      if (!Object.prototype.hasOwnProperty.call(copy, PRACTICE_IMPRINT_BACKUP_KEY)) {
        copy[PRACTICE_IMPRINT_BACKUP_KEY] = null;
        patched = true;
      }
      if (preserveReflectionMoments) {
        copy[REFLECTION_MOMENTS_BACKUP_KEY] = null;
        patched = true;
      }
      if (preserveDeviceSettings) {
        for (const key of DEVICE_SETTINGS_BACKUP_KEYS) copy[key] = null;
        patched = true;
      }
      if (preserveQuietWisdomCollection) {
        copy[QUIET_WISDOM_COLLECTION_BACKUP_KEY] = null;
        patched = true;
      }
      if (preserveT159GrowthExtras) {
        for (const key of T159_GROWTH_EXTRAS_BACKUP_KEYS) copy[key] = null;
        patched = true;
      }
      if (patched) storesIn = copy;
    }
  }
  const keys = Object.keys(storesIn);
  if (keys.length !== expectedKeys.length) {
    return { ok: false, reason: 'key_count' };
  }
  /** @type {Record<string, unknown | null>} */
  const stores = {};
  for (const key of expectedKeys) {
    if (!Object.prototype.hasOwnProperty.call(storesIn, key)) {
      return { ok: false, reason: `missing:${key}` };
    }
    const cleaned = storesIn[key] == null ? null : stripPrototypePollutionKeys(storesIn[key]);
    if (cleaned != null && !validatePracticeBackupStoreValue(key, cleaned)) {
      return { ok: false, reason: `invalid_store:${key}` };
    }
    stores[key] =
      key === REFLECTION_MOMENTS_BACKUP_KEY && cleaned != null
        ? sanitizeReflectionCompanionBackupValue(cleaned)
        : DEVICE_SETTINGS_BACKUP_KEYS.includes(key) && cleaned != null
          ? sanitizeDeviceSettingsBackupValue(key, cleaned)
          : key === QUIET_WISDOM_COLLECTION_BACKUP_KEY && cleaned != null
            ? sanitizeQuietWisdomCollectionBackupValue(cleaned)
            : cleaned;
  }
  for (const key of keys) {
    if (!expectedKeys.includes(key)) {
      return { ok: false, reason: `extra:${key}` };
    }
  }
  const companionFiles =
    schemaVersion >= 2
      ? normalizePracticeBackupCompanionFiles(
          o.companionFiles == null ? undefined : stripPrototypePollutionKeys(o.companionFiles)
        )
      : undefined;
  let localSentences;
  if (Object.prototype.hasOwnProperty.call(o, 'localSentences')) {
    if (!isValidLocalSentenceBackupPayload(o.localSentences)) {
      return { ok: false, reason: 'invalid_local_sentences' };
    }
    localSentences = normalizeLocalSentenceBackup(o.localSentences);
  }
  return {
    ok: true,
    snapshot: {
      schemaVersion,
      savedAt: o.savedAt,
      stores,
      ...(preserveReflectionMoments ? { [PRESERVE_REFLECTION_MOMENTS]: true } : {}),
      ...(preserveDeviceSettings ? { [PRESERVE_DEVICE_SETTINGS]: true } : {}),
      ...(preserveQuietWisdomCollection ? { [PRESERVE_QUIET_WISDOM_COLLECTION]: true } : {}),
      ...(preserveT159GrowthExtras ? { [PRESERVE_T159_GROWTH_EXTRAS]: true } : {}),
      ...(companionFiles ? { companionFiles } : {}),
      ...(localSentences ? { localSentences } : {})
    }
  };
}

/**
 * Parse cloud practice-backup snapshot (schema v1, v2, or v3).
 * @param {unknown} raw
 * @returns {{ ok: true, snapshot: PracticeBackupSnapshot } | { ok: false, reason: string }}
 */
export function parsePracticeBackupCloudSnapshotClient(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, reason: 'not_object' };
  }
  const o = /** @type {Record<string, unknown>} */ (raw);
  const schemaVersion = o.schemaVersion;
  if (typeof schemaVersion !== 'number') {
    return { ok: false, reason: 'schema' };
  }
  const expectedKeys = practiceBackupCloudStoreKeysForSchemaVersion(schemaVersion);
  if (!expectedKeys) {
    return { ok: false, reason: 'schema' };
  }
  if (typeof o.savedAt !== 'string' || !o.savedAt) {
    return { ok: false, reason: 'savedAt' };
  }
  if (!o.stores || typeof o.stores !== 'object' || Array.isArray(o.stores)) {
    return { ok: false, reason: 'stores' };
  }
  const storesIn = /** @type {Record<string, unknown>} */ (o.stores);
  const keys = Object.keys(storesIn);
  if (keys.length !== expectedKeys.length) {
    return { ok: false, reason: 'key_count' };
  }
  /** @type {Record<string, unknown | null>} */
  const stores = {};
  for (const key of expectedKeys) {
    if (!Object.prototype.hasOwnProperty.call(storesIn, key)) {
      return { ok: false, reason: `missing:${key}` };
    }
    const cleaned = storesIn[key] == null ? null : stripPrototypePollutionKeys(storesIn[key]);
    if (cleaned != null && !validatePracticeBackupStoreValue(key, cleaned)) {
      return { ok: false, reason: `invalid_store:${key}` };
    }
    stores[key] = cleaned;
  }
  for (const key of keys) {
    if (!expectedKeys.includes(key)) {
      return { ok: false, reason: `extra:${key}` };
    }
  }
  return {
    ok: true,
    snapshot: {
      schemaVersion,
      savedAt: o.savedAt,
      stores
    }
  };
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} key
 * @returns {boolean} true if empty / absent
 */
export function isPracticeBackupStoreEmpty(storage, key) {
  if (!storage) return true;
  let raw = null;
  try {
    raw = storage.getItem(key);
  } catch {
    return true;
  }
  if (!raw) return true;

  if (key === 'focus-tiger.presence-freetext-l3-consent.v1') {
    return raw !== 'granted' && raw !== 'denied';
  }
  if (key === 'focus-tiger.locale.v1' || key === 'focus-tiger.companion-mode.v1') {
    return !String(raw).trim();
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return !String(raw).trim();
  }
  if (!parsed || typeof parsed !== 'object') return true;

  switch (key) {
    case 'focus-tiger.journey-log.v1':
      return !Array.isArray(parsed.entries) || parsed.entries.length === 0;
    case 'focus-tiger.practice-days.v1':
      return !Array.isArray(parsed.days) || parsed.days.length === 0;
    case 'focus-tiger.milestone-glow.v1':
      if (Array.isArray(parsed.records)) return parsed.records.length === 0;
      return !Array.isArray(parsed.played) || parsed.played.length === 0;
    case 'focus-tiger.entitlement-ownership.v1': {
      const owned =
        parsed.owned && typeof parsed.owned === 'object' ? parsed.owned : {};
      return Object.keys(owned).length === 0;
    }
    case 'focus-tiger.ritual-completions.v1':
      return !Array.isArray(parsed.entries) || parsed.entries.length === 0;
    case 'focus-tiger.mustard-seed-seal.v1':
      return parsed.revealed !== true;
    case 'focus-tiger.contemplative-archive-seals.v1': {
      const ids = parsed.revealedEntryIds;
      return !Array.isArray(ids) || ids.length === 0;
    }
    case 'focus-tiger.presence-signals.v1':
      return !Array.isArray(parsed.entries) || parsed.entries.length === 0;
    case 'focus-tiger.reflections.v1':
      return !Array.isArray(parsed) || parsed.length === 0;
    case 'focus-tiger.reminder-preference.v1':
      return (
        typeof parsed.hour !== 'number' ||
        typeof parsed.minute !== 'number'
      );
    case 'focus-tiger.lotus-pond.v1': {
      const mins = Number(parsed.lifetimeMinutes);
      return !Number.isFinite(mins) || mins <= 0;
    }
    case GROWTH_JOURNEY_STAGE_FLOOR_KEY:
      return !normalizeGrowthJourneyStage(parsed.highestStage);
    case GROWTH_JOURNEY_FOCUS_STAGE_KEY: {
      const cleaned = sanitizeGrowthJourneyFocusStageValue(parsed);
      return !cleaned || cleaned.focusStage == null;
    }
    case 'focus-tiger.tip-jar.v1':
      return !Array.isArray(parsed.badgeIds) || parsed.badgeIds.length === 0;
    case 'focus-tiger.sanctuary-entitlement.v1':
      return (
        parsed.unlocked !== true &&
        (!Array.isArray(parsed.badgeIds) || parsed.badgeIds.length === 0)
      );
    case 'focus-tiger.focus-coins.v1': {
      const balance = Number(parsed.balance);
      return (
        (!Number.isFinite(balance) || balance <= 0) &&
        (!Array.isArray(parsed.ownedIds) || parsed.ownedIds.length === 0)
      );
    }
    case 'focus-tiger.focus-essence.v1': {
      const total = Number(parsed.essenceTotal);
      return !Number.isFinite(total) || total <= 0;
    }
    case 'focus-tiger.stable-prefs.v1': {
      const votes = Array.isArray(parsed.focusVoteWindow) ? parsed.focusVoteWindow : [];
      const hasStable = parsed.focusMinutes && typeof parsed.focusMinutes === 'object';
      return !hasStable && votes.length === 0 && parsed.focusAwaitingVote !== true;
    }
    case 'focus-tiger.menu-favorites.v1': {
      const ids = parsed.itemIds;
      return !Array.isArray(ids) || ids.length === 0;
    }
    case 'focus-tiger.focus-duration-pref.v1': {
      const minutes = Number(parsed.minutes);
      return !Number.isFinite(minutes) || minutes <= 0;
    }
    case 'focus-tiger.intentions.v1':
      return !Array.isArray(parsed) || parsed.length === 0;
    case 'focus-tiger.quiet-together.v1':
      return typeof parsed.enabled !== 'boolean';
    case 'focus-tiger.focus-circle.v1':
      return !parsed.circleId || !parsed.memberId;
    case 'focus-tiger.focus-circle-witness-responded.v1':
      return !Array.isArray(parsed) || parsed.length === 0;
    case 'focus-tiger.focus-circle-passive-share.v1':
      return typeof parsed.sharePassiveMarks !== 'boolean';
    case 'focus-tiger.focus-circle-was-here-mark.v1':
      return !parsed.dayKey;
    case 'focus-tiger.focus-circle-identity.v1':
      return !parsed.nickname && !parsed.badgeKey;
    case 'focus-tiger.focus-circle-identity-hidden.v1':
      return !parsed || typeof parsed !== 'object' || Object.keys(parsed).length === 0;
    case 'focus-tiger.ambient-pref.v1':
    case 'focus-tiger.session-cues.v1':
    case 'focus-tiger.system-tts-pref.v1':
      return Object.keys(parsed).length === 0;
    // v10-v11 whitelist keys: without these cases they fell through to the
    // default (always empty), so a device holding only custom rituals / inbox
    // rows / a last-home-practice choice looked "completely empty" and local
    // import skipped the overwrite confirmation.
    case 'focus-tiger.custom-rituals.v1': {
      const rituals = parsed.rituals;
      return !Array.isArray(rituals) || rituals.length === 0;
    }
    case 'focus-tiger.in-app-notifications.v1': {
      const items = parsed.items;
      return !Array.isArray(items) || items.length === 0;
    }
    case 'focus-tiger.last-home-practice.v1':
      return typeof parsed.kind !== 'string' || !parsed.kind.trim();
    case 'focus-tiger.growth-state.v1': {
      const goals = parsed.goals;
      return !Array.isArray(goals) || goals.length === 0;
    }
    case 'focus-tiger.quiet-moments.v1':
    case 'focus-tiger.apple-focus.v1':
      // Any stored settings record counts as data worth an overwrite prompt.
      return !(parsed && typeof parsed === 'object');
    case 'focus-tiger.quiet-wisdom-collection.v1':
    case 'focus-tiger.clarity-moments.v1':
    case 'focus-tiger.daily-noticing.v1':
      return !Array.isArray(parsed) || parsed.length === 0;
    case 'focus-tiger.quiet-reflection.v1': {
      const weeks = parsed.weeks;
      return !(weeks && typeof weeks === 'object' && Object.keys(weeks).length > 0);
    }
    case 'focus-tiger.clarity-moments-prompt-pref.v1':
    case 'focus-tiger.quiet-room-desk-ornaments.v1':
    case 'focus-tiger.work-end-preference.v1':
      return !(parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0);
    case 'focus-tiger.reflection-moments.v1':
      return (
        (!Array.isArray(parsed.moments) || parsed.moments.length === 0) &&
        (!Array.isArray(parsed.observations) || parsed.observations.length === 0) &&
        parsed.optInEnabled !== true
      );
    case 'focus-tiger.practice-imprint.v1': {
      const awarded = Array.isArray(parsed.awardedIds) ? parsed.awardedIds : [];
      const revealed = Array.isArray(parsed.revealedIds) ? parsed.revealedIds : [];
      return awarded.length === 0 && revealed.length === 0;
    }
    default:
      return true;
  }
}

/**
 * Auto-restore only when ALL whitelist keys are empty.
 * @param {Storage | null | undefined} storage
 */
export function isPracticeBackupWhitelistCompletelyEmpty(storage) {
  return PRACTICE_BACKUP_STORE_KEYS.every((key) =>
    isPracticeBackupStoreEmpty(storage, key)
  );
}

/**
 * Stable fingerprint of whitelist stores (ignores savedAt).
 * @param {PracticeBackupSnapshot | null | undefined} snapshot
 */
export function practiceBackupStoresFingerprint(snapshot) {
  try {
    return JSON.stringify({
      stores: snapshot?.stores ?? null,
      companionFiles: snapshot?.companionFiles ?? null
    });
  } catch {
    return '';
  }
}

/**
 * @param {string | null} prev
 * @param {string} next
 */
function storageTextUnchanged(prev, next) {
  if (prev === next) return true;
  if (prev == null) return false;
  try {
    return JSON.stringify(JSON.parse(prev)) === JSON.stringify(JSON.parse(next));
  } catch {
    return prev === next;
  }
}

export function writePracticeBackupStoresRaw(storage, snapshot) {
  if (!storage) return { wrote: 0, skipped: 0 };
  let wrote = 0;
  let skipped = 0;
  const keys =
    practiceBackupStoreKeysForSchemaVersion(snapshot.schemaVersion) ??
    PRACTICE_BACKUP_STORE_KEYS;
  for (const key of keys) {
    let val = snapshot.stores[key];
    if (DEVICE_SETTINGS_BACKUP_KEYS.includes(key)) {
      if (backupPreservesDeviceSettings(snapshot)) {
        skipped += 1;
        continue;
      }
      if (val != null) val = sanitizeDeviceSettingsBackupValue(key, val);
    }
    if (key === QUIET_WISDOM_COLLECTION_BACKUP_KEY) {
      if (backupPreservesQuietWisdomCollection(snapshot)) {
        skipped += 1;
        continue;
      }
      if (val != null) val = sanitizeQuietWisdomCollectionBackupValue(val);
    }
    if (key === REFLECTION_MOMENTS_BACKUP_KEY) {
      if (backupPreservesReflectionMoments(snapshot)) {
        skipped += 1;
        continue;
      }
      if (val != null) val = sanitizeReflectionCompanionBackupValue(val);
    }
    try {
      if (key === 'focus-tiger.lotus-pond.v1' && val && typeof val === 'object') {
        mergeGrowthJourneyStageFloorFromLotus(storage, val);
        val = lotusValueWithoutStageFloor(val);
      }
      if (key === GROWTH_JOURNEY_FOCUS_STAGE_KEY) {
        const cleaned = sanitizeGrowthJourneyFocusStageValue(val);
        if (!cleaned) {
          skipped += 1;
          continue;
        }
        const next = stringifyPracticeBackupStorageValue(cleaned);
        if (storageTextUnchanged(storage.getItem(key), next)) {
          skipped += 1;
        } else {
          applyGrowthJourneyFocusStageFromBackup(storage, cleaned);
          wrote += 1;
        }
        continue;
      }
      if (val == null) {
        if (storage.getItem(key) == null) {
          skipped += 1;
        } else {
          storage.removeItem(key);
          wrote += 1;
        }
      } else {
        const next = stringifyPracticeBackupStorageValue(val);
        if (storageTextUnchanged(storage.getItem(key), next)) {
          skipped += 1;
        } else {
          if (key === CUSTOM_RITUAL_STORAGE_KEY) {
            const sanitized = sanitizeCustomRitualLibraryForBackup(
              parsePracticeBackupStorageRaw(next)
            );
            storage.setItem(key, JSON.stringify(sanitized.library));
          } else {
            storage.setItem(key, next);
          }
          wrote += 1;
        }
      }
    } catch {
      // ignore quota
    }
  }
  return { wrote, skipped };
}

/**
 * Write cloud snapshot keys only (v1 or v2). Union merge (T93 D1);
 * cloud null must not delete a local key. Stage floor still max(local, cloud).
 * @param {Storage | null | undefined} storage
 * @param {PracticeBackupSnapshot} snapshot
 */
export function writePracticeBackupCloudStoresRaw(storage, snapshot) {
  if (!storage) return { wrote: 0, skipped: 0 };
  let wrote = 0;
  let skipped = 0;
  const keys = [
    ...(practiceBackupCloudStoreKeysForSchemaVersion(snapshot.schemaVersion) ??
      PRACTICE_BACKUP_CLOUD_V4_STORE_KEYS)
  ];
  const lotusKey = 'focus-tiger.lotus-pond.v1';
  if (
    snapshot.stores &&
    snapshot.stores[lotusKey] &&
    typeof snapshot.stores[lotusKey] === 'object' &&
    !keys.includes(lotusKey)
  ) {
    keys.push(lotusKey);
  }
  for (const key of keys) {
    let val = snapshot.stores[key];
    try {
      if (key === 'focus-tiger.lotus-pond.v1' && val && typeof val === 'object') {
        val = lotusValueWithoutStageFloor(val);
      }
      if (key === GROWTH_JOURNEY_STAGE_FLOOR_KEY) {
        if (val && typeof val === 'object') {
          const incoming = normalizeGrowthJourneyStage(
            /** @type {{ highestStage?: unknown }} */ (val).highestStage
          );
          if (incoming) {
            mergeGrowthJourneyStageFloorFromLotus(storage, {
              growthJourneyStageFloor: incoming
            });
            wrote += 1;
            continue;
          }
        }
        skipped += 1;
        continue;
      }
      if (key === GROWTH_JOURNEY_FOCUS_STAGE_KEY) {
        const cleaned = sanitizeGrowthJourneyFocusStageValue(val);
        if (!cleaned) {
          skipped += 1;
          continue;
        }
        const next = stringifyPracticeBackupStorageValue(cleaned);
        if (storageTextUnchanged(storage.getItem(key), next)) {
          skipped += 1;
        } else {
          applyGrowthJourneyFocusStageFromBackup(storage, cleaned);
          wrote += 1;
        }
        continue;
      }
      const localVal = parsePracticeBackupStorageRaw(storage.getItem(key));
      const merged = mergePracticeBackupCloudStoreValue(key, localVal, val);
      if (merged == null) {
        skipped += 1;
        continue;
      }
      const next = stringifyPracticeBackupStorageValue(merged);
      if (storageTextUnchanged(storage.getItem(key), next)) {
        skipped += 1;
      } else {
        storage.setItem(key, next);
        wrote += 1;
      }
    } catch {
      // ignore quota
    }
  }
  return { wrote, skipped };
}
