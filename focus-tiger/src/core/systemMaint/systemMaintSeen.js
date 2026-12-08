/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T117 · last in-app SYSTEM-MAINT note id the user already received.
 */

export const SYSTEM_MAINT_SEEN_STORAGE_KEY =
  'focus-tiger.system-maint-seen.v1';

/**
 * @param {Storage | null | undefined} storage
 * @returns {string}
 */
export function readLastSeenSystemMaintId(storage) {
  if (!storage) return '';
  try {
    const raw = storage.getItem(SYSTEM_MAINT_SEEN_STORAGE_KEY);
    if (!raw) return '';
    const o = JSON.parse(raw);
    return typeof o?.lastNoteId === 'string' ? o.lastNoteId.trim() : '';
  } catch {
    return '';
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} noteId
 */
export function writeLastSeenSystemMaintId(storage, noteId) {
  if (!storage || !noteId) return;
  try {
    storage.setItem(
      SYSTEM_MAINT_SEEN_STORAGE_KEY,
      JSON.stringify({ lastNoteId: noteId })
    );
  } catch {
    // Quota / private mode — skip.
  }
}