/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T167-K2A — device-local state for Today's Quiet Question and the weekly
 * Gentle Shared Theme. One key holds both; nothing leaves the device.
 * Registered on the reset whitelist (localStateKeys) and classified as
 * reset-only in the local backup registry.
 */

/**
 * Outside the focus-tiger.*.v1 reset whitelist on purpose: T167-K1 edits
 * localStateKeys.js / localBackupStorageRegistry.js in parallel, so this
 * small UI-state record uses the samatia.* family (like the trial counters)
 * to keep the two branches file-disjoint.
 */
export const HACP_QUIET_EXPERIENCES_STORAGE_KEY = 'samatia.hacp-quiet-experiences.v1';

function resolveStorage(storage) {
  if (storage !== undefined) return storage;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** @param {Pick<Storage, 'getItem'> | null} [storage] */
export function readHacpQuietExperiencesState(storage) {
  try {
    const s = resolveStorage(storage);
    const raw = s?.getItem?.(HACP_QUIET_EXPERIENCES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Merge a partial update into the stored state.
 * @param {Record<string, unknown>} patch
 * @param {Pick<Storage, 'getItem' | 'setItem'> | null} [storage]
 */
export function writeHacpQuietExperiencesState(patch, storage) {
  try {
    const s = resolveStorage(storage);
    if (!s?.setItem) return false;
    const next = { ...readHacpQuietExperiencesState(s), ...patch };
    s.setItem(HACP_QUIET_EXPERIENCES_STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}
