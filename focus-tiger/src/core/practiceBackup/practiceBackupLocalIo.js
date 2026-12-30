/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Local export/import for practice-memory snapshot (same schema as cloud backup).
 */

import {
  serializePracticeBackupSnapshot,
  parsePracticeBackupSnapshotClient,
  PRACTICE_DATA_IMPORTED_EVENT,
  dispatchPracticeDataImported,
  isPracticeBackupWhitelistCompletelyEmpty,
  isValidLocalSentenceBackupPayload,
  subscribePracticeDataImported,
  validatePracticeBackupStoreValue,
  isPracticeBackupStoreEmpty,
  PRACTICE_BACKUP_SCHEMA_VERSION,
  PRACTICE_BACKUP_STORE_KEYS,
  PRACTICE_BACKUP_V2_STORE_KEYS,
  PRACTICE_BACKUP_V1_STORE_KEYS,
  PRACTICE_BACKUP_V3_STORE_KEYS,
  PRACTICE_BACKUP_V4_STORE_KEYS,
  PRACTICE_BACKUP_V5_STORE_KEYS,
  PRACTICE_BACKUP_V6_STORE_KEYS,
  PRACTICE_BACKUP_V7_STORE_KEYS,
  PRACTICE_BACKUP_V8_STORE_KEYS,
  PRACTICE_BACKUP_V9_STORE_KEYS,
  PRACTICE_BACKUP_V10_STORE_KEYS,
  PRACTICE_BACKUP_V11_STORE_KEYS,
  PRACTICE_BACKUP_V12_STORE_KEYS,
  practiceBackupStoreKeysForSchemaVersion,
  stringifyPracticeBackupStorageValue,
  parsePracticeBackupStorageRaw,
  stripConfideTurnsFromCompanionBackup,
  backupPreservesReflectionMoments,
  backupPreservesDeviceSettings,
  backupPreservesQuietWisdomCollection,
  backupPreservesT159GrowthExtras,
  T159_GROWTH_EXTRAS_BACKUP_KEYS
} from './practiceBackupSnapshot.js';
import { REFLECTION_MOMENTS_STORAGE_KEY } from '../localStateKeys.js';
import {
  PRACTICE_BACKUP_MAX_IMPORT_BYTES,
  computePracticeBackupIntegrity,
  countBackupSnapshotRecords,
  verifyPracticeBackupIntegrity
} from './practiceBackupIntegrity.js';
import {
  readCompanionBackupBundle,
  writeCompanionBackupBundle
} from './practiceBackupCompanionIo.js';
import { reconcileDailyCompletionAfterRestore } from './practiceBackupDailyCompletionReconcile.js';
import { reconcileEntitlementAfterPracticeRestore } from './practiceBackupEntitlementReconcile.js';
import { normalizeSnapshotStoresForApply } from './practiceBackupSync.js';
import {
  LOCAL_SENTENCE_STORAGE_KEY,
  readLocalSentenceBackup,
  writeLocalSentenceBackup
} from '../localSentence/localSentencePolicy.js';
import {
  GROWTH_JOURNEY_FOCUS_STAGE_KEY,
  GROWTH_JOURNEY_STAGE_FLOOR_KEY,
  lotusValueWithoutStageFloor,
  mergeGrowthJourneyStageFloorFromLotusDetailed,
  sanitizeGrowthJourneyFocusStageValue
} from '../growthJourneyStage.js';
import { sanitizeCustomRitualLibraryForBackup } from '../customRitual/customRitualBackup.js';
import { CUSTOM_RITUAL_STORAGE_KEY } from '../customRitual/customRitualStore.js';
import { gentlePracticeBackupStorageFailureReason } from './practiceBackupGentleErrors.js';

export {
  PRACTICE_DATA_IMPORTED_EVENT,
  dispatchPracticeDataImported,
  subscribePracticeDataImported
};

/**
 * Friendly local time for import preview (no extra date lib).
 * @param {string} iso
 * @param {() => Date} [now]
 * @param {(key: string) => string} [translate]
 */
