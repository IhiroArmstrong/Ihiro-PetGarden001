/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Join our community — static external link to the public marketing site community section.
 * That section points to in-app The Quiet Circle and the optional email newsletter.
 * No backend, no local state.
 */

/** App menu → Early Yin Community on samatia.app (Slice 2, T158; T165-K1). */
export const COMMUNITY_EXTERNAL_URL = 'https://samatia.app/#community';

/**
 * Open the community URL in a new tab.
 * @param {object} [opts]
 * @param {string} [opts.url]
 * @param {(url: string, target: string, features: string) => Window | null} [opts.open]
 * @returns {boolean} true if open was attempted with a non-empty URL
 */
export function openCommunityExternalLink({
  url = COMMUNITY_EXTERNAL_URL,
  open = typeof window !== 'undefined' ? window.open.bind(window) : () => null
} = {}) {
  const href = String(url || '').trim();
  if (!href) return false;
  try {
    open(href, '_blank', 'noopener,noreferrer');
    return true;
  } catch {
    return false;
  }
}
