/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * App client for custom-ritual share create / revoke (T119 knife 2b).
 * Aligns with Worker POST/DELETE `/api/custom-ritual-shares`.
 */

import {
  getCloudApiBaseUrl,
  postCloudJson
} from '../cloudApiClient.js';
import {
  CUSTOM_RITUAL_SHARE_MAX_BODY_BYTES,
  buildCustomRitualSharePayload,
  buildPracticeShareUrl,
  validateCustomRitualSharePayload
} from './customRitualSharePayload.js';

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
      url: buildPracticeShareUrl(shareId, origin),
      payload: validated.payload,
      strippedUserAmbient: built.strippedUserAmbient || validated.strippedUserAmbient,
      warnings: [...built.warnings, ...validated.warnings]
    };
  } catch (err) {
    const errorKind = classifyCustomRitualShareError(err);
    return {
      ok: false,
      reason: String(/** @type {any} */ (err)?.message || errorKind),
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
      reason: String(/** @type {any} */ (err)?.message || errorKind),
      errorKind,
      status: /** @type {any} */ (err)?.status ?? null
    };
  }
}

export { getCloudApiBaseUrl };
