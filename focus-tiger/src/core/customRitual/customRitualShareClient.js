/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * App client for custom-ritual share create / revoke / GET (T119 knife 2b/2c).
 * Aligns with Worker POST/GET/DELETE `/api/custom-ritual-shares`.
 */

import {
  getCloudApiBaseUrl,
  postCloudJson
} from '../cloudApiClient.js';
import {
  CUSTOM_RITUAL_SHARE_MAX_BODY_BYTES,
  buildCustomRitualSharePayload,
  buildPracticeShareUrl,
  isCustomRitualShareId,
  validateCustomRitualSharePayload
} from './customRitualSharePayload.js';

/**
 * #30 K1: public share page on the marketing site. Links handed to other people
 * (or posted to social media) must always be https, never the packaged Mac
 * App's `focus-tiger://app` origin or a `file:` origin.
 */
export const CUSTOM_RITUAL_PUBLIC_SHARE_PAGE_URL =
  'https://twinsology.com/share.html';

/**
 * True when the page origin cannot be opened by someone else on the web:
 * custom app protocols (`focus-tiger:`), `file:`, `null`, etc.
 * Plain `http(s):` web / dev origins keep the existing link shape.
 * @param {unknown} pageOrigin
 */
export function isNonWebShareOrigin(pageOrigin) {
  const origin = String(pageOrigin ?? '').trim().toLowerCase();
  if (!origin) return false;
  return !(origin.startsWith('https://') || origin.startsWith('http://'));
}

/**
 * Share URL safe to post externally. Packaged Electron / `focus-tiger:` /
 * `file:` origins resolve to
 * `https://twinsology.com/share.html?practiceShare=…`; web origins keep
 * `buildPracticeShareUrl`.
 * @param {string} shareId
 * @param {string} [pageOrigin]
 * @returns {string}
 */
export function buildExternalPracticeShareUrl(shareId, pageOrigin) {
  if (isNonWebShareOrigin(pageOrigin)) {
    const id = String(shareId || '').trim();
    return `${CUSTOM_RITUAL_PUBLIC_SHARE_PAGE_URL}?practiceShare=${encodeURIComponent(id)}`;
  }
  return buildPracticeShareUrl(shareId, pageOrigin);
}

export const CUSTOM_RITUAL_SHARE_COLLECTION_PATH = '/api/custom-ritual-shares';
export const CUSTOM_RITUAL_SHARE_LOCAL_STORAGE_KEY =
  'focus-tiger.custom-ritual-shares.v1';

/**
 * @param {unknown} err
 * @returns {'rate_limited' | 'network' | 'not_found' | 'token' | 'invalid' | 'unconfigured' | 'generic'}
 */
export function classifyCustomRitualShareError(err) {
  const status = Number(/** @type {any} */ (err)?.status);
  const message = String(err?.message || '');
  if (status === 429) return 'rate_limited';
  if (status === 408 || message === 'timeout') return 'network';
  if (status === 404) return 'not_found';
  if (status === 401 || status === 403) return 'token';
  if (status === 400 || status === 413) return 'invalid';
  if (message === 'cloud_api_unconfigured') return 'unconfigured';
  if (status === 0 || !status) return 'network';
  return 'generic';
}

/**
 * @param {Storage | null | undefined} storage
 */
export function readCustomRitualShareRecords(storage) {
  if (!storage?.getItem) return { v: 1, byRitualId: {} };
  try {
    const raw = JSON.parse(storage.getItem(CUSTOM_RITUAL_SHARE_LOCAL_STORAGE_KEY) || '');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { v: 1, byRitualId: {} };
    }
    const byRitualId =
      raw.byRitualId && typeof raw.byRitualId === 'object' && !Array.isArray(raw.byRitualId)
        ? raw.byRitualId
        : {};
    /** @type {Record<string, { shareId: string, editToken: string, createdAt: string }>} */
    const next = {};
    for (const [ritualId, rec] of Object.entries(byRitualId)) {
      if (!rec || typeof rec !== 'object') continue;
      const shareId = String(/** @type {any} */ (rec).shareId || '').trim();
      const editToken = String(/** @type {any} */ (rec).editToken || '').trim();
      if (!ritualId || !shareId || !editToken) continue;
      next[ritualId] = {
        shareId,
        editToken,
        createdAt: String(/** @type {any} */ (rec).createdAt || '')
      };
    }
    return { v: 1, byRitualId: next };
  } catch {
    return { v: 1, byRitualId: {} };
  }
}

