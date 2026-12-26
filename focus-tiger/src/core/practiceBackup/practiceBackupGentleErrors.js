/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Gentle, controlled failure reasons for practice-backup upload / restore / import.
 *
 * Cloud clients (`postCloudJson`) throw raw technical errors: `HTTP 502`,
 * `Failed to fetch` (TypeError), `AbortError`, IPC `detail` strings, etc.
 * Storage writes throw `QuotaExceededError` / `SecurityError` DOMExceptions.
 * None of those may reach a returned `reason` or the persisted
 * `lastUploadError`. Every failure is mapped to a short snake_case product
 * code; unknown reasons already produced by this module (e.g. decrypt
 * `wrong_passphrase`, parse `missing:<key>`) pass through unchanged only when
 * they match the controlled-code shape.
 */

/** Reasons that mean "the network / cloud could not be reached or answered badly". */
export const PRACTICE_BACKUP_NETWORK_REASON = 'network';
export const PRACTICE_BACKUP_TIMEOUT_REASON = 'timeout';
export const PRACTICE_BACKUP_CLOUD_UNAVAILABLE_REASON = 'cloud_unavailable';
export const PRACTICE_BACKUP_CLOUD_REJECTED_REASON = 'cloud_rejected';
export const PRACTICE_BACKUP_STORAGE_FULL_REASON = 'storage_full';
export const PRACTICE_BACKUP_STORAGE_UNAVAILABLE_REASON = 'storage_unavailable';

const CONTROLLED_REASON_RE = /^[a-z][a-z0-9_]{0,63}(?::[A-Za-z0-9._-]{1,80})?$/;

/**
 * @param {unknown} value
 * @returns {boolean}
 */
export function isControlledPracticeBackupReason(value) {
  return typeof value === 'string' && CONTROLLED_REASON_RE.test(value);
}

/**
 * @param {unknown} err
 * @returns {number | null}
 */
function readStatus(err) {
  if (!err || typeof err !== 'object') return null;
  const status = /** @type {{ status?: unknown }} */ (err).status;
  return typeof status === 'number' && Number.isFinite(status) ? status : null;
}

/**
 * @param {unknown} err
 * @returns {string}
 */
function readName(err) {
  if (!err || typeof err !== 'object') return '';
  const name = /** @type {{ name?: unknown }} */ (err).name;
  return typeof name === 'string' ? name : '';
}

/**
 * @param {unknown} err
 * @returns {string}
 */
function readMessage(err) {
  if (typeof err === 'string') return err;
  if (!err || typeof err !== 'object') return '';
  const message = /** @type {{ message?: unknown }} */ (err).message;
  return typeof message === 'string' ? message : '';
}

/**
 * Map any thrown cloud / network error to a controlled product reason.
 *
 * @param {unknown} err
 * @param {string} [fallback]
 * @returns {string}
 */
export function gentlePracticeBackupCloudFailureReason(err, fallback = PRACTICE_BACKUP_NETWORK_REASON) {
  const status = readStatus(err);
  const name = readName(err);
  const message = readMessage(err);

  if (status === 410) {
    const body = err && typeof err === 'object' ? /** @type {{ body?: unknown }} */ (err).body : null;
    if (
      body &&
      typeof body === 'object' &&
      /** @type {{ error?: unknown }} */ (body).error === 'practice_backup_disabled'
    ) {
      return 'practice_backup_disabled';
    }
  }
  if (name === 'AbortError' || name === 'TimeoutError' || status === 408 || message === 'timeout') {
    return PRACTICE_BACKUP_TIMEOUT_REASON;
  }
  if (status != null) {
    if (status >= 500) return PRACTICE_BACKUP_CLOUD_UNAVAILABLE_REASON;
    if (status === 429) return PRACTICE_BACKUP_CLOUD_UNAVAILABLE_REASON;
    if (status >= 400) return PRACTICE_BACKUP_CLOUD_REJECTED_REASON;
  }
  if (/^HTTP\s*\d*/i.test(message)) {
    const code = Number((message.match(/\d+/) || [])[0]);
    if (code >= 500 || code === 429) return PRACTICE_BACKUP_CLOUD_UNAVAILABLE_REASON;
    if (code >= 400) return PRACTICE_BACKUP_CLOUD_REJECTED_REASON;
    return PRACTICE_BACKUP_NETWORK_REASON;
  }
  if (message === 'cloud_api_unconfigured') return 'cloud_unconfigured';
  if (isControlledPracticeBackupReason(message)) return message;
  if (isControlledPracticeBackupReason(fallback)) return fallback;
  return PRACTICE_BACKUP_NETWORK_REASON;
}

/**
 * Map a storage write failure (or a companion write failure reason) to a
 * controlled product reason.
 *
 * @param {unknown} err
 * @returns {string}
 */
export function gentlePracticeBackupStorageFailureReason(err) {
  const name = readName(err);
  const message = readMessage(err);
  if (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    /quota/i.test(message)
  ) {
    return PRACTICE_BACKUP_STORAGE_FULL_REASON;
  }
  if (name === 'SecurityError' || /security/i.test(message)) {
    return PRACTICE_BACKUP_STORAGE_UNAVAILABLE_REASON;
  }
  if (isControlledPracticeBackupReason(message)) return message;
  return 'import_failed';
}
