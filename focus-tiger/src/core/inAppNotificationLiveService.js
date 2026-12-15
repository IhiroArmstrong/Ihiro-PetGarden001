/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Product boot assigns the live inbox service on globalThis (prod + dev).
 * Event hooks outside the boot closure read this; missing service is a no-op.
 *
 * @returns {import('./inAppNotificationService.js').InAppNotificationService | null}
 */
export function getLiveInAppNotificationService() {
  try {
    const service = globalThis.__inAppNotificationService;
    return service && typeof service.enqueue === 'function' ? service : null;
  } catch {
    return null;
  }
}

/**
 * @param {import('./inAppNotificationService.js').InAppNotificationService | null} service
 */
export function setLiveInAppNotificationService(service) {
  try {
    globalThis.__inAppNotificationService = service;
  } catch {
    // ignore
  }
}

/** T114 · delayed digest pull (dynamic import avoids import cycles). */
export function beginNewsletterDigestInboxSync(ctx) {
  import('./newsletter/newsletterDigestInboxSync.js')
    .then(({ scheduleNewsletterDigestInboxSync }) => {
      scheduleNewsletterDigestInboxSync(ctx);
    })
    .catch(() => {});
}

/** T117 · delayed SYSTEM-MAINT pull (dynamic import avoids import cycles). */
export function beginSystemMaintInboxSync(ctx) {
  import('./systemMaint/systemMaintInboxSync.js')
    .then(({ scheduleSystemMaintInboxSync }) => {
      scheduleSystemMaintInboxSync(ctx);
    })
    .catch(() => {});
}

/**
 * @param {Date} date
 * @returns {string}
 */
function isoWeekKey(date) {
  const d = new Date(date.getTime());
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const week1 = new Date(d.getFullYear(), 0, 4);
  const week =
    1 +
    Math.round(
      ((d.getTime() - week1.getTime()) / 86400000 -
        3 +
        ((week1.getDay() + 6) % 7)) /
        7
    );
  return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** Breath complete hook that boot can call without importing i18n/wiring. */
export function notifyBreathMicroIfLive() {
  const service = getLiveInAppNotificationService();
  if (!service) return;
  service.enqueue('BREATH-MICRO', { dedupeKey: `week:${isoWeekKey(new Date())}` });
}

/**
 * Soft-update chip became visible (or version label arrived while visible).
 * Inbox copy is a quiet summary; the chip remains the immediate reload/restart action.
 * @param {string} version
 */
export function notifyProductReleaseIfLive(version) {
  const service = getLiveInAppNotificationService();
  const label = typeof version === 'string' ? version.trim() : '';
  if (!service || !label) return;
  service.enqueue('PRODUCT-RELEASE', {
    dedupeKey: `version:${label}`,
    bodyParams: { version: label }
  });
}
