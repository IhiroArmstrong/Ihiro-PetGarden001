/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Practice-backup sync: debounce upload, boot restore, disable+delete.
 */

import { postCloudJson, getCloudApiBaseUrl } from '../cloudApiClient.js';
import {
  serializePracticeBackupCloudSnapshot,
  parsePracticeBackupCloudSnapshotClient,
  isPracticeBackupWhitelistCompletelyEmpty,
  writePracticeBackupStoresRaw,
  writePracticeBackupCloudStoresRaw,
  practiceBackupStoresFingerprint,
  practiceBackupCloudStoreKeysForSchemaVersion,
  PRACTICE_BACKUP_STORE_KEYS,
  parsePracticeBackupStorageRaw
} from './practiceBackupSnapshot.js';
import {
  readPracticeBackupOptIn,
  writePracticeBackupOptIn,
  clearPracticeBackupOptIn,
  canPracticeBackupUpload,
  emptyPracticeBackupOptInState
} from './practiceBackupOptIn.js';
import { normalizeOwnershipState } from '../entitlement/entitlementOwnership.js';
import { filterOwnershipForLocalImport } from './practiceBackupImportOwnershipGate.js';
import { normalizeJourneyLogState } from '../journeyLogGate.js';
import { normalizeMilestoneGlowState } from '../MilestoneGlowStore.js';
import { normalizeRitualCompletionState } from '../RitualCompletionStore.js';
import { reconcileDailyCompletionAfterRestore } from './practiceBackupDailyCompletionReconcile.js';
import {
  reconcileEntitlementAfterPracticeRestore,
  reconcileEntitlementCacheAfterRestore
} from './practiceBackupEntitlementReconcile.js';
import { practiceBackupCloudEnabled } from './practiceBackupCloudEnabled.js';
import { isPracticeBackupCloudDisabledError } from './practiceBackupCloudHttp.js';
import { getLiveInAppNotificationService } from '../inAppNotificationLiveService.js';
import {
  wireEmailRestoreNotification,
  wireBackupInboxSyncNotification,
  countInboxItemsImportedFromCloud
} from '../inAppNotificationWiring.js';
import { IN_APP_NOTIFICATION_STORAGE_KEY } from '../inAppNotificationCatalog.js';
import { backfillLotusPondStoreForImport } from './practiceBackupLotusBackfill.js';
import {
  encryptPracticeBackupEnvelope,
  decryptPracticeBackupEnvelope,
  isPracticeBackupEnvelopeV2
} from './practiceBackupCryptoEnvelope.js';
import {
  getPracticeBackupKeySession,
  setPracticeBackupKeySession,
  clearPracticeBackupKeySession,
  resetPracticeBackupKeySessionForTests
} from './practiceBackupKeySession.js';

export const PRACTICE_BACKUP_DEBOUNCE_MS = 10 * 60 * 1000;
export const PRACTICE_BACKUP_MIN_UPLOAD_GAP_MS = 60 * 1000;
/** Idle → forceSoon flush: after first breath cycle has room to start. */
export const PRACTICE_BACKUP_IDLE_FLUSH_MS = 2500;
/** Overlay busy: retry soon; focusing does not poll. */
export const PRACTICE_BACKUP_BUSY_RETRY_MS = 2000;
/** Boot empty-whitelist restore: after sprite preload + shell paint. */
export const PRACTICE_BACKUP_BOOT_RESTORE_MS = 2500;

/** @type {ReturnType<typeof setTimeout> | null} */
let debounceTimer = null;
/** @type {ReturnType<typeof setTimeout> | null} */
let restoreRetryTimer = null;
let lastFlushAttemptMs = 0;
let inFlight = false;
let optInEpoch = 0;

function defaultLocalStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Busy = Focusing / Celebrate / Arrival / Honesty overlay / Reflection.
 * Boolean true = busy, no retry (legacy). Object may set retry for overlays.
 */
let busyProbe = () => false;

function readBusyProbe() {
  const v = busyProbe();
  if (v && typeof v === 'object') {
    return { busy: Boolean(v.busy), retry: Boolean(v.retry) };
  }
  return { busy: Boolean(v), retry: false };
}

