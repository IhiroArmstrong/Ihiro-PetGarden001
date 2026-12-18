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
/**
 * Last seen digest id whose persist failed (quota / private mode / silent no-op),
 * keyed by storage object, plus the stored id observed at that time.
 * @type {WeakMap<object, { id: string, storedAtWrite: string }>}
 */
const unsavedNewsletterDigestSeen = new WeakMap();

/** @param {unknown} storage */
function isKeyableNewsletterStorage(storage) {
  return Boolean(storage) && (typeof storage === 'object' || typeof storage === 'function');
}

/**
 * @param {Storage} storage
 * @returns {string}
 */
function readStoredLastSeenNewsletterDigestId(storage) {
  const raw = storage.getItem(NEWSLETTER_DIGEST_SEEN_STORAGE_KEY);
  if (!raw) return '';
  const o = JSON.parse(raw);
  return typeof o?.lastDigestId === 'string' ? o.lastDigestId.trim() : '';
}

export function readLastSeenNewsletterDigestId(storage) {
  if (!storage) return '';
  const keyable = isKeyableNewsletterStorage(storage);
  const unsaved = keyable ? unsavedNewsletterDigestSeen.get(storage) : undefined;
  let stored;
  try {
    stored = readStoredLastSeenNewsletterDigestId(storage);
  } catch {
    return unsaved ? unsaved.id : '';
  }
  if (!unsaved) return stored;
  // Storage now holds our id, or someone else changed it since the failed write.
  if (stored === unsaved.id || stored !== unsaved.storedAtWrite) {
    unsavedNewsletterDigestSeen.delete(storage);
    return stored;
  }
  return unsaved.id;
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} digestId
 */
export function writeLastSeenNewsletterDigestId(storage, digestId) {
  if (!storage || !digestId) return;
  const keyable = isKeyableNewsletterStorage(storage);
  let storedBefore = '';
  if (keyable) {
    try {
      storedBefore = readStoredLastSeenNewsletterDigestId(storage);
    } catch {
      storedBefore = '';
    }
  }
  let persisted = false;
  try {
    storage.setItem(
      NEWSLETTER_DIGEST_SEEN_STORAGE_KEY,
      JSON.stringify({ lastDigestId: digestId })
    );
    try {
      persisted = readStoredLastSeenNewsletterDigestId(storage) === String(digestId).trim();
    } catch {
      persisted = false;
    }
  } catch {
    // Quota / private mode — keep in memory for this session.
  }
  if (!keyable) return;
  if (persisted) unsavedNewsletterDigestSeen.delete(storage);
  else
    unsavedNewsletterDigestSeen.set(storage, {
      id: String(digestId).trim(),
      storedAtWrite: storedBefore
    });
}