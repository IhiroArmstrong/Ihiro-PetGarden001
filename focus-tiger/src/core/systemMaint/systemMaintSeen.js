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
 * Last-seen id whose write failed. raw = stored string at failure time, so an
 * external change drops the fallback.
 * @type {WeakMap<object, { raw: string | null, id: string }>}
 */
const pendingSeen = new WeakMap();

function safeRaw(storage) {
  try {
    return storage.getItem(SYSTEM_MAINT_SEEN_STORAGE_KEY);
  } catch {
    return undefined;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {string}
 */
export function readLastSeenSystemMaintId(storage) {
  if (!storage) return '';
  const pending = typeof storage === 'object' ? pendingSeen.get(storage) : undefined;
  if (pending) {
    const raw = safeRaw(storage);
    if (raw === undefined || raw === pending.raw) return pending.id;
    pendingSeen.delete(storage);
  }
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
  const payload = JSON.stringify({ lastNoteId: noteId });
  const canTrack = typeof storage === 'object';
  try {
    storage.setItem(SYSTEM_MAINT_SEEN_STORAGE_KEY, payload);
    if (safeRaw(storage) === payload) {
      if (canTrack) pendingSeen.delete(storage);
      return;
    }
  } catch {
    // Quota / private mode — keep in memory below.
  }
  if (canTrack) {
    const raw = safeRaw(storage);
    pendingSeen.set(storage, {
      raw: raw === undefined ? null : raw,
      id: String(noteId).trim()
    });
  }
}