export function formatPracticeImportSavedAt(
  iso,
  now = () => new Date(),
  translate = (key) => key
) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso || '');
  const pad = (n) => String(n).padStart(2, '0');
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const n = now();
  const sameDay =
    d.getFullYear() === n.getFullYear() &&
    d.getMonth() === n.getMonth() &&
    d.getDate() === n.getDate();
  if (sameDay) {
    return translate('LOCAL_DATA_IMPORT_SAVED_TODAY').replace('{time}', hm);
  }
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hm}`;
}

/** @typedef {string} PracticeDataCategoryId */

/** @type {readonly { id: PracticeDataCategoryId, storeKey?: string, companionField?: string }[]} */
export const PRACTICE_DATA_CATEGORY_DEFS = Object.freeze([
  { id: 'journey_log', storeKey: 'focus-tiger.journey-log.v1' },
  { id: 'practice_days', storeKey: 'focus-tiger.practice-days.v1' },
  { id: 'lotus_pond', storeKey: 'focus-tiger.lotus-pond.v1' },
  { id: 'tip_kindness_badges', storeKey: 'focus-tiger.tip-jar.v1' },
  { id: 'sanctuary_badges', storeKey: 'focus-tiger.sanctuary-entitlement.v1' },
  { id: 'focus_coins', storeKey: 'focus-tiger.focus-coins.v1' },
  { id: 'focus_essence', storeKey: 'focus-tiger.focus-essence.v1' },
  { id: 'milestone_glow', storeKey: 'focus-tiger.milestone-glow.v1' },
  { id: 'entitlement_ownership', storeKey: 'focus-tiger.entitlement-ownership.v1' },
  { id: 'ritual_completions', storeKey: 'focus-tiger.ritual-completions.v1' },
  { id: 'mustard_seed_seal', storeKey: 'focus-tiger.mustard-seed-seal.v1' },
  {
    id: 'contemplative_archive_seals',
    storeKey: 'focus-tiger.contemplative-archive-seals.v1'
  },
  { id: 'presence_signals', storeKey: 'focus-tiger.presence-signals.v1' },
  { id: 'reflections', storeKey: 'focus-tiger.reflections.v1' },
  { id: 'yin_memory', companionField: 'yinPersonalMemory' },
  { id: 'locale_pref', storeKey: 'focus-tiger.locale.v1' },
  { id: 'reminder_pref', storeKey: 'focus-tiger.reminder-preference.v1' },
  { id: 'companion_mode', storeKey: 'focus-tiger.companion-mode.v1' },
  { id: 'ambient_pref', storeKey: 'focus-tiger.ambient-pref.v1' },
  { id: 'session_cues', storeKey: 'focus-tiger.session-cues.v1' },
  { id: 'system_tts_pref', storeKey: 'focus-tiger.system-tts-pref.v1' },
  { id: 'focus_duration_pref', storeKey: 'focus-tiger.focus-duration-pref.v1' },
  { id: 'stable_prefs', storeKey: 'focus-tiger.stable-prefs.v1' },
  { id: 'menu_favorites', storeKey: 'focus-tiger.menu-favorites.v1' },
  { id: 'growth_state', storeKey: 'focus-tiger.growth-state.v1' },
  { id: 'intentions', storeKey: 'focus-tiger.intentions.v1' },
  { id: 'quiet_together', storeKey: 'focus-tiger.quiet-together.v1' },
  { id: 'focus_circle', storeKey: 'focus-tiger.focus-circle.v1' },
  {
    id: 'focus_circle_witness',
    storeKey: 'focus-tiger.focus-circle-witness-responded.v1'
  },
  {
    id: 'focus_circle_passive_share',
    storeKey: 'focus-tiger.focus-circle-passive-share.v1'
  },
  {
    id: 'focus_circle_was_here',
    storeKey: 'focus-tiger.focus-circle-was-here-mark.v1'
  },
  { id: 'focus_circle_identity', storeKey: 'focus-tiger.focus-circle-identity.v1' },
  {
    id: 'focus_circle_identity_hidden',
    storeKey: 'focus-tiger.focus-circle-identity-hidden.v1'
  }
]);

/**
 * @param {Date} [now]
 */
export function buildPracticeExportFilename(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const y = now.getFullYear();
  const m = pad(now.getMonth() + 1);
  const d = pad(now.getDate());
  const hh = pad(now.getHours());
  const mm = pad(now.getMinutes());
  const ss = pad(now.getSeconds());
  return `focus-tiger-backup-${y}-${m}-${d}-${hh}${mm}${ss}.json`;
}

/**
 * @param {Storage | null | undefined} storage
 * @param {() => Date} [now]
 */
export async function createPracticeExportPayload(storage, now = () => new Date(), opts = {}) {
  const snapshot = serializePracticeBackupSnapshot(storage, now);
  const companionFiles = await readCompanionBackupBundle();
  const exportCompanion = stripConfideTurnsFromCompanionBackup(companionFiles);
  if (exportCompanion) {
    snapshot.companionFiles = exportCompanion;
  }
  const integrity = computePracticeBackupIntegrity(snapshot);
  const exportPayload = opts?.includeIntegrity === true ? { ...snapshot, integrity } : snapshot;
  const recordSummary = countBackupSnapshotRecords(snapshot);
  return {
    snapshot,
    integrity,
    recordSummary,
    json: JSON.stringify(exportPayload, null, 2),
    filename: buildPracticeExportFilename(now())
  };
}

/**
 * @param {unknown} raw
 * @returns {{ ok: true, snapshot: import('./practiceBackupSnapshot.js').PracticeBackupSnapshot } | { ok: false, reason: string, messageKey: string }}
 */
export function validatePracticeImportPayload(raw) {
  if (typeof raw === 'string' && raw.length > PRACTICE_BACKUP_MAX_IMPORT_BYTES) {
    return { ok: false, reason: 'file_too_large', messageKey: 'LOCAL_DATA_IMPORT_ERR_TOO_LARGE' };
  }
  let parsed;
  try {
    parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return { ok: false, reason: 'invalid_json', messageKey: 'LOCAL_DATA_IMPORT_ERR_JSON' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, reason: 'not_object', messageKey: 'LOCAL_DATA_IMPORT_ERR_FORMAT' };
  }
  const integrityCheck = verifyPracticeBackupIntegrity(/** @type {Record<string, unknown>} */ (parsed));
  if (!integrityCheck.ok) {
    return {
      ok: false,
      reason: 'integrity_mismatch',
      messageKey: 'LOCAL_DATA_IMPORT_ERR_INTEGRITY'
    };
  }
  const version = /** @type {{ schemaVersion?: unknown }} */ (parsed).schemaVersion;
  if (typeof version !== 'number') {
    return { ok: false, reason: 'missing_version', messageKey: 'LOCAL_DATA_IMPORT_ERR_FORMAT' };
  }
  if (version > PRACTICE_BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      reason: 'version_too_new',
      messageKey: 'LOCAL_DATA_IMPORT_ERR_VERSION_NEW'
    };
  }
  let working = parsed;
  let cursor = version;
  while (cursor < PRACTICE_BACKUP_SCHEMA_VERSION) {
    const migrated = migratePracticeSnapshot(working, cursor, cursor + 1);
    if (!migrated.ok) {
      return {
        ok: false,
        reason: migrated.reason,
        messageKey: 'LOCAL_DATA_IMPORT_ERR_VERSION_OLD'
      };
    }
    working = migrated.snapshot;
    cursor += 1;
  }
  const check = parsePracticeBackupSnapshotClient(working);
  if (!check.ok) {
    return { ok: false, reason: check.reason, messageKey: 'LOCAL_DATA_IMPORT_ERR_FORMAT' };
  }
  return { ok: true, snapshot: check.snapshot };
}

/**
 * @param {unknown} snapshot
 * @param {number} fromVersion
 * @param {number} toVersion
 */
export function migratePracticeSnapshot(snapshot, fromVersion, toVersion) {
  if (fromVersion === toVersion) {
    return { ok: true, snapshot };
  }
  if (fromVersion === 1 && toVersion === 2) {
    if (!snapshot || typeof snapshot !== 'object') {
      return { ok: false, reason: 'not_object' };
    }
    const o = /** @type {Record<string, unknown>} */ (snapshot);
    const storesIn =
      o.stores && typeof o.stores === 'object' && !Array.isArray(o.stores)
        ? /** @type {Record<string, unknown>} */ (o.stores)
        : {};
    /** @type {Record<string, unknown | null>} */
    const stores = {};
    for (const key of PRACTICE_BACKUP_V2_STORE_KEYS) {
      if (key in storesIn) {
        stores[key] = storesIn[key] ?? null;
      } else if (PRACTICE_BACKUP_V1_STORE_KEYS.includes(key)) {
        stores[key] = storesIn[key] ?? null;
      } else {
        stores[key] = null;
      }
    }
    return {
      ok: true,
      snapshot: {
        schemaVersion: 2,
        savedAt: typeof o.savedAt === 'string' ? o.savedAt : new Date().toISOString(),
        stores,
        companionFiles: null
      }
    };
  }
  if (fromVersion === 2 && toVersion === 3) {
    if (!snapshot || typeof snapshot !== 'object') {
      return { ok: false, reason: 'not_object' };
    }
    const o = /** @type {Record<string, unknown>} */ (snapshot);
    const storesIn =
      o.stores && typeof o.stores === 'object' && !Array.isArray(o.stores)
        ? /** @type {Record<string, unknown>} */ (o.stores)
        : {};
    /** @type {Record<string, unknown | null>} */
    const stores = {};
    for (const key of PRACTICE_BACKUP_V3_STORE_KEYS) {
      stores[key] = key in storesIn ? storesIn[key] ?? null : null;
    }
    return {
      ok: true,
      snapshot: {
        schemaVersion: 3,
        savedAt: typeof o.savedAt === 'string' ? o.savedAt : new Date().toISOString(),
        stores,
        companionFiles: o.companionFiles ?? null,
        ...(Object.prototype.hasOwnProperty.call(o, 'localSentences')
          ? { localSentences: o.localSentences }
          : {})
      }
    };
  }
  if (fromVersion === 3 && toVersion === 4) {
    if (!snapshot || typeof snapshot !== 'object') {
      return { ok: false, reason: 'not_object' };
    }
    const o = /** @type {Record<string, unknown>} */ (snapshot);
    const storesIn =
      o.stores && typeof o.stores === 'object' && !Array.isArray(o.stores)
        ? /** @type {Record<string, unknown>} */ (o.stores)
        : {};
    /** @type {Record<string, unknown | null>} */
    const stores = {};
    for (const key of PRACTICE_BACKUP_V4_STORE_KEYS) {
      stores[key] = key in storesIn ? storesIn[key] ?? null : null;
    }
    return {
      ok: true,
      snapshot: {
        schemaVersion: 4,
        savedAt: typeof o.savedAt === 'string' ? o.savedAt : new Date().toISOString(),
        stores,
        companionFiles: o.companionFiles ?? null,
        ...(Object.prototype.hasOwnProperty.call(o, 'localSentences')
          ? { localSentences: o.localSentences }
          : {})
      }
    };
  }
  if (fromVersion === 4 && toVersion === 5) {
    if (!snapshot || typeof snapshot !== 'object') {
      return { ok: false, reason: 'not_object' };
    }
    const o = /** @type {Record<string, unknown>} */ (snapshot);
    const storesIn =
      o.stores && typeof o.stores === 'object' && !Array.isArray(o.stores)
        ? /** @type {Record<string, unknown>} */ (o.stores)
        : {};
    /** @type {Record<string, unknown | null>} */
    const stores = {};
    for (const key of PRACTICE_BACKUP_V5_STORE_KEYS) {
      stores[key] = key in storesIn ? storesIn[key] ?? null : null;
    }
    return {
      ok: true,
      snapshot: {
        schemaVersion: 5,
        savedAt: typeof o.savedAt === 'string' ? o.savedAt : new Date().toISOString(),
        stores,
        companionFiles: o.companionFiles ?? null,
        ...(Object.prototype.hasOwnProperty.call(o, 'localSentences')
          ? { localSentences: o.localSentences }
          : {})
      }
    };
  }
  if (fromVersion === 5 && toVersion === 6) {
    if (!snapshot || typeof snapshot !== 'object') {
      return { ok: false, reason: 'not_object' };
    }
    const o = /** @type {Record<string, unknown>} */ (snapshot);
    const storesIn =
      o.stores && typeof o.stores === 'object' && !Array.isArray(o.stores)
        ? /** @type {Record<string, unknown>} */ (o.stores)
        : {};
    /** @type {Record<string, unknown | null>} */
    const stores = {};
    for (const key of PRACTICE_BACKUP_V6_STORE_KEYS) {
      stores[key] = key in storesIn ? storesIn[key] ?? null : null;
    }
    return {
      ok: true,
      snapshot: {
        schemaVersion: 6,
        savedAt: typeof o.savedAt === 'string' ? o.savedAt : new Date().toISOString(),
        stores,
        companionFiles: o.companionFiles ?? null,
        ...(Object.prototype.hasOwnProperty.call(o, 'localSentences')
          ? { localSentences: o.localSentences }
          : {})
      }
    };
  }
  if (fromVersion === 6 && toVersion === 7) {
    if (!snapshot || typeof snapshot !== 'object') {
      return { ok: false, reason: 'not_object' };
    }
    const o = /** @type {Record<string, unknown>} */ (snapshot);
    const storesIn =
      o.stores && typeof o.stores === 'object' && !Array.isArray(o.stores)
        ? /** @type {Record<string, unknown>} */ (o.stores)
        : {};
    /** @type {Record<string, unknown | null>} */
    const stores = {};
    for (const key of PRACTICE_BACKUP_V7_STORE_KEYS) {
      stores[key] = key in storesIn ? storesIn[key] ?? null : null;
    }
    return {
      ok: true,
      snapshot: {
        schemaVersion: 7,
        savedAt: typeof o.savedAt === 'string' ? o.savedAt : new Date().toISOString(),
        stores,
        companionFiles: o.companionFiles ?? null,
        ...(Object.prototype.hasOwnProperty.call(o, 'localSentences')
          ? { localSentences: o.localSentences }
          : {})
      }
    };
  }
  if (fromVersion === 7 && toVersion === 8) {
    if (!snapshot || typeof snapshot !== 'object') {
      return { ok: false, reason: 'not_object' };
    }
    const o = /** @type {Record<string, unknown>} */ (snapshot);
    const storesIn =
      o.stores && typeof o.stores === 'object' && !Array.isArray(o.stores)
        ? /** @type {Record<string, unknown>} */ (o.stores)
        : {};
    /** @type {Record<string, unknown | null>} */
    const stores = {};
    for (const key of PRACTICE_BACKUP_V8_STORE_KEYS) {
      stores[key] = key in storesIn ? storesIn[key] ?? null : null;
    }
    return {
      ok: true,
      snapshot: {
        schemaVersion: 8,
        savedAt: typeof o.savedAt === 'string' ? o.savedAt : new Date().toISOString(),
        stores,
        companionFiles: o.companionFiles ?? null,
        ...(Object.prototype.hasOwnProperty.call(o, 'localSentences')
          ? { localSentences: o.localSentences }
          : {})
      }
    };
  }
  if (fromVersion === 8 && toVersion === 9) {
    if (!snapshot || typeof snapshot !== 'object') {
      return { ok: false, reason: 'not_object' };
    }
    const o = /** @type {Record<string, unknown>} */ (snapshot);
    const storesIn =
      o.stores && typeof o.stores === 'object' && !Array.isArray(o.stores)
        ? /** @type {Record<string, unknown>} */ (o.stores)
        : {};
    /** @type {Record<string, unknown | null>} */
    const stores = {};
    for (const key of PRACTICE_BACKUP_V9_STORE_KEYS) {
      stores[key] = key in storesIn ? storesIn[key] ?? null : null;
    }
    return {
      ok: true,
      snapshot: {
        schemaVersion: 9,
        savedAt: typeof o.savedAt === 'string' ? o.savedAt : new Date().toISOString(),
        stores,
        companionFiles: o.companionFiles ?? null,
        ...(Object.prototype.hasOwnProperty.call(o, 'localSentences')
          ? { localSentences: o.localSentences }
          : {})
      }
    };
  }
  if (fromVersion === 9 && toVersion === 10) {
    if (!snapshot || typeof snapshot !== 'object') {
      return { ok: false, reason: 'not_object' };
    }
    const o = /** @type {Record<string, unknown>} */ (snapshot);
    const storesIn =
      o.stores && typeof o.stores === 'object' && !Array.isArray(o.stores)
        ? /** @type {Record<string, unknown>} */ (o.stores)
        : {};
    /** @type {Record<string, unknown | null>} */
    const stores = {};
    for (const key of PRACTICE_BACKUP_V10_STORE_KEYS) {
      stores[key] = key in storesIn ? storesIn[key] ?? null : null;
    }
    return {
      ok: true,
      snapshot: {
        schemaVersion: 10,
        savedAt: typeof o.savedAt === 'string' ? o.savedAt : new Date().toISOString(),
        stores,
        companionFiles: o.companionFiles ?? null,
        ...(Object.prototype.hasOwnProperty.call(o, 'localSentences')
          ? { localSentences: o.localSentences }
          : {})
      }
    };
  }
  if (fromVersion === 10 && toVersion === 11) {
    if (!snapshot || typeof snapshot !== 'object') {
      return { ok: false, reason: 'not_object' };
    }
    const o = /** @type {Record<string, unknown>} */ (snapshot);
    const storesIn =
      o.stores && typeof o.stores === 'object' && !Array.isArray(o.stores)
        ? /** @type {Record<string, unknown>} */ (o.stores)
        : {};
    /** @type {Record<string, unknown | null>} */
    const stores = {};
    for (const key of PRACTICE_BACKUP_V11_STORE_KEYS) {
      stores[key] = key in storesIn ? storesIn[key] ?? null : null;
    }
    return {
      ok: true,
      snapshot: {
        schemaVersion: 11,
        savedAt: typeof o.savedAt === 'string' ? o.savedAt : new Date().toISOString(),
        stores,
        companionFiles: o.companionFiles ?? null,
        ...(Object.prototype.hasOwnProperty.call(o, 'localSentences')
          ? { localSentences: o.localSentences }
          : {})
      }
    };
  }
  if (fromVersion === 11 && toVersion === 12) {
    if (!snapshot || typeof snapshot !== 'object') {
      return { ok: false, reason: 'not_object' };
    }
    const o = /** @type {Record<string, unknown>} */ (snapshot);
    const storesIn =
      o.stores && typeof o.stores === 'object' && !Array.isArray(o.stores)
        ? /** @type {Record<string, unknown>} */ (o.stores)
        : {};
    /** @type {Record<string, unknown | null>} */
    const stores = {};
    for (const key of PRACTICE_BACKUP_V12_STORE_KEYS) {
      stores[key] = key in storesIn ? storesIn[key] ?? null : null;
    }
    return {
      ok: true,
      snapshot: {
        schemaVersion: 12,
        savedAt: typeof o.savedAt === 'string' ? o.savedAt : new Date().toISOString(),
        stores,
        companionFiles: o.companionFiles ?? null,
        ...(Object.prototype.hasOwnProperty.call(o, 'localSentences')
          ? { localSentences: o.localSentences }
          : {})
      }
    };
  }
  return { ok: false, reason: `no_migration_${fromVersion}_to_${toVersion}` };
}

/**
 * @param {string} storeKey
 * @param {unknown | null} val
 * @returns {number | null} null = cannot count; show "included" in UI
 */
export function countPracticeStoreEntries(storeKey, val) {
  if (val == null) return 0;
  if (typeof val === 'string') {
    if (
      storeKey === 'focus-tiger.locale.v1' ||
      storeKey === 'focus-tiger.companion-mode.v1'
    ) {
      return val.trim() ? 1 : 0;
    }
    if (storeKey === 'focus-tiger.presence-freetext-l3-consent.v1') {
      return val === 'granted' || val === 'denied' ? 1 : 0;
    }
    return val.trim() ? 1 : 0;
  }
  if (typeof val !== 'object') return null;
  switch (storeKey) {
    case 'focus-tiger.journey-log.v1': {
      const entries = /** @type {{ entries?: unknown }} */ (val).entries;
      return Array.isArray(entries) ? entries.length : 0;
    }
    case 'focus-tiger.practice-days.v1': {
      const days = /** @type {{ days?: unknown }} */ (val).days;
      return Array.isArray(days) ? days.length : 0;
    }
    case 'focus-tiger.milestone-glow.v1': {
      const records = /** @type {{ records?: unknown, played?: unknown }} */ (val)
        .records;
      if (Array.isArray(records)) return records.length;
      const played = /** @type {{ played?: unknown }} */ (val).played;
      return Array.isArray(played) ? played.length : 0;
    }
    case 'focus-tiger.entitlement-ownership.v1': {
      const owned = /** @type {{ owned?: unknown }} */ (val).owned;
      if (!owned || typeof owned !== 'object') return 0;
      return Object.keys(owned).length;
    }
    case 'focus-tiger.ritual-completions.v1': {
      const entries = /** @type {{ entries?: unknown }} */ (val).entries;
      return Array.isArray(entries) ? entries.length : 0;
    }
    case 'focus-tiger.custom-rituals.v1': {
      const rituals = /** @type {{ rituals?: unknown }} */ (val).rituals;
      return Array.isArray(rituals) ? rituals.length : 0;
    }
    case 'focus-tiger.mustard-seed-seal.v1':
      return /** @type {{ revealed?: unknown }} */ (val).revealed === true ? 1 : 0;
    case 'focus-tiger.contemplative-archive-seals.v1': {
      const ids = /** @type {{ revealedEntryIds?: unknown }} */ (val)
        .revealedEntryIds;
      return Array.isArray(ids) ? ids.length : 0;
    }
    case 'focus-tiger.presence-signals.v1': {
      const entries = /** @type {{ entries?: unknown }} */ (val).entries;
      return Array.isArray(entries) ? entries.length : 0;
    }
    case 'focus-tiger.reflections.v1':
      return Array.isArray(val) ? val.length : 0;
    case 'focus-tiger.reminder-preference.v1':
      return typeof val.hour === 'number' && typeof val.minute === 'number' ? 1 : 0;
    case 'focus-tiger.lotus-pond.v1': {
      const mins = /** @type {{ lifetimeMinutes?: unknown }} */ (val).lifetimeMinutes;
      const n = Number(mins);
      return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
    }
    case 'focus-tiger.tip-jar.v1':
    case 'focus-tiger.sanctuary-entitlement.v1': {
      const badgeIds = /** @type {{ badgeIds?: unknown }} */ (val).badgeIds;
      return Array.isArray(badgeIds) ? badgeIds.length : 0;
    }
    case 'focus-tiger.focus-coins.v1': {
      const balance = Number(/** @type {{ balance?: unknown }} */ (val).balance);
      if (Number.isFinite(balance) && balance > 0) {
        return Math.floor(balance);
      }
      const owned = /** @type {{ ownedIds?: unknown }} */ (val).ownedIds;
      return Array.isArray(owned) ? owned.length : 0;
    }
    case 'focus-tiger.focus-essence.v1': {
      const total = Number(/** @type {{ essenceTotal?: unknown }} */ (val).essenceTotal);
      return Number.isFinite(total) && total > 0 ? Math.floor(total) : 0;
    }
    case 'focus-tiger.stable-prefs.v1': {
      const votes = Array.isArray(
        /** @type {{ focusVoteWindow?: unknown }} */ (val).focusVoteWindow
      )
        ? /** @type {{ focusVoteWindow: unknown[] }} */ (val).focusVoteWindow
        : [];
      const hasStable =
        /** @type {{ focusMinutes?: unknown }} */ (val).focusMinutes &&
        typeof /** @type {{ focusMinutes?: unknown }} */ (val).focusMinutes === 'object';
      if (hasStable) return 1;
      return votes.length;
    }
    case 'focus-tiger.menu-favorites.v1': {
      const ids = /** @type {{ itemIds?: unknown }} */ (val).itemIds;
      return Array.isArray(ids) ? ids.length : 0;
    }
    case 'focus-tiger.growth-state.v1': {
      const goals = /** @type {{ goals?: unknown }} */ (val).goals;
      return Array.isArray(goals) ? goals.length : 0;
    }
    case 'focus-tiger.ambient-pref.v1':
    case 'focus-tiger.session-cues.v1':
    case 'focus-tiger.system-tts-pref.v1':
      return Object.keys(val).length > 0 ? 1 : 0;
    default:
      return null;
  }
}

/**
 * @param {string} companionField
 * @param {unknown} val
 * @returns {number | null}
 */
export function countCompanionBackupEntries(companionField, val) {
  if (companionField === 'yinPersonalMemory') {
    if (!val || typeof val !== 'object') return 0;
    const memories = /** @type {{ memories?: unknown }} */ (val).memories;
    return Array.isArray(memories) ? memories.length : 0;
  }
  return null;
}

/**
 * @param {import('./practiceBackupSnapshot.js').PracticeBackupSnapshot} snapshot
 */
export function summarizePracticeSnapshot(snapshot) {
  return PRACTICE_DATA_CATEGORY_DEFS.map((def) => {
    if (def.storeKey) {
      return {
        id: def.id,
        storeKey: def.storeKey,
        count: countPracticeStoreEntries(
          def.storeKey,
          snapshot.stores[def.storeKey] ?? null
        )
      };
    }
    const companionVal = def.companionField
      ? snapshot.companionFiles?.[def.companionField] ?? null
      : null;
    return {
      id: def.id,
      storeKey: def.companionField ?? '',
      count: def.companionField
        ? countCompanionBackupEntries(def.companionField, companionVal)
        : null
    };
  });
}

/**
 * @param {Storage | null | undefined} storage
 */
export function summarizeLocalPracticeSnapshot(storage) {
  const snapshot = serializePracticeBackupSnapshot(storage);
  return {
    savedAt: snapshot.savedAt,
    categories: summarizePracticeSnapshot(snapshot)
  };
}

/**
 * @param {Storage | null | undefined} storage
 * @param {import('./practiceBackupSnapshot.js').PracticeBackupSnapshot} [importSnapshot]
 */
export function hasLocalPracticeData(storage, importSnapshot) {
  if (!isPracticeBackupWhitelistCompletelyEmpty(storage)) return true;
  const includeLocalSentences =
    importSnapshot === undefined ||
    (importSnapshot != null &&
      typeof importSnapshot === 'object' &&
      Object.prototype.hasOwnProperty.call(importSnapshot, 'localSentences'));
  if (includeLocalSentences && readLocalSentenceBackup(storage).entries.length > 0) {
    return true;
  }
  return false;
}

/**
 * Compare local vs import counts for overwrite UI.
 * @param {Storage | null | undefined} storage
 * @param {import('./practiceBackupSnapshot.js').PracticeBackupSnapshot} importSnapshot
 */
export function comparePracticeImportCounts(storage, importSnapshot) {
  const localSnapshot = serializePracticeBackupSnapshot(storage);
  const local = summarizePracticeSnapshot(localSnapshot);
  const imported = summarizePracticeSnapshot(importSnapshot);
  return PRACTICE_DATA_CATEGORY_DEFS.map((def, i) => ({
    id: def.id,
    localCount: local[i].count,
    importCount: imported[i].count
  }));
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {Record<string, string | null>}
 */
const LOCAL_IMPORT_ATOMIC_BACKUP_KEYS = Object.freeze([
  ...PRACTICE_BACKUP_STORE_KEYS,
  LOCAL_SENTENCE_STORAGE_KEY,
  GROWTH_JOURNEY_STAGE_FLOOR_KEY,
  'focus-tiger.daily-completions.v1'
]);

function backupLocalStoreRaw(storage) {
  /** @type {Record<string, string | null>} */
  const backup = {};
  if (!storage) return backup;
  for (const key of LOCAL_IMPORT_ATOMIC_BACKUP_KEYS) {
    try {
      backup[key] = storage.getItem(key);
    } catch {
      backup[key] = null;
    }
  }
  return backup;
}

/**
 * Two-pass rollback: clear all tracked keys first so space consumed by an
 * aborted import is freed before prior values are written back.
 * @param {Storage | null | undefined} storage
 * @param {Record<string, string | null>} backup
 */
function restoreLocalStoreRaw(storage, backup) {
  if (!storage) return true;
  // Pass 1: remove keys that did not exist before import, freeing quota first.
  for (const key of LOCAL_IMPORT_ATOMIC_BACKUP_KEYS) {
    if (backup[key] == null) {
      try {
        storage.removeItem(key);
      } catch {
        // ignore storage errors during rollback clear
      }
    }
  }
  // Pass 2: restore only keys whose stored value actually changed.
  /** @type {string[]} */
  const retryKeys = [];
  for (const key of LOCAL_IMPORT_ATOMIC_BACKUP_KEYS) {
    const val = backup[key];
    if (val == null) continue;
    try {
      if (storage.getItem(key) === val) continue;
      storage.setItem(key, val);
    } catch {
      retryKeys.push(key);
    }
  }
  // Pass 3: if a still-modified existing key grew and blocked restoring an earlier key,
  // remove only modified keys and retry writing back their prior values.
  if (retryKeys.length > 0) {
    for (const key of LOCAL_IMPORT_ATOMIC_BACKUP_KEYS) {
      const val = backup[key];
      if (val == null) continue;
      try {
        if (storage.getItem(key) !== val) storage.removeItem(key);
      } catch {
        // ignore
      }
    }
    for (const key of LOCAL_IMPORT_ATOMIC_BACKUP_KEYS) {
      const val = backup[key];
      if (val == null) continue;
      try {
        if (storage.getItem(key) !== val) storage.setItem(key, val);
      } catch {
        // ignore quota
      }
    }
  }
  return localStoreRawMatchesBackup(storage, backup);
}

/**
 * After rollback, every tracked key must equal its pre-import raw value
 * (`null` when the key was absent).
 * @param {Storage} storage
 * @param {Record<string, string | null>} backup
 * @returns {boolean}
 */
function localStoreRawMatchesBackup(storage, backup) {
  for (const key of LOCAL_IMPORT_ATOMIC_BACKUP_KEYS) {
    let current;
    try {
      current = storage.getItem(key);
    } catch {
      return false;
    }
    const prior = backup[key] ?? null;
    const now = current ?? null;
    if (now !== prior) return false;
  }
  return true;
}

/**
 * Atomic import with rollback on failure.
 * @param {Storage | null | undefined} storage
 * @param {import('./practiceBackupSnapshot.js').PracticeBackupSnapshot} snapshot
 */
export async function importPracticeSnapshotAtomic(storage, snapshot) {
  if (!storage) {
    return { ok: false, reason: 'no_storage' };
  }
  const priorRaw = backupLocalStoreRaw(storage);
  const priorCompanion = await readCompanionBackupBundle();
  if (!snapshot || typeof snapshot !== 'object' || !snapshot.stores || typeof snapshot.stores !== 'object') {
    throw new TypeError('invalid_snapshot');
  }
  const storeKeys =
    practiceBackupStoreKeysForSchemaVersion(snapshot.schemaVersion) ??
    PRACTICE_BACKUP_STORE_KEYS;
  try {
    for (const key of storeKeys) {
      const val = snapshot.stores[key];
      if (val != null && !validatePracticeBackupStoreValue(key, val)) {
        throw new Error(`invalid_store:${key}`);
      }
    }
    if (
      Object.prototype.hasOwnProperty.call(snapshot, 'localSentences') &&
      !isValidLocalSentenceBackupPayload(snapshot.localSentences)
    ) {
      throw new Error('invalid_local_sentences');
    }
    const normalized = normalizeSnapshotStoresForApply(snapshot, {
      filterOwnershipForLocalImport: true,
      storage
    });
    for (const key of storeKeys) {
      let val = normalized.stores[key];
      if (key === REFLECTION_MOMENTS_STORAGE_KEY && backupPreservesReflectionMoments(normalized)) {
        continue;
      }
      if (
        (key === 'focus-tiger.quiet-moments.v1' || key === 'focus-tiger.apple-focus.v1') &&
        backupPreservesDeviceSettings(normalized)
      ) {
        continue;
      }
      if (
        key === 'focus-tiger.quiet-wisdom-collection.v1' &&
        backupPreservesQuietWisdomCollection(normalized)
      ) {
        continue;
      }
      if (
        T159_GROWTH_EXTRAS_BACKUP_KEYS.includes(key) &&
        backupPreservesT159GrowthExtras(normalized)
      ) {
        continue;
      }
      if (key === 'focus-tiger.lotus-pond.v1' && val && typeof val === 'object') {
        const floorWrite = mergeGrowthJourneyStageFloorFromLotusDetailed(storage, val);
        if (!floorWrite.ok) {
          throw new Error(
            floorWrite.reason === 'storage_full' ? 'storage_full' : 'write_failed'
          );
        }
        val = lotusValueWithoutStageFloor(val);
      }
      if (key === GROWTH_JOURNEY_FOCUS_STAGE_KEY) {
        const cleaned = sanitizeGrowthJourneyFocusStageValue(val);
        if (cleaned) {
          storage.setItem(key, stringifyPracticeBackupStorageValue(cleaned));
        }
        continue;
      }
      if (val == null) {
        storage.removeItem(key);
      } else if (key === CUSTOM_RITUAL_STORAGE_KEY) {
        const sanitized = sanitizeCustomRitualLibraryForBackup(val);
        storage.setItem(key, JSON.stringify(sanitized.library));
      } else {
        storage.setItem(key, stringifyPracticeBackupStorageValue(val));
      }
    }
    if (Object.prototype.hasOwnProperty.call(snapshot, 'localSentences')) {
      writeLocalSentenceBackup(storage, snapshot.localSentences);
    }
    const dailyReconcile = reconcileDailyCompletionAfterRestore(storage, new Date());
    if (dailyReconcile && dailyReconcile.reason === 'write_failed') {
      throw new Error('write_failed');
    }
    await reconcileEntitlementAfterPracticeRestore(storage);
    const companionResult = await writeCompanionBackupBundle(
      stripConfideTurnsFromCompanionBackup(snapshot.companionFiles ?? null) ?? null
    );
    if (!companionResult.ok) {
      throw new Error(companionResult.reason || 'companion_import_failed');
    }
    return { ok: true, recordSummary: countBackupSnapshotRecords(snapshot) };
  } catch (err) {
    let rolledBack = false;
    try {
      rolledBack = restoreLocalStoreRaw(storage, priorRaw) === true;
    } catch {
      rolledBack = false;
    }
    if (priorCompanion) {
      try {
        const companionRollback = await writeCompanionBackupBundle(priorCompanion);
        if (companionRollback && companionRollback.ok === false) rolledBack = false;
      } catch {
        rolledBack = false;
      }
    }
    if (!rolledBack) {
      return { ok: false, reason: 'rollback_incomplete' };
    }
    return { ok: false, reason: gentlePracticeBackupStorageFailureReason(err) };
  }
}

/**
 * Trigger browser download of export JSON.
 * @param {Storage | null | undefined} storage
 * @param {() => Date} [now]
 */
export async function downloadPracticeExport(storage, now = () => new Date()) {
  const { json, filename, recordSummary, snapshot } = await createPracticeExportPayload(storage, now, { includeIntegrity: true });
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { filename, recordSummary, savedAt: snapshot.savedAt };
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} storeKey
 */
export function readLocalStoreCount(storage, storeKey) {
  if (!storage) return 0;
  let raw = null;
  try {
    raw = storage.getItem(storeKey);
  } catch {
    return 0;
  }
  if (!raw) return 0;
  return countPracticeStoreEntries(storeKey, parsePracticeBackupStorageRaw(raw)) ?? 0;
}

/**
 * Whether import file has fewer entries than local for any category.
 * @param {Storage | null | undefined} storage
 * @param {import('./practiceBackupSnapshot.js').PracticeBackupSnapshot} importSnapshot
 */
export function importHasDataLossRisk(storage, importSnapshot) {
  const rows = comparePracticeImportCounts(storage, importSnapshot);
  return rows.some((row) => {
    if (row.localCount == null || row.importCount == null) return false;
    return row.importCount < row.localCount;
  });
}

/**
 * Whether import file has more entries than local for any category.
 * @param {Storage | null | undefined} storage
 * @param {import('./practiceBackupSnapshot.js').PracticeBackupSnapshot} importSnapshot
 */
export function importHasDataGain(storage, importSnapshot) {
  const rows = comparePracticeImportCounts(storage, importSnapshot);
  return rows.some((row) => {
    if (row.localCount == null || row.importCount == null) return false;
    return row.importCount > row.localCount;
  });
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} storeKey
 */
export function isLocalCategoryEmpty(storage, storeKey) {
  return isPracticeBackupStoreEmpty(storage, storeKey);
}
