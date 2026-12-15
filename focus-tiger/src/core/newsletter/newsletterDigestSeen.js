/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T114 · last in-app NEWSLETTER-DIGEST id the user already received.
 */

export const NEWSLETTER_DIGEST_SEEN_STORAGE_KEY =
  'focus-tiger.newsletter-digest-seen.v1';

/**
 * @param {Storage | null | undefined} storage
 * @returns {string}
 */
export function readLastSeenNewsletterDigestId(storage) {
  if (!storage) return '';
  try {
    const raw = storage.getItem(NEWSLETTER_DIGEST_SEEN_STORAGE_KEY);
    if (!raw) return '';
    const o = JSON.parse(raw);
    return typeof o?.lastDigestId === 'string' ? o.lastDigestId.trim() : '';
  } catch {
    return '';
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} digestId
 */
export function writeLastSeenNewsletterDigestId(storage, digestId) {
  if (!storage || !digestId) return;
  try {
    storage.setItem(
      NEWSLETTER_DIGEST_SEEN_STORAGE_KEY,
      JSON.stringify({ lastDigestId: digestId })
    );
  } catch {
    // Quota / private mode — skip.
  }
}