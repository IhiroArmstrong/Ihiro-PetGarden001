/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { isPracticeBackupCloudDisabledError } from './practiceBackupCloudHttp.js';
import { getLocale } from '../../locales/i18n.js';
import rollbackNoticeSlice from '../../locales/slices/practice-backup-rollback-notice.json' with { type: 'json' };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * @param {string} email
 * @returns {boolean}
 */
export function isEmailJourneyAddressValid(email) {
  return EMAIL_RE.test(String(email || '').trim());
}

/**
 * Map cloud and encryption errors to locale keys. 410 must be explicit — never a silent return.
 *
 * @param {unknown} err
 * @returns {string}
 */
export function emailJourneyStatusKeyForError(err) {
  if (isPracticeBackupCloudDisabledError(err)) {
    return 'EMAIL_JOURNEY_STATUS_UNAVAILABLE';
  }
  const reason =
    err && typeof err === 'object'
      ? String(/** @type {{ reason?: unknown }} */ (err).reason || '')
      : '';
  if (reason === 'practice_backup_disabled') {
    return 'EMAIL_JOURNEY_STATUS_UNAVAILABLE';
  }
  if (reason === 'invalid_email' || reason === 'invalid') {
    return 'EMAIL_JOURNEY_STATUS_INVALID';
  }
  if (reason === 'wrong_passphrase') {
    return 'EMAIL_JOURNEY_STATUS_WRONG_PASSPHRASE';
  }
  if (reason === 'passphrase_too_short' || reason === 'passphrase_empty') {
    return 'EMAIL_JOURNEY_STATUS_PASSPHRASE_SHORT';
  }
  if (reason === 'passphrase_mismatch') {
    return 'EMAIL_JOURNEY_STATUS_PASSPHRASE_MISMATCH';
  }
  if (reason === 'envelope_too_large') {
    return 'EMAIL_JOURNEY_STATUS_ENVELOPE_TOO_LARGE';
  }
  if (reason === 'locked') {
    return 'EMAIL_JOURNEY_STATUS_LOCKED';
  }
  if (reason === PRACTICE_BACKUP_ROLLBACK_INCOMPLETE_REASON) {
    return 'PRACTICE_BACKUP_ROLLBACK_INCOMPLETE';
  }
  return 'EMAIL_JOURNEY_STATUS_NETWORK';
}

/**
 * Setapp / MAS: no cloud login row (store has its own install identity).
 *
 * @param {'direct' | 'setapp' | 'mas' | string} channel
 * @returns {boolean}
 */
export function isEmailJourneyCloudUiAllowedForChannel(channel) {
  return channel !== 'setapp' && channel !== 'mas';
}

export const PRACTICE_BACKUP_ROLLBACK_INCOMPLETE_REASON = 'rollback_incomplete';

/**
 * Gentle localized notice for a cloud restore whose rollback could not put
 * every earlier value back. Read straight from the dedicated slice.
 * `emailJourneyStatusKeyForError` returns the slice key
 * `PRACTICE_BACKUP_ROLLBACK_INCOMPLETE`, which the restore panel renders via `t()`.
 *
 * @param {string} [locale]
 * @returns {string}
 */
export function practiceBackupRollbackIncompleteCopy(locale = getLocale()) {
  const pack = rollbackNoticeSlice?.[locale];
  const value =
    pack && typeof pack.PRACTICE_BACKUP_ROLLBACK_INCOMPLETE === 'string'
      ? pack.PRACTICE_BACKUP_ROLLBACK_INCOMPLETE
      : rollbackNoticeSlice.en.PRACTICE_BACKUP_ROLLBACK_INCOMPLETE;
  return value;
}
