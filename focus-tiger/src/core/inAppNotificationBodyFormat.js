/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { t } from '../locales/i18n.js';

/**
 * @param {string} template
 * @param {Record<string, string>} params
 */
export function interpolateNotificationTemplate(template, params) {
  let out = template;
  for (const [key, value] of Object.entries(params)) {
    out = out.split(`{${key}}`).join(value);
  }
  return out;
}

/**
 * @param {Pick<import('./inAppNotificationStore.js').InAppNotificationItem, 'eventId' | 'bodyKey' | 'bodyParams'>} row
 */
export function formatInAppNotificationBody(row) {
  const params = row.bodyParams ?? {};
  if (
    row.eventId === 'SYSTEM-MAINT' &&
    typeof params.text === 'string' &&
    params.text.trim()
  ) {
    const subject =
      typeof params.subject === 'string' && params.subject.trim()
        ? `${params.subject.trim()} — `
        : '';
    return `${subject}${params.text.trim()}`;
  }
  const template = t(row.bodyKey);
  return interpolateNotificationTemplate(template, params);
}