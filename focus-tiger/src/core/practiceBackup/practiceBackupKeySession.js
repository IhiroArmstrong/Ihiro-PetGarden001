/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T121 · Pure in-memory key session for encrypted cloud practice backup.
 * NEVER writes passphrases or derived keys to localStorage or sessionStorage.
 */

import {
  PRACTICE_BACKUP_PBKDF2_DEFAULT_ITERATIONS,
  PRACTICE_BACKUP_SALT_BYTES,
  derivePracticeBackupKey,
  encodeBase64Url,
  validatePassphrase
} from './practiceBackupCryptoEnvelope.js';

/**
 * @typedef {{
 *   email: string,
 *   key: CryptoKey,
 *   saltBytes: Uint8Array,
 *   saltBase64Url: string,
 *   iterations: number,
 *   unlockedAt: string
 * }} PracticeBackupKeySessionRecord
 */

/** @type {Map<string, PracticeBackupKeySessionRecord>} */
const sessions = new Map();
/** @type {Set<() => void>} */
const listeners = new Set();

/**
 * @param {unknown} email
 * @returns {string}
 */
export function normalizePracticeBackupSessionEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function notifySessionChange() {
  for (const fn of [...listeners]) {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  }
}

/**
 * @param {string} email
 * @param {{ key: CryptoKey, saltBytes: Uint8Array, saltBase64Url?: string, iterations: number, unlockedAt?: string }} record
 * @returns {PracticeBackupKeySessionRecord}
 */
export function setPracticeBackupKeySession(email, record) {
  const normEmail = normalizePracticeBackupSessionEmail(email);
  if (!normEmail) {
    throw new Error('invalid_session_email');
  }
  const saltBytes = record.saltBytes;
  const saved = {
    email: normEmail,
    key: record.key,
    saltBytes,
    saltBase64Url: record.saltBase64Url || encodeBase64Url(saltBytes),
    iterations: record.iterations,
    unlockedAt: record.unlockedAt || new Date().toISOString()
  };
  sessions.set(normEmail, saved);
  notifySessionChange();
  return saved;
}

/**
 * Derive a non-extractable key from passphrase and hold it in memory only.
 * @param {string} email
 * @param {string} passphrase
 * @param {{ iterations?: number, saltBytes?: Uint8Array, skipValidation?: boolean }} [opts]
 * @returns {Promise<PracticeBackupKeySessionRecord>}
 */
export async function unlockPracticeBackupKeySessionWithPassphrase(
  email,
  passphrase,
  opts = {}
) {
  const normEmail = normalizePracticeBackupSessionEmail(email);
  if (!normEmail) {
    throw new Error('invalid_session_email');
  }
  if (!opts.skipValidation) {
    const check = validatePassphrase(passphrase);
    if (!check.ok) {
      const err = new Error(
        check.reason === 'too_short' ? 'passphrase_too_short' : 'passphrase_empty'
      );
      /** @type {{ reason?: string }} */ (err).reason = err.message;
      throw err;
    }
  }
  const iterations = opts.iterations ?? PRACTICE_BACKUP_PBKDF2_DEFAULT_ITERATIONS;
  let saltBytes;
  if (
    opts.saltBytes instanceof Uint8Array &&
    opts.saltBytes.byteLength === PRACTICE_BACKUP_SALT_BYTES
  ) {
    saltBytes = opts.saltBytes;
  } else {
    saltBytes = new Uint8Array(PRACTICE_BACKUP_SALT_BYTES);
    globalThis.crypto.getRandomValues(saltBytes);
  }
  const key = await derivePracticeBackupKey(passphrase, saltBytes, iterations);
  return setPracticeBackupKeySession(normEmail, {
    key,
    saltBytes,
    iterations
  });
}

/**
 * @param {string | null | undefined} email
 * @returns {PracticeBackupKeySessionRecord | null}
 */
export function getPracticeBackupKeySession(email) {
  const normEmail = normalizePracticeBackupSessionEmail(email);
  if (!normEmail) return null;
  return sessions.get(normEmail) ?? null;
}

/**
 * @param {string | null | undefined} email
 * @returns {boolean}
 */
export function hasPracticeBackupKeySession(email) {
  return getPracticeBackupKeySession(email) !== null;
}

/**
 * Clear one email's in-memory key session, or all sessions when omitted.
 * @param {string | null | undefined} [email]
 */
export function clearPracticeBackupKeySession(email) {
  if (typeof email === 'string' && email.trim().length > 0) {
    const normEmail = normalizePracticeBackupSessionEmail(email);
    if (sessions.delete(normEmail)) {
      notifySessionChange();
    }
    return;
  }
  if (sessions.size > 0) {
    sessions.clear();
    notifySessionChange();
  }
}

/**
 * Subscribe to in-memory key session changes.
 * @param {() => void} listener
 * @returns {() => void}
 */
export function onPracticeBackupKeySessionChange(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resetPracticeBackupKeySessionForTests() {
  sessions.clear();
  listeners.clear();
}
