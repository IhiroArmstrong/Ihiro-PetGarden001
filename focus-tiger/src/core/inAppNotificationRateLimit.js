/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  IN_APP_NOTIFICATION_DAILY_CAP,
  IN_APP_NOTIFICATION_DEDUPE_DAYS
} from './inAppNotificationCatalog.js';

/**
 * @param {string | null | undefined} iso
 * @param {Date} now
 * @returns {boolean}
 */
export function isDedupeWindowOpen(iso, now) {
  if (!iso) return true;
  const prev = Date.parse(iso);
  if (!Number.isFinite(prev)) return true;
  const ms = IN_APP_NOTIFICATION_DEDUPE_DAYS * 24 * 60 * 60 * 1000;
  return now.getTime() - prev >= ms;
}

/**
 * @param {number} countToday
 * @returns {'ok' | 'digest'}
 */
export function dailyCapDecision(countToday) {
  if (countToday < IN_APP_NOTIFICATION_DAILY_CAP) return 'ok';
  return 'digest';
}

/**
 * @param {string} dayKey
 * @returns {string}
 */
export function dedupeComposite(eventId, userDedupeKey) {
  const key =
    typeof userDedupeKey === 'string' && userDedupeKey
      ? userDedupeKey
      : 'default';
  return `${eventId}:${key}`;
}