/**
 * @param {() => boolean | { busy?: boolean, retry?: boolean }} fn
 */
export function setPracticeBackupBusyProbe(fn) {
  busyProbe = typeof fn === 'function' ? fn : () => false;
}

export function resetPracticeBackupSyncForTests() {
  optInEpoch += 1;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = null;
  if (restoreRetryTimer) clearTimeout(restoreRetryTimer);
  restoreRetryTimer = null;
  lastFlushAttemptMs = 0;
  inFlight = false;
  busyProbe = () => false;
  resetPracticeBackupKeySessionForTests();
}

/**
 * Normalize each store before write (esp. ownership persistent filter).
 * @param {import('./practiceBackupSnapshot.js').PracticeBackupSnapshot} snapshot
 * @param {object} [opts]
 * @param {boolean} [opts.filterOwnershipForLocalImport] Local file import only
 * @param {Storage | null} [opts.storage] Required when filterOwnershipForLocalImport
 * @param {() => Date} [opts.now]
 */
export function normalizeSnapshotStoresForApply(snapshot, opts = {}) {
  /** @type {Record<string, unknown | null>} */
  const stores = {};
  for (const key of PRACTICE_BACKUP_STORE_KEYS) {
    const val = snapshot.stores[key];
    if (val == null) {
      stores[key] = null;
      continue;
    }
    try {
      if (key === 'focus-tiger.journey-log.v1') {
        stores[key] = normalizeJourneyLogState(val);
      } else if (key === 'focus-tiger.entitlement-ownership.v1') {
        stores[key] = opts.filterOwnershipForLocalImport
          ? filterOwnershipForLocalImport(val, opts.storage, opts.now)
          : normalizeOwnershipState(val);
      } else if (key === 'focus-tiger.ritual-completions.v1') {
        stores[key] = normalizeRitualCompletionState(val);
      } else if (key === 'focus-tiger.milestone-glow.v1') {
        stores[key] = normalizeMilestoneGlowState(val);
      } else if (key === 'focus-tiger.practice-days.v1') {
        stores[key] = val;
      } else if (key === 'focus-tiger.mustard-seed-seal.v1') {
        stores[key] = val;
      } else if (key === 'focus-tiger.contemplative-archive-seals.v1') {
        stores[key] = val;
      } else {
        stores[key] = val;
      }
    } catch {
      stores[key] = null;
    }
  }
  const withLotus = backfillLotusPondStoreForImport(stores);
  return { ...snapshot, stores: withLotus };
}

/**
 * @param {Storage | null | undefined} storage
 * @param {import('./practiceBackupSnapshot.js').PracticeBackupSnapshot} snapshot
 */
export function applyPracticeBackupSnapshot(storage, snapshot, opts = {}) {
  const normalized = normalizeSnapshotStoresForApply(snapshot);
  writePracticeBackupStoresRaw(storage, normalized);
  reconcileDailyCompletionAfterRestore(
    storage,
    opts.now instanceof Date ? opts.now : new Date()
  );
  reconcileEntitlementCacheAfterRestore(storage, {
    now: opts.now instanceof Date ? opts.now : undefined
  });
}

/**
 * Normalize cloud snapshot stores (v1/v2 whitelist only).
 * @param {import('./practiceBackupSnapshot.js').PracticeBackupSnapshot} snapshot
 */
export function normalizeCloudSnapshotStoresForApply(snapshot) {
  const keys =
    practiceBackupCloudStoreKeysForSchemaVersion(snapshot.schemaVersion) ?? [];
  /** @type {Record<string, unknown | null>} */
  const stores = {};
  for (const key of keys) {
    const val = snapshot.stores[key];
    if (val == null) {
      stores[key] = null;
      continue;
    }
    try {
      if (key === 'focus-tiger.journey-log.v1') {
        stores[key] = normalizeJourneyLogState(val);
      } else if (key === 'focus-tiger.entitlement-ownership.v1') {
        stores[key] = normalizeOwnershipState(val);
      } else if (key === 'focus-tiger.ritual-completions.v1') {
        stores[key] = normalizeRitualCompletionState(val);
      } else if (key === 'focus-tiger.milestone-glow.v1') {
        stores[key] = normalizeMilestoneGlowState(val);
      } else {
        stores[key] = val;
      }
    } catch {
      stores[key] = null;
    }
  }
  const withLotus = backfillLotusPondStoreForImport(stores);
  return { ...snapshot, stores: withLotus };
}

