/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Idle home gentle banner after a calendar practice gap — once per return visit.
 * Reuses growth journey gap semantics; does not mention streaks or missed days.
 */

import { growthJourneyReturnVisitDayKey } from './growthJourneyDetail.js';

export const RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY = 'RETURN_AFTER_GAP_WELCOME';

export const RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY =
  'focus-tiger.return-after-gap-welcome-shown.v1';

function getDefaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * @typedef {{ shouldShow: boolean, messageKey: string | null, visitKey?: string | null }} ReturnAfterGapWelcomeCandidate
 * @typedef {{ shouldShow: boolean, messageKey: string | null }} InAppReminderBannerCandidate
 */

/**
 * @param {Storage | null | undefined} storage
 * @returns {string | null}
 */
export function readReturnAfterGapWelcomeShownVisitKey(storage) {
  try {
    const raw = storage?.getItem(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY);
    return typeof raw === 'string' && raw.length > 0 ? raw : null;
  } catch {
    return null;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} visitKey
 * @returns {boolean}
 */
export function markReturnAfterGapWelcomeShown(storage, visitKey) {
  if (!visitKey) return false;
  try {
    if (!storage) return false;
    storage.setItem(RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY, visitKey);
    return readReturnAfterGapWelcomeShownVisitKey(storage) === visitKey;
  } catch {
    return false;
  }
}

/**
 * @param {object} [options]
 * @param {string} [options.todayKey]
 * @param {Iterable<unknown>} [options.practiceDateKeys]
 * @param {Storage | null} [options.storage]
 * @returns {ReturnAfterGapWelcomeCandidate}
 */
export function evaluateReturnAfterGapWelcome({
  todayKey = '',
  practiceDateKeys = [],
  storage = getDefaultStorage()
} = {}) {
  const visitKey = growthJourneyReturnVisitDayKey(
    todayKey,
    practiceDateKeys
  );
  if (!visitKey) {
    return { shouldShow: false, messageKey: null, visitKey: null };
  }
  if (readReturnAfterGapWelcomeShownVisitKey(storage) === visitKey) {
    return { shouldShow: false, messageKey: null, visitKey };
  }
  return {
    shouldShow: true,
    messageKey: RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY,
    visitKey
  };
}

/**
 * Return-after-gap welcome outranks time-based reminder when both are eligible.
 * @param {InAppReminderBannerCandidate} reminder
 * @param {ReturnAfterGapWelcomeCandidate} returnWelcome
 * @returns {InAppReminderBannerCandidate & { visitKey?: string | null }}
 */
export function pickInAppReminderBannerCandidate(reminder, returnWelcome) {
  if (returnWelcome?.shouldShow && returnWelcome.messageKey) {
    return {
      shouldShow: true,
      messageKey: returnWelcome.messageKey,
      visitKey: returnWelcome.visitKey ?? null
    };
  }
  return {
    shouldShow: Boolean(reminder?.shouldShow),
    messageKey: reminder?.messageKey ?? null
  };
}