/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Home layout v2 enable switch only — no chrome/skeleton imports (B1 cycle break).
 */

export const HOME_LAYOUT_V2_STORAGE_KEY = 'focus-tiger.home-layout-v2.v1';
export const HOME_LAYOUT_V2_QUERY_PARAM = 'homeLayout';
export const HOME_LAYOUT_V2_QUERY_ON = 'v2';

export const HOME_LAYOUT_V2_REGION_IDS = Object.freeze({
  left: 'ft-home-v2-left',
  center: 'ft-home-v2-center',
  right: 'ft-home-v2-right',
  journey: 'ft-home-v2-journey'
});

/**
 * @param {string} [search]
 * @returns {string | null}
 */
function queryHomeLayoutValue(search) {
  const raw =
    search ??
    (typeof window !== 'undefined' ? window.location.search : '');
  try {
    return new URLSearchParams(String(raw).replace(/^\?/, '')).get(
      HOME_LAYOUT_V2_QUERY_PARAM
    );
  } catch {
    return null;
  }
}

/**
 * @returns {Storage | null}
 */
function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Persisted opt-out when product default is v2 on. */
export const HOME_LAYOUT_V2_STORAGE_OFF = '0';

/**
 * Query param beats local storage. Missing both → **on** (PO 2026-12-12).
 * @param {{ search?: string, storage?: Storage | null }} [options]
 * @returns {boolean}
 */
export function isHomeLayoutV2Enabled(options = {}) {
  const q = queryHomeLayoutValue(options.search);
  if (q === 'off' || q === 'v1') return false;
  if (q === HOME_LAYOUT_V2_QUERY_ON) return true;
  try {
    const storage =
      options.storage === undefined ? defaultStorage() : options.storage;
    if (storage == null) return true;
    const stored = storage.getItem(HOME_LAYOUT_V2_STORAGE_KEY);
    if (stored === HOME_LAYOUT_V2_STORAGE_OFF) return false;
    if (stored === '1') return true;
    return true;
  } catch {
    return true;
  }
}