/**
 * Apply cloud snapshot (v1 or v2) — only cloud whitelist keys.
 * @param {Storage | null | undefined} storage
 * @param {import('./practiceBackupSnapshot.js').PracticeBackupSnapshot} snapshot
 * @param {object} [opts]
 * @param {Date} [opts.now]
 */
export function applyPracticeBackupCloudSnapshot(storage, snapshot, opts = {}) {
  const normalized = normalizeCloudSnapshotStoresForApply(snapshot);
  writePracticeBackupCloudStoresRaw(storage, normalized);
  reconcileDailyCompletionAfterRestore(
    storage,
    opts.now instanceof Date ? opts.now : new Date()
  );
  reconcileEntitlementCacheAfterRestore(storage, {
    now: opts.now instanceof Date ? opts.now : undefined
  });
}

/**
 * Schedule a debounced whole-snapshot upload after local whitelist mutation.
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {number} [opts.debounceMs]
 * @param {boolean} [opts.forceSoon] Idle flush — still respects min gap unless force
 */
export function schedulePracticeBackupUpload(opts = {}) {
  if (!practiceBackupCloudEnabled) {
    return;
  }
  const storage =
    opts.storage ??
    defaultLocalStorage();
  const debounceMs = opts.debounceMs ?? PRACTICE_BACKUP_DEBOUNCE_MS;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    void flushPracticeBackupUpload({
      storage,
      force: Boolean(opts.forceSoon),
      postJson: opts.postJson
    });
  }, debounceMs);
}

/** Journey commit while already Idle: idle debounce + forceSoon (not 10min default). */
export function schedulePracticeBackupUploadAfterJourneyCommit(storage) {
  schedulePracticeBackupUpload({
    storage,
    debounceMs: PRACTICE_BACKUP_IDLE_FLUSH_MS,
    forceSoon: true
  });
}

/**
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {boolean} [opts.force]
 * @param {number} [opts.minGapMs]
 * @param {typeof postCloudJson} [opts.postJson]
 * @returns {Promise<{ ok: boolean, reason?: string, skipped?: boolean }>}
 */
