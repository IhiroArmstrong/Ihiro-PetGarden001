/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T119 share site backlink: one restrained line pointing at the public website,
 * appended to the copied share text and shown on the shared-practice preview card.
 * Always https://samatia.app (T158: primary public site). Older copies that point at
 * twinsology.com stay accepted by the receive parser.
 * Never a direct .dmg link.
 */

export const CUSTOM_RITUAL_SHARE_SITE_URL = 'https://samatia.app';
export const CUSTOM_RITUAL_SHARE_SITE_BACKLINK_KEY =
  'CUSTOM_RITUALS_SHARE_SITE_BACKLINK';

/**
 * Build the text the user copies / shares: the share link, then the backlink line.
 * The share link stays on its own first line so it remains easy to spot.
 *
 * @param {unknown} shareUrl
 * @param {unknown} backlinkLine localized CUSTOM_RITUALS_SHARE_SITE_BACKLINK
 * @returns {string}
 */
export function buildCustomRitualShareClipboardText(shareUrl, backlinkLine) {
  const url = String(shareUrl ?? '').trim();
  if (!url) return '';
  const line = String(backlinkLine ?? '').trim();
  if (!line || !line.includes(CUSTOM_RITUAL_SHARE_SITE_URL)) return url;
  return url + '\n' + line;
}
