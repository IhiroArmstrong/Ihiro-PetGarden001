/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Idle home gentle banner after a calendar practice gap — once per return visit.
 * Reuses growth journey gap semantics; does not mention streaks or missed days.
 *
 * Four-tier home Yin greeting (one line per natural day, same banner channel):
 *   4 return_after_gap              — PR #2241 rule and copy, unchanged
 *   3 practiced_today               — today already has a practice record
 *   2 returning_today_unpracticed   — has history, not a gap return, nothing today yet
 *   1 first_visit                   — no practice record at all
 */

import { growthJourneyReturnVisitDayKey } from './growthJourneyDetail.js';
import { listLoadedDictionaries } from '../locales/i18n.js';
import { noteActiveHomeYinGreetingCopyKey } from './uiCopySliceOverlayState.js';
import greetingSlice from '../locales/slices/return-after-gap-welcome.json' with { type: 'json' };

export const RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY = 'RETURN_AFTER_GAP_WELCOME';

export const RETURN_AFTER_GAP_WELCOME_SHOWN_STORAGE_KEY =
  'focus-tiger.return-after-gap-welcome-shown.v1';

export const HOME_YIN_GREETING_TIERS = Object.freeze({
  RETURN_AFTER_GAP: 'return_after_gap',
  PRACTICED_TODAY: 'practiced_today',
  RETURNING_TODAY_UNPRACTICED: 'returning_today_unpracticed',
  FIRST_VISIT: 'first_visit'
});

/** Slice keys holding each tier's copy (tier 4 = RETURN_AFTER_GAP_WELCOME). */
export const HOME_YIN_GREETING_TIER_COPY_KEYS = Object.freeze({
  return_after_gap: RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY,
  practiced_today: 'HOME_YIN_GREETING_PRACTICED_TODAY',
  returning_today_unpracticed:
    'HOME_YIN_GREETING_RETURNING_TODAY_UNPRACTICED',
  first_visit: 'HOME_YIN_GREETING_FIRST_VISIT'
});

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

function getDefaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * @typedef {{ shouldShow: boolean, messageKey: string | null, visitKey?: string | null, tier?: string | null }} ReturnAfterGapWelcomeCandidate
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
 * Every tier rides the RETURN_AFTER_GAP_WELCOME message key, because the banner
 * only records the daily "shown" marker for that key (see reminderPreference).
 * The chosen tier's copy is written onto that key in the loaded dictionaries
 * before the banner renders, so EN / ZH / JA all follow the tier.
 * @param {string} tier
 * @returns {boolean}
 */
export function applyHomeYinGreetingTierCopy(tier) {
  const copyKey = HOME_YIN_GREETING_TIER_COPY_KEYS[tier];
  if (!copyKey) return false;
  noteActiveHomeYinGreetingCopyKey(copyKey);
  try {
    const dicts = listLoadedDictionaries();
    let wrote = false;
    for (const locale of ['en', 'zh', 'ja']) {
      const text = greetingSlice?.[locale]?.[copyKey];
      if (dicts?.[locale] && typeof text === 'string' && text) {
        dicts[locale][RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY] = text;
        wrote = true;
      }
    }
    return wrote;
  } catch {
    return false;
  }
}

function isPracticeDaysStoreAvailable() {
  try {
    const store = globalThis.__practiceDaysStore;
    return Boolean(store && typeof store.getPracticedDateKeys === 'function');
  } catch {
    return false;
  }
}

/**
 * Lower tiers (3 → 2 → 1) for days where tier 4 does not apply.
 * @param {string} todayKey
 * @param {Iterable<unknown>} practiceDateKeys
 * @returns {string | null}
 */
export function resolveLowerHomeYinGreetingTier(todayKey, practiceDateKeys) {
  if (typeof todayKey !== 'string' || !DATE_KEY_RE.test(todayKey)) return null;
  let list = [];
  try {
    list = [...(practiceDateKeys ?? [])];
  } catch {
    list = [];
  }
  const keys = [
    ...new Set(
      list.filter(
        (value) => typeof value === 'string' && DATE_KEY_RE.test(value)
      )
    )
  ].sort();
  if (keys.length === 0) return HOME_YIN_GREETING_TIERS.FIRST_VISIT;
  if (keys.includes(todayKey)) return HOME_YIN_GREETING_TIERS.PRACTICED_TODAY;
  const last = keys[keys.length - 1];
  if (last < todayKey) {
    return HOME_YIN_GREETING_TIERS.RETURNING_TODAY_UNPRACTICED;
  }
  return null;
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
  if (visitKey) {
    if (readReturnAfterGapWelcomeShownVisitKey(storage) === visitKey) {
      return { shouldShow: false, messageKey: null, visitKey, tier: null };
    }
    applyHomeYinGreetingTierCopy(HOME_YIN_GREETING_TIERS.RETURN_AFTER_GAP);
    return {
      shouldShow: true,
      messageKey: RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY,
      visitKey,
      tier: HOME_YIN_GREETING_TIERS.RETURN_AFTER_GAP
    };
  }
  // Not a return-after-gap day: lower tiers share the same daily marker (todayKey).
  const dayKey =
    typeof todayKey === 'string' && DATE_KEY_RE.test(todayKey) ? todayKey : null;
  // Lower tiers only when the practice-days store is wired (product runtime);
  // without it an empty list cannot be told apart from "no history".
  const tier =
    dayKey && isPracticeDaysStoreAvailable()
      ? resolveLowerHomeYinGreetingTier(dayKey, practiceDateKeys)
      : null;
  if (!dayKey || !tier) {
    return { shouldShow: false, messageKey: null, visitKey: null, tier: null };
  }
  if (readReturnAfterGapWelcomeShownVisitKey(storage) === dayKey) {
    return { shouldShow: false, messageKey: null, visitKey: dayKey, tier: null };
  }
  applyHomeYinGreetingTierCopy(tier);
  return {
    shouldShow: true,
    messageKey: RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY,
    visitKey: dayKey,
    tier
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