export async function flushPracticeBackupUpload(opts = {}) {
  if (!practiceBackupCloudEnabled) {
    return { ok: false, reason: 'cloud_disabled', skipped: true };
  }
  const storage =
    opts.storage ??
    defaultLocalStorage();
  const postJson = opts.postJson ?? postCloudJson;
  const minGapMs = opts.minGapMs ?? PRACTICE_BACKUP_MIN_UPLOAD_GAP_MS;
  const state = readPracticeBackupOptIn(storage);

  if (!canPracticeBackupUpload(state)) {
    return { ok: false, reason: 'not_consented', skipped: true };
  }
  const usingDefaultClient = postJson === postCloudJson;
  if (usingDefaultClient && !getCloudApiBaseUrl()) {
    return { ok: false, reason: 'cloud_unconfigured', skipped: true };
  }
  const { busy, retry } = readBusyProbe();
  if (busy) {
    if (retry) {
      schedulePracticeBackupUpload({
        storage,
        debounceMs: opts.retryMs ?? PRACTICE_BACKUP_BUSY_RETRY_MS,
        forceSoon: true,
        postJson
      });
    }
    return { ok: false, reason: 'busy', skipped: true };
  }
  const now = Date.now();
  if (!opts.force && now - lastFlushAttemptMs < minGapMs) {
    return { ok: false, reason: 'throttled', skipped: true };
  }
  if (inFlight) {
    return { ok: false, reason: 'in_flight', skipped: true };
  }

  const keySession = opts.keySession ?? getPracticeBackupKeySession(state.email);
  if (!keySession) {
    if (state.lastUploadError !== 'locked') {
      writePracticeBackupOptIn(storage, {
        ...state,
        lastUploadError: 'locked'
      });
    }
    return { ok: false, reason: 'locked', skipped: true };
  }

  inFlight = true;
  lastFlushAttemptMs = now;
  const epoch = optInEpoch;
  try {
    const snapshot = serializePracticeBackupCloudSnapshot(storage);
    const fingerprint = practiceBackupStoresFingerprint(snapshot);
    if (
      fingerprint &&
      state.lastUploadFingerprint === fingerprint &&
      state.lastUploadError !== 'locked'
    ) {
      if (epoch === optInEpoch && canPracticeBackupUpload(readPracticeBackupOptIn(storage))) {
        writePracticeBackupOptIn(storage, {
          ...state,
          lastUploadAt: new Date().toISOString(),
          lastUploadError: null,
          lastUploadFingerprint: fingerprint
        });
      }
      return { ok: true, skipped: true, reason: 'unchanged' };
    }
    const envelope = await encryptPracticeBackupEnvelope(
      snapshot,
      keySession,
      opts.cryptoOpts
    );
    await postJson('/api/practice-backup/put', {
      body: JSON.stringify({
        email: state.email,
        deviceToken: state.deviceToken,
        envelope
      })
    });
    const current = readPracticeBackupOptIn(storage);
    if (epoch === optInEpoch && canPracticeBackupUpload(current)) {
      writePracticeBackupOptIn(storage, {
        ...current,
        lastUploadAt: new Date().toISOString(),
        lastUploadError: null,
        lastUploadFingerprint: fingerprint
      });
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'upload_failed';
    const current = readPracticeBackupOptIn(storage);
    if (epoch === optInEpoch && canPracticeBackupUpload(current)) {
      writePracticeBackupOptIn(storage, {
        ...current,
        lastUploadError: msg
      });
    }
    return { ok: false, reason: msg };
  } finally {
    inFlight = false;
  }
}

/**
 * Boot: restore only if whitelist completely empty.
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {typeof postCloudJson} [opts.postJson]
 */
export async function maybeRestorePracticeBackupOnBoot(opts = {}) {
  if (!practiceBackupCloudEnabled) {
    return { ok: false, reason: 'cloud_disabled', skipped: true };
  }
  const storage =
    opts.storage ??
    defaultLocalStorage();
  const postJson = opts.postJson ?? postCloudJson;
  const state = readPracticeBackupOptIn(storage);
  if (!canPracticeBackupUpload(state)) {
    return { ok: false, reason: 'not_consented', skipped: true };
  }
  if (!isPracticeBackupWhitelistCompletelyEmpty(storage)) {
    return { ok: false, reason: 'local_not_empty', skipped: true };
  }
  const { busy, retry } = readBusyProbe();
  if (busy) {
    if (retry) {
      if (restoreRetryTimer) clearTimeout(restoreRetryTimer);
      restoreRetryTimer = setTimeout(() => {
        restoreRetryTimer = null;
        void maybeRestorePracticeBackupOnBoot(opts);
      }, opts.retryMs ?? PRACTICE_BACKUP_BUSY_RETRY_MS);
    }
    return { ok: false, reason: 'busy', skipped: true };
  }
  const epoch = optInEpoch;
  try {
    const body = await postJson('/api/practice-backup/get', {
      body: JSON.stringify({
        email: state.email,
        deviceToken: state.deviceToken
      })
    });
    if (epoch !== optInEpoch || !canPracticeBackupUpload(readPracticeBackupOptIn(storage))) {
      return { ok: false, reason: 'not_consented', skipped: true };
    }
    const envelopeRaw =
      body && typeof body === 'object'
        ? isPracticeBackupEnvelopeV2(body.envelope)
          ? body.envelope
          : isPracticeBackupEnvelopeV2(body.snapshot)
            ? body.snapshot
            : null
        : null;
    let snapRaw = null;
    if (envelopeRaw) {
      const cred =
        opts.passphrase ?? opts.keySession ?? getPracticeBackupKeySession(state.email);
      if (!cred) {
        return {
          ok: false,
          reason: 'passphrase_required',
          needsPassphrase: true,
          envelope: envelopeRaw
        };
      }
      const dec = await decryptPracticeBackupEnvelope(envelopeRaw, cred, opts.cryptoOpts);
      if (!dec.ok) {
        return { ok: false, reason: dec.reason };
      }
      if (typeof opts.passphrase === 'string' && state.email) {
        setPracticeBackupKeySession(state.email, {
          key: dec.key,
          saltBytes: dec.saltBytes,
          saltBase64Url: envelopeRaw.salt,
          iterations: dec.iterations
        });
      }
      snapRaw = dec.snapshot;
    } else {
      snapRaw = body && typeof body === 'object' ? body.snapshot : null;
    }
    if (!snapRaw) {
      return { ok: false, reason: 'no_snapshot', skipped: true };
    }
    const parsed = parsePracticeBackupCloudSnapshotClient(snapRaw);
    if (!parsed.ok) {
      return { ok: false, reason: parsed.reason };
    }
    // Re-check emptiness in case something wrote during await
    if (!isPracticeBackupWhitelistCompletelyEmpty(storage)) {
      return { ok: false, reason: 'local_not_empty_race', skipped: true };
    }
    applyPracticeBackupCloudSnapshot(storage, parsed.snapshot, {
      now: opts.now instanceof Date ? opts.now : undefined
    });
    await reconcileEntitlementAfterPracticeRestore(storage, {
      now: opts.now instanceof Date ? opts.now : undefined
    });
    const current = readPracticeBackupOptIn(storage);
    if (epoch === optInEpoch && canPracticeBackupUpload(current)) {
      writePracticeBackupOptIn(storage, {
        ...current,
        lastRestoreAt: new Date().toISOString()
      });
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'restore_failed';
    return { ok: false, reason: msg };
  }
}

/**
 * After email verify: pull cloud snapshot and union-merge into local.
 * Unlike boot restore, local records are kept (D1 merge).
 *
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {typeof postCloudJson} [opts.postJson]
 * @param {Date} [opts.now]
 */
export async function pullAndMergePracticeBackup(opts = {}) {
  if (!practiceBackupCloudEnabled) {
    return { ok: false, reason: 'cloud_disabled', skipped: true };
  }
  const storage =
    opts.storage ??
    defaultLocalStorage();
  const postJson = opts.postJson ?? postCloudJson;
  const state = readPracticeBackupOptIn(storage);
  if (!canPracticeBackupUpload(state)) {
    return { ok: false, reason: 'not_consented', skipped: true };
  }
  try {
    let body = null;
    let envelopeRaw = isPracticeBackupEnvelopeV2(opts.envelope) ? opts.envelope : null;
    if (!envelopeRaw) {
      body = await postJson('/api/practice-backup/get', {
        body: JSON.stringify({
          email: state.email,
          deviceToken: state.deviceToken
        })
      });
      if (body && typeof body === 'object') {
        if (isPracticeBackupEnvelopeV2(body.envelope)) {
          envelopeRaw = body.envelope;
        } else if (isPracticeBackupEnvelopeV2(body.snapshot)) {
          envelopeRaw = body.snapshot;
        }
      }
    }
    let snapRaw = null;
    if (envelopeRaw) {
      const cred =
        opts.passphrase ?? opts.keySession ?? getPracticeBackupKeySession(state.email);
      if (!cred) {
        return {
          ok: false,
          reason: 'passphrase_required',
          needsPassphrase: true,
          envelope: envelopeRaw
        };
      }
      const dec = await decryptPracticeBackupEnvelope(envelopeRaw, cred, opts.cryptoOpts);
      if (!dec.ok) {
        return { ok: false, reason: dec.reason };
      }
      if (typeof opts.passphrase === 'string' && state.email) {
        setPracticeBackupKeySession(state.email, {
          key: dec.key,
          saltBytes: dec.saltBytes,
          saltBase64Url: envelopeRaw.salt,
          iterations: dec.iterations
        });
      }
      snapRaw = dec.snapshot;
    } else {
      snapRaw = body && typeof body === 'object' ? body.snapshot : null;
    }
    if (!snapRaw) {
      return { ok: true, skipped: true, reason: 'no_snapshot' };
    }
    const parsed = parsePracticeBackupCloudSnapshotClient(snapRaw);
    if (!parsed.ok) {
      return { ok: false, reason: parsed.reason };
    }
    const inboxLocalBefore = storage
      ? parsePracticeBackupStorageRaw(storage.getItem(IN_APP_NOTIFICATION_STORAGE_KEY))
      : null;
    const inboxCloud = parsed.snapshot.stores[IN_APP_NOTIFICATION_STORAGE_KEY] ?? null;
    const importedCount = countInboxItemsImportedFromCloud(
      inboxLocalBefore,
      inboxCloud
    );
    applyPracticeBackupCloudSnapshot(storage, parsed.snapshot, {
      now: opts.now instanceof Date ? opts.now : undefined
    });
    await reconcileEntitlementAfterPracticeRestore(storage, {
      now: opts.now instanceof Date ? opts.now : undefined
    });
    writePracticeBackupOptIn(storage, {
      ...readPracticeBackupOptIn(storage),
      lastRestoreAt: new Date().toISOString()
    });
    const notifService = getLiveInAppNotificationService();
    wireEmailRestoreNotification(notifService);
    wireBackupInboxSyncNotification(notifService, importedCount, opts.now instanceof Date ? opts.now : new Date());
    return { ok: true, merged: true };
  } catch (err) {
    if (isPracticeBackupCloudDisabledError(err)) {
      return { ok: false, reason: 'practice_backup_disabled' };
    }
    const msg = err instanceof Error ? err.message : 'restore_failed';
    return { ok: false, reason: msg };
  }
}

/**
 * Disable backup: OTP delete cloud snapshot, then clear local opt-in.
 * @param {object} opts
 * @param {Storage | null} [opts.storage]
 * @param {string} opts.code
 * @param {typeof postCloudJson} [opts.postJson]
 */
export async function disablePracticeBackupAndDeleteCloud(opts) {
  const storage =
    opts.storage ??
    defaultLocalStorage();
  const postJson = opts.postJson ?? postCloudJson;
  const state = readPracticeBackupOptIn(storage);
  if (!state.email) {
    clearPracticeBackupKeySession();
    clearPracticeBackupOptIn(storage);
    return { ok: false, reason: 'no_email' };
  }
  try {
    await postJson('/api/practice-backup/delete', {
      body: JSON.stringify({
        email: state.email,
        code: opts.code,
        deviceToken: state.deviceToken || undefined
      })
    });
  } catch (err) {
    if (isPracticeBackupCloudDisabledError(err)) {
      return { ok: false, reason: 'practice_backup_disabled' };
    }
    const msg = err instanceof Error ? err.message : 'delete_failed';
    return { ok: false, reason: msg };
  }
  optInEpoch += 1;
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (restoreRetryTimer) {
    clearTimeout(restoreRetryTimer);
    restoreRetryTimer = null;
  }
  clearPracticeBackupKeySession(state.email);
  clearPracticeBackupOptIn(storage);
  return { ok: true };
}

/**
 * After successful verify — persist opt-in.
 * @param {Storage | null | undefined} storage
 * @param {{ email: string, deviceToken: string, consentedAt?: string }} creds
 */
export function enablePracticeBackupOptIn(storage, creds) {
  const prev = readPracticeBackupOptIn(storage);
  writePracticeBackupOptIn(storage, {
    ...emptyPracticeBackupOptInState(),
    ...prev,
    enabled: true,
    consentedAt: creds.consentedAt || new Date().toISOString(),
    email: creds.email,
    deviceToken: creds.deviceToken,
    lastUploadError: null
  });
}

export async function requestPracticeBackupOtp(email, postJson = postCloudJson) {
  try {
    return await postJson('/api/practice-backup/request-otp', {
      body: JSON.stringify({ email })
    });
  } catch (err) {
    if (isPracticeBackupCloudDisabledError(err) && err && typeof err === 'object') {
      /** @type {{ reason?: string }} */ (err).reason = 'practice_backup_disabled';
    }
    throw err;
  }
}

export async function verifyPracticeBackupOtp(
  email,
  code,
  postJson = postCloudJson
) {
  return postJson('/api/practice-backup/verify', {
    body: JSON.stringify({ email, code })
  });
}
