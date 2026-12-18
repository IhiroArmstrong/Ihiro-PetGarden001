/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Seasonal Theme · once-per-day whisper gate (localStorage).
 */

export const SEASONAL_WHISPER_STORAGE_KEY = 'focus-tiger.seasonal-whisper.v1';

/**
 * Shown-state whose write failed (quota / blocked storage). Keyed by storage
 * object; raw is the stored string observed when the write failed, so an
 * external change (clear / backup restore) drops the fallback.
 * @type {WeakMap<object, { raw: string | null, state: { seasonId: string, dayIso: string } }>}
 */
const pendingShown = new WeakMap();

function safeRaw(storage) {
  try {
    return storage.getItem(SEASONAL_WHISPER_STORAGE_KEY);
  } catch {
    return undefined;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {{ seasonId: string, dayIso: string } | null}
 */
export function readSeasonalWhisperState(storage) {
  if (!storage) return null;
  const pending = typeof storage === 'object' ? pendingShown.get(storage) : undefined;
  if (pending) {
    const raw = safeRaw(storage);
    if (raw === undefined || raw === pending.raw) return { ...pending.state };
    pendingShown.delete(storage);
  }
  try {
    const raw = storage.getItem(SEASONAL_WHISPER_STORAGE_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return null;
    const seasonId = typeof o.seasonId === 'string' ? o.seasonId : '';
    const dayIso = typeof o.dayIso === 'string' ? o.dayIso : '';
    if (!seasonId || !dayIso) return null;
    return { seasonId, dayIso };
  } catch {
    return null;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} seasonId
 * @param {string} dayIso
 */
export function markSeasonalWhisperShown(storage, seasonId, dayIso) {
  if (!storage) return;
  const payload = JSON.stringify({ seasonId, dayIso });
  const canTrack = typeof storage === 'object';
  try {
    storage.setItem(SEASONAL_WHISPER_STORAGE_KEY, payload);
    // Silent no-op writes (some embedded / quota-limited storages) do not throw.
    if (safeRaw(storage) === payload) {
      if (canTrack) pendingShown.delete(storage);
      return;
    }
  } catch {
    /* ignore quota */
  }
  if (canTrack) {
    const raw = safeRaw(storage);
    pendingShown.set(storage, {
      raw: raw === undefined ? null : raw,
      state: { seasonId, dayIso }
    });
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {string} seasonId
 * @param {string} dayIso
 * @returns {boolean}
 */
export function shouldShowSeasonalWhisper(storage, seasonId, dayIso) {
  const prev = readSeasonalWhisperState(storage);
  if (!prev) return true;
  return !(prev.seasonId === seasonId && prev.dayIso === dayIso);
}
