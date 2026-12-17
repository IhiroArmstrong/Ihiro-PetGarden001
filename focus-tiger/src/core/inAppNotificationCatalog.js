/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * In-app notification center event catalog (T113 · Brief T112 §5).
 * Default-on events only; default-off / forbidden ids must not enqueue here.
 */

export const IN_APP_NOTIFICATION_STORAGE_KEY =
  'focus-tiger.in-app-notifications.v1';

/** @typedef {typeof IN_APP_NOTIFICATION_EVENT_IDS[number]} InAppNotificationEventId */

export const IN_APP_NOTIFICATION_EVENT_IDS = Object.freeze([
  'GROWTH-STAGE',
  'LOTUS-BLOOM',
  'JOURNEY-MEMORY',
  'BREATH-MICRO',
  'GUIDED-MED-NEW',
  'INNER-MIRROR',
  'SEAL-UNLOCK',
  'PRODUCT-RELEASE',
  'SYSTEM-MAINT',
  'NEWSLETTER-DIGEST',
  'EMAIL-RESTORE',
  'BACKUP-INBOX-SYNC',
  'DAILY-DIGEST'
]);

/** Brief §5 default **开** */
export const IN_APP_NOTIFICATION_DEFAULT_ON = Object.freeze(
  new Set(
    IN_APP_NOTIFICATION_EVENT_IDS.filter((id) => id !== 'DAILY-DIGEST')
  )
);

/**
 * i18n body keys per event (title reuses entry label or event-specific).
 * @type {Readonly<Record<string, string>>}
 */
export const IN_APP_NOTIFICATION_BODY_KEYS = Object.freeze({
  'GROWTH-STAGE': 'IN_APP_NOTIF_BODY_GROWTH_STAGE',
  'LOTUS-BLOOM': 'IN_APP_NOTIF_BODY_LOTUS_BLOOM',
  'JOURNEY-MEMORY': 'IN_APP_NOTIF_BODY_JOURNEY_MEMORY',
  'BREATH-MICRO': 'IN_APP_NOTIF_BODY_BREATH_MICRO',
  'GUIDED-MED-NEW': 'IN_APP_NOTIF_BODY_GUIDED_MED_NEW',
  'INNER-MIRROR': 'IN_APP_NOTIF_BODY_INNER_MIRROR',
  'SEAL-UNLOCK': 'IN_APP_NOTIF_BODY_SEAL_UNLOCK',
  'PRODUCT-RELEASE': 'IN_APP_NOTIF_BODY_PRODUCT_RELEASE',
  'SYSTEM-MAINT': 'IN_APP_NOTIF_BODY_SYSTEM_MAINT',
  'NEWSLETTER-DIGEST': 'IN_APP_NOTIF_BODY_NEWSLETTER_DIGEST',
  'EMAIL-RESTORE': 'IN_APP_NOTIF_BODY_EMAIL_RESTORE',
  'BACKUP-INBOX-SYNC': 'IN_APP_NOTIF_BODY_BACKUP_INBOX_SYNC',
  'DAILY-DIGEST': 'IN_APP_NOTIF_BODY_DAILY_DIGEST'
});

export const IN_APP_NOTIFICATION_DAILY_CAP = 3;
export const IN_APP_NOTIFICATION_DEDUPE_DAYS = 7;

/**
 * @param {string} eventId
 * @returns {boolean}
 */
export function isInAppNotificationEventAllowed(eventId) {
  return (
    typeof eventId === 'string' &&
    IN_APP_NOTIFICATION_EVENT_IDS.includes(
      /** @type {InAppNotificationEventId} */ (eventId)
    )
  );
}

/**
 * @param {string} eventId
 * @param {ReadonlySet<string>} [muted]
 * @returns {boolean}
 */
/**
 * Prefs / Quiet-these-kinds label key for an event id.
 * @param {string} eventId
 * @returns {string}
 */
export function inAppNotificationKindLabelKey(eventId) {
  return `IN_APP_NOTIF_KIND_${String(eventId || '').replace(/-/g, '_')}`;
}

export function isInAppNotificationDeliveryEnabled(eventId, muted) {
  if (!isInAppNotificationEventAllowed(eventId)) return false;
  if (!IN_APP_NOTIFICATION_DEFAULT_ON.has(eventId) && eventId !== 'DAILY-DIGEST') {
    return false;
  }
  return !muted?.has(eventId);
}