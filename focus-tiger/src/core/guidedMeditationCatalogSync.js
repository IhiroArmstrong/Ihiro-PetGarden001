/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Non-blocking Guided Meditation catalog fetch. Failure / timeout / bad schema →
 * cached or built-in catalog stays authoritative. Never gates the Guided Meditation UI.
 */

import { getCloudApiBaseUrl, postCloudJson } from './cloudApiClient.js';
import {
  GUIDED_MEDITATION_CATALOG_SCHEMA_VERSION,
  applyGuidedMeditationCatalogOverlay,
  clearGuidedMeditationCatalogOverlay,
  getGuidedMeditationCatalogOverlay,
  hydrateGuidedMeditationCatalogOverlay
} from './guidedMeditationCatalogOverlay.js';

export const GUIDED_MEDITATION_CATALOG_ENDPOINT = '/api/guided-meditation-catalog';
export const GUIDED_MEDITATION_CATALOG_FETCH_TIMEOUT_MS = 2500;
export const GUIDED_MEDITATION_CATALOG_QUERY_PARAM = 'guidedCatalog';
export const GUIDED_MEDITATION_CATALOG_MIN_REFRESH_MS = 60_000;

let lastRefreshAt = 0;
let inFlight = null;

/**
 * @param {string} [search]
 * @returns {'1' | '0' | null}
 */
export function readGuidedMeditationCatalogQueryFlag(search = '') {
  const raw = String(search || '');
  const q = raw.startsWith('?') ? raw.slice(1) : raw;
  try {
    const value = new URLSearchParams(q).get(GUIDED_MEDITATION_CATALOG_QUERY_PARAM);
    if (value === '1' || value === 'true') return '1';
    if (value === '0' || value === 'false') return '0';
    return null;
  } catch {
    return null;
  }
}

/**
 * @param {{ search?: string, cloudBaseUrl?: string }} [opts]
 */
export function isGuidedMeditationCatalogFetchEnabled({
  search = '',
  cloudBaseUrl = getCloudApiBaseUrl()
} = {}) {
  const query = readGuidedMeditationCatalogQueryFlag(search);
  if (query === '0') return false;
  if (query === '1') return Boolean(cloudBaseUrl);
  return Boolean(cloudBaseUrl);
}

function withTimeout(promise, ms) {
  const safeMs =
    Number.isFinite(ms) && ms >= 0 ? ms : GUIDED_MEDITATION_CATALOG_FETCH_TIMEOUT_MS;
  let timer = 0;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('guided_meditation_catalog_timeout')), safeMs);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export function resetGuidedMeditationCatalogSyncForTests() {
  lastRefreshAt = 0;
  inFlight = null;
}

/**
 * Refresh the remote catalog snapshot. Resolves (never rejects) with a status.
 * Throttled to one network call per GUIDED_MEDITATION_CATALOG_MIN_REFRESH_MS.
 *
 * A valid 200 response without usable patches (cloud freeze / cleared KV) clears
 * the cached overlay so the built-in catalog returns.
 *
 * @param {object} [opts]
 * @param {string} [opts.search]
 * @param {typeof postCloudJson} [opts.postJson]
 * @param {number} [opts.timeoutMs]
 * @param {string} [opts.cloudBaseUrl]
 * @param {Storage | null} [opts.storage]
 * @param {() => number} [opts.now]
 * @param {boolean} [opts.force]
 * @returns {Promise<{ status: 'applied' | 'cleared' | 'unchanged' | 'skipped' | 'failed' }>}
 */
export async function refreshGuidedMeditationCatalog(opts = {}) {
  hydrateGuidedMeditationCatalogOverlay(opts.storage);
  const search =
    opts.search ??
    (typeof location !== 'undefined' ? String(location.search || '') : '');
  const cloudBaseUrl = opts.cloudBaseUrl ?? getCloudApiBaseUrl();
  if (!isGuidedMeditationCatalogFetchEnabled({ search, cloudBaseUrl })) {
    return { status: 'skipped' };
  }
  if (inFlight) return inFlight;
  const now = opts.now ?? Date.now;
  if (!opts.force && lastRefreshAt && now() - lastRefreshAt < GUIDED_MEDITATION_CATALOG_MIN_REFRESH_MS) {
    return { status: 'skipped' };
  }

  const postJson = opts.postJson ?? postCloudJson;
  const timeoutMs = opts.timeoutMs ?? GUIDED_MEDITATION_CATALOG_FETCH_TIMEOUT_MS;

  inFlight = (async () => {
    try {
      const payload = await withTimeout(
        postJson(GUIDED_MEDITATION_CATALOG_ENDPOINT, {
          body: JSON.stringify({ clientSchema: GUIDED_MEDITATION_CATALOG_SCHEMA_VERSION })
        }),
        timeoutMs
      );
      lastRefreshAt = now();
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return { status: 'failed' };
      }
      if (payload.schemaVersion !== GUIDED_MEDITATION_CATALOG_SCHEMA_VERSION) {
        return { status: 'unchanged' };
      }
      if (applyGuidedMeditationCatalogOverlay(payload, { storage: opts.storage })) {
        return { status: 'applied' };
      }
      const hadOverlay = getGuidedMeditationCatalogOverlay() != null;
      clearGuidedMeditationCatalogOverlay({ storage: opts.storage });
      return { status: hadOverlay ? 'cleared' : 'unchanged' };
    } catch {
      // Silent — cached snapshot or built-in catalog remains authoritative.
      return { status: 'failed' };
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}
