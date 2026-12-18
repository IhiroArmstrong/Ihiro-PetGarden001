/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Local opt-in / credential for practice-memory cloud backup.
 */

import { PRACTICE_BACKUP_OPT_IN_KEY } from './practiceBackupSnapshot.js';

/**
 * @typedef {{
 *   enabled: boolean,
 *   consentedAt: string | null,
 *   email: string | null,
 *   deviceToken: string | null,
 *   lastUploadAt: string | null,
 *   lastUploadError: string | null,
 *   lastRestoreAt: string | null,
 *   lastUploadFingerprint: string | null
 * }} PracticeBackupOptInState
 */

/**
 * @returns {PracticeBackupOptInState}
 */
export function emptyPracticeBackupOptInState() {
  return {
    enabled: false,
    consentedAt: null,
    email: null,
    deviceToken: null,
    lastUploadAt: null,
    lastUploadError: null,
    lastRestoreAt: null,
    lastUploadFingerprint: null
  };
}

/**
 * @param {unknown} raw
 * @returns {PracticeBackupOptInState}
 */
export function normalizePracticeBackupOptInState(raw) {
  const empty = emptyPracticeBackupOptInState();
  if (!raw || typeof raw !== 'object') return empty;
  const o = /** @type {Record<string, unknown>} */ (raw);
  return {
    enabled: o.enabled === true,
    consentedAt:
      typeof o.consentedAt === 'string' && o.consentedAt ? o.consentedAt : null,
    email: typeof o.email === 'string' && o.email.trim() ? o.email.trim() : null,
    deviceToken:
      typeof o.deviceToken === 'string' && o.deviceToken.trim()
        ? o.deviceToken.trim()
        : null,
    lastUploadAt:
      typeof o.lastUploadAt === 'string' && o.lastUploadAt
        ? o.lastUploadAt
        : null,
    lastUploadError:
      typeof o.lastUploadError === 'string' && o.lastUploadError
        ? o.lastUploadError
        : null,
    lastRestoreAt:
      typeof o.lastRestoreAt === 'string' && o.lastRestoreAt
        ? o.lastRestoreAt
        : null,
    lastUploadFingerprint:
      typeof o.lastUploadFingerprint === 'string' && o.lastUploadFingerprint
        ? o.lastUploadFingerprint
        : null
  };
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {PracticeBackupOptInState}
 */
/**
 * Opt-in state whose last write/clear failed (quota / private mode / silent no-op),
 * keyed by storage object. `json: null` means a failed clear. Reads prefer it until
 * storage catches up or is rewritten by someone else.
 * @type {WeakMap<object, { json: string | null, rawAtWrite: string | null }>}
 */
const unsavedPracticeBackupOptIn = new WeakMap();

/** @param {unknown} storage */
function isKeyablePracticeBackupOptInStorage(storage) {
  return Boolean(storage) && (typeof storage === 'object' || typeof storage === 'function');
}

/** @param {Storage} storage */
function rawPracticeBackupOptIn(storage) {
  try {
    return storage.getItem(PRACTICE_BACKUP_OPT_IN_KEY);
  } catch {
    return null;
  }
}

function readStoredPracticeBackupOptIn(storage) {
  try {
    const raw = storage.getItem(PRACTICE_BACKUP_OPT_IN_KEY);
    if (!raw) return emptyPracticeBackupOptInState();
    return normalizePracticeBackupOptInState(JSON.parse(raw));
  } catch {
    return emptyPracticeBackupOptInState();
  }
}

export function readPracticeBackupOptIn(storage) {
  if (!storage) return emptyPracticeBackupOptInState();
  const stored = readStoredPracticeBackupOptIn(storage);
  if (!isKeyablePracticeBackupOptInStorage(storage)) return stored;
  const unsaved = unsavedPracticeBackupOptIn.get(storage);
  if (!unsaved) return stored;
  const raw = rawPracticeBackupOptIn(storage);
  if (unsaved.json === null) {
    if (!raw || raw !== unsaved.rawAtWrite) {
      unsavedPracticeBackupOptIn.delete(storage);
      return stored;
    }
    return emptyPracticeBackupOptInState();
  }
  if (raw === unsaved.json || raw !== unsaved.rawAtWrite) {
    unsavedPracticeBackupOptIn.delete(storage);
    return stored;
  }
  try {
    return normalizePracticeBackupOptInState(JSON.parse(unsaved.json));
  } catch {
    return stored;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {PracticeBackupOptInState} state
 */
export function writePracticeBackupOptIn(storage, state) {
  if (!storage) return;
  const keyable = isKeyablePracticeBackupOptInStorage(storage);
  const rawBefore = keyable ? rawPracticeBackupOptIn(storage) : null;
  const next = JSON.stringify(normalizePracticeBackupOptInState(state));
  let persisted = false;
  try {
    if (storage.getItem(PRACTICE_BACKUP_OPT_IN_KEY) !== next) {
      storage.setItem(PRACTICE_BACKUP_OPT_IN_KEY, next);
    }
    persisted = rawPracticeBackupOptIn(storage) === next;
  } catch {
    persisted = false;
  }
  if (!keyable) return;
  if (persisted) {
    unsavedPracticeBackupOptIn.delete(storage);
    return;
  }
  const prevUnsaved = unsavedPracticeBackupOptIn.get(storage);
  unsavedPracticeBackupOptIn.set(storage, {
    json: next,
    rawAtWrite: prevUnsaved ? prevUnsaved.rawAtWrite : rawBefore
  });
}

/**
 * @param {Storage | null | undefined} storage
 */
export function clearPracticeBackupOptIn(storage) {
  if (!storage) return;
  const keyable = isKeyablePracticeBackupOptInStorage(storage);
  const rawBefore = keyable ? rawPracticeBackupOptIn(storage) : null;
  try {
    storage.removeItem(PRACTICE_BACKUP_OPT_IN_KEY);
  } catch {
    // ignore
  }
  if (!keyable) return;
  if (!rawPracticeBackupOptIn(storage)) {
    unsavedPracticeBackupOptIn.delete(storage);
    return;
  }
  const prevUnsaved = unsavedPracticeBackupOptIn.get(storage);
  unsavedPracticeBackupOptIn.set(storage, {
    json: null,
    rawAtWrite:
      prevUnsaved && prevUnsaved.json === null
        ? prevUnsaved.rawAtWrite
        : rawBefore
  });
}

/**
 * Ready for silent put/get: enabled + consent + email + token.
 * @param {PracticeBackupOptInState} state
 */
export function canPracticeBackupUpload(state) {
  return Boolean(
    state?.enabled &&
      state?.consentedAt &&
      state?.email &&
      state?.deviceToken
  );
}