/**
 * @param {string} ritualId
 * @param {Storage | null | undefined} storage
 */
export function getCustomRitualShareRecord(ritualId, storage) {
  if (!ritualId) return null;
  return readCustomRitualShareRecords(storage).byRitualId[ritualId] ?? null;
}

/**
 * @param {string} ritualId
 * @param {{ shareId: string, editToken: string, createdAt?: string }} record
 * @param {Storage | null | undefined} storage
 */
export function saveCustomRitualShareRecord(ritualId, record, storage) {
  if (!storage?.setItem || !ritualId || !record?.shareId || !record?.editToken) {
    return false;
  }
  const current = readCustomRitualShareRecords(storage);
  current.byRitualId[ritualId] = {
    shareId: record.shareId,
    editToken: record.editToken,
    createdAt: record.createdAt || new Date().toISOString()
  };
  try {
    storage.setItem(CUSTOM_RITUAL_SHARE_LOCAL_STORAGE_KEY, JSON.stringify(current));
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {string} ritualId
 * @param {Storage | null | undefined} storage
 */
export function clearCustomRitualShareRecord(ritualId, storage) {
  if (!storage?.setItem || !ritualId) return false;
  const current = readCustomRitualShareRecords(storage);
  if (!current.byRitualId[ritualId]) return true;
  delete current.byRitualId[ritualId];
  try {
    storage.setItem(CUSTOM_RITUAL_SHARE_LOCAL_STORAGE_KEY, JSON.stringify(current));
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {object} opts
 * @param {unknown} opts.ritual
 * @param {string} opts.ritualId
 * @param {Storage | null | undefined} [opts.storage]
 * @param {string} [opts.pageOrigin]
 * @param {typeof postCloudJson} [opts.postJson]
 * @param {typeof getCloudApiBaseUrl} [opts.getBaseUrl]
 */
export async function createCustomRitualCloudShare(opts) {
  const built = buildCustomRitualSharePayload(opts.ritual);
  if (!built.ok || !built.payload) {
    return {
      ok: false,
      reason: built.reason || 'invalid',
      errorKind: 'invalid',
      strippedUserAmbient: built.strippedUserAmbient,
      warnings: built.warnings
    };
  }
  const body = JSON.stringify(built.payload);
  if (new TextEncoder().encode(body).byteLength > CUSTOM_RITUAL_SHARE_MAX_BODY_BYTES) {
    return {
      ok: false,
      reason: 'payload_too_large',
      errorKind: 'invalid',
      strippedUserAmbient: built.strippedUserAmbient,
      warnings: built.warnings
    };
  }

  const postJson = opts.postJson ?? postCloudJson;
  try {
    const response = await postJson(CUSTOM_RITUAL_SHARE_COLLECTION_PATH, {
      body
    });
    const shareId = String(response?.id || '').trim();
    const editToken = String(response?.editToken || '').trim();
    if (!shareId || !editToken) {
      return {
        ok: false,
        reason: 'invalid_response',
        errorKind: 'generic',
        strippedUserAmbient: built.strippedUserAmbient,
        warnings: built.warnings
      };
    }
    const validated = validateCustomRitualSharePayload({
      kind: response.kind ?? built.payload.kind,
      shareVersion: response.shareVersion ?? built.payload.shareVersion,
      ritual: response.ritual ?? built.payload.ritual
    });
    if (!validated.ok) {
      return {
        ok: false,
        reason: validated.reason || 'invalid_response',
        errorKind: 'invalid',
        strippedUserAmbient: built.strippedUserAmbient,
        warnings: [...built.warnings, ...validated.warnings]
      };
    }
    saveCustomRitualShareRecord(
      opts.ritualId,
      { shareId, editToken },
      opts.storage
    );
    const origin =
      opts.pageOrigin ??
      (typeof globalThis.location?.origin === 'string'
        ? globalThis.location.origin
        : '');
    return {
      ok: true,
      shareId,
      editToken,
      url: buildExternalPracticeShareUrl(shareId, origin),
      payload: validated.payload,
      strippedUserAmbient: built.strippedUserAmbient || validated.strippedUserAmbient,
      warnings: [...built.warnings, ...validated.warnings]
    };
  } catch (err) {
    const errorKind = classifyCustomRitualShareError(err);
    return {
      ok: false,
      // Controlled product code only: never echo raw `Failed to fetch`,
      // `HTTP 502`, AbortError text, or a server `detail` string.
      reason: errorKind,
      errorKind,
      strippedUserAmbient: built.strippedUserAmbient,
      warnings: built.warnings,
      status: /** @type {any} */ (err)?.status ?? null
    };
  }
}

/**
 * @param {object} opts
 * @param {string} opts.ritualId
 * @param {Storage | null | undefined} [opts.storage]
 * @param {typeof postCloudJson} [opts.postJson]
 * @param {{ shareId?: string, editToken?: string } | null} [opts.record]
 */
/**
 * GET without a body. Production static / Playwright builds often have no
 * `VITE_CLOUD_API_BASE_URL`; fall back to the default Worker host so receive
 * still issues a real GET Playwright (or the Worker) can answer.
 *
 * @param {string} path
 * @param {{ method?: string }} [init]
 */
async function getCustomRitualShareJson(path, init = {}) {
  const method = String(init.method || 'GET').toUpperCase();
  const requestInit = { method };
  const base = getCloudApiBaseUrl();
  if (base) {
    return postCloudJson(path, requestInit);
  }
  // Same-origin `/api` so Playwright static e2e and Worker-hosted web intercept
  // without a CORS preflight to the default Worker host.
  const res = await fetch(path, requestInit);
  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok) {
    const detail =
      body && typeof body === 'object' && 'detail' in body
        ? String(/** @type {{ detail?: unknown }} */ (body).detail || '')
        : `HTTP ${res.status}`;
    const err = new Error(detail || `HTTP ${res.status}`);
    /** @type {any} */ (err).status = res.status;
    /** @type {any} */ (err).body = body;
    throw err;
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    const err = new Error('invalid_share_json');
    /** @type {any} */ (err).status = 400;
    throw err;
  }
  return body;
}

/**
 * GET `/api/custom-ritual-shares/:id`. No request body (desktop fetch rejects GET+body).
 *
 * @param {object} opts
 * @param {unknown} opts.shareId
 * @param {typeof postCloudJson} [opts.getJson]
 */
export async function fetchCustomRitualCloudShare(opts) {
  const shareId = String(opts?.shareId || '').trim();
  if (!isCustomRitualShareId(shareId)) {
    return { ok: false, reason: 'invalid_share_id', errorKind: 'invalid' };
  }
  const getJson = opts.getJson ?? getCustomRitualShareJson;
  const path = `${CUSTOM_RITUAL_SHARE_COLLECTION_PATH}/${encodeURIComponent(shareId)}`;
  try {
    const data = await getJson(path, { method: 'GET' });
    return { ok: true, data, shareId };
  } catch (err) {
    const errorKind = classifyCustomRitualShareError(err);
    return {
      ok: false,
      // Controlled product code only: never echo raw `Failed to fetch`,
      // `HTTP 502`, AbortError text, or a server `detail` string.
      reason: errorKind,
      errorKind,
      status: /** @type {any} */ (err)?.status ?? null,
      shareId
    };
  }
}

export async function revokeCustomRitualCloudShare(opts) {
  const record =
    opts.record ?? getCustomRitualShareRecord(opts.ritualId, opts.storage);
  if (!record?.shareId || !record?.editToken) {
    return { ok: false, reason: 'not_shared', errorKind: 'not_found' };
  }
  const postJson = opts.postJson ?? postCloudJson;
  const path = `${CUSTOM_RITUAL_SHARE_COLLECTION_PATH}/${encodeURIComponent(record.shareId)}`;
  try {
    await postJson(path, {
      method: 'DELETE',
      body: JSON.stringify({ editToken: record.editToken })
    });
    clearCustomRitualShareRecord(opts.ritualId, opts.storage);
    return { ok: true, shareId: record.shareId };
  } catch (err) {
    const errorKind = classifyCustomRitualShareError(err);
    if (errorKind === 'not_found') {
      clearCustomRitualShareRecord(opts.ritualId, opts.storage);
      return { ok: true, shareId: record.shareId, alreadyGone: true };
    }
    return {
      ok: false,
      // Controlled product code only: never echo raw `Failed to fetch`,
      // `HTTP 502`, AbortError text, or a server `detail` string.
      reason: errorKind,
      errorKind,
      status: /** @type {any} */ (err)?.status ?? null
    };
  }
}

export { getCloudApiBaseUrl };
