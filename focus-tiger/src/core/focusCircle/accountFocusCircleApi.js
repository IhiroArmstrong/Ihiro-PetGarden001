/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T160-K2 frontend client for the T160-K1 Focus Circle email binding API.
 * Strictly maps all HTTP, protocol, network, and undeployed-worker failures to
 * typed error codes so the UI never exposes raw server error strings.
 */

import { getCloudApiBaseUrl } from '../cloudApiClient.js';
import { readMembershipDeviceCredential } from '../membershipDeviceCredential.js';
import { readPracticeBackupOptIn } from '../practiceBackup/practiceBackupOptIn.js';
import {
  normalizeFocusCircleCode,
  readFocusCircleMembership,
  writeFocusCircleMembership
} from '../focusCircleMembership.js';

export const ACCOUNT_FOCUS_CIRCLE_GET_PATH = '/api/account/focus-circle';
export const ACCOUNT_FOCUS_CIRCLE_BIND_PATH = '/api/account/focus-circle/bind';
export const ACCOUNT_FOCUS_CIRCLE_RESTORE_PATH = '/api/account/focus-circle/restore';
export const ACCOUNT_FOCUS_CIRCLE_TIMEOUT_MS = 10000;

/**
 * @typedef {'unauthorized' | 'forbidden' | 'not_bound' | 'circle_not_found' | 'email_bound_to_other_member' | 'member_bound_to_other_email' | 'circle_unavailable' | 'not_member' | 'conflict' | 'rate_limited' | 'service_unavailable' | 'network' | 'unknown'} AccountFocusCircleErrorCode
 */

/**
 * Resolve an active Bearer device token from existing OTP / membership storage.
 * Prefers practice-backup opt-in token (issued by Account email OTP), falling
 * back to membership device credential token.
 *
 * @param {Storage | null | undefined} storage
 * @returns {string | null}
 */
export function resolveAccountDeviceToken(storage) {
  const store = storage ?? defaultStorageOrNull();
  if (!store) return null;
  const opt = readPracticeBackupOptIn(store);
  if (opt && typeof opt.deviceToken === 'string' && opt.deviceToken.trim()) {
    return opt.deviceToken.trim();
  }
  const mem = readMembershipDeviceCredential(store);
  if (mem && typeof mem.deviceToken === 'string' && mem.deviceToken.trim()) {
    return mem.deviceToken.trim();
  }
  return null;
}

/**
 * Map HTTP status, JSON error code, or transport failure to a typed gentle error code.
 *
 * @param {{ status?: number, errorCode?: unknown, isNetworkError?: boolean, isNonJson?: boolean }} input
 * @returns {AccountFocusCircleErrorCode}
 */
export function classifyAccountFocusCircleError(input = {}) {
  if (input.isNetworkError) return 'network';
  const status = Number(input.status || 0);
  const code = typeof input.errorCode === 'string' ? input.errorCode.trim().toLowerCase() : '';

  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 429) return 'rate_limited';
  if (status === 503 || status >= 500) return 'service_unavailable';

  if (status === 404) {
    if (code === 'not_bound') return 'not_bound';
    if (code === 'circle_not_found') return 'circle_not_found';
    // Undeployed Worker or HTML 404 fallback
    return 'service_unavailable';
  }

  if (status === 409) {
    if (code === 'email_bound_to_other_member') return 'email_bound_to_other_member';
    if (code === 'member_bound_to_other_email') return 'member_bound_to_other_email';
    if (code === 'circle_unavailable') return 'circle_unavailable';
    if (code === 'not_member') return 'not_member';
    return 'conflict';
  }

  if (input.isNonJson) return 'service_unavailable';
  return 'unknown';
}

/**
 * Map typed error code to the i18n key in t160-k2-unified-account-hub.json.
 * @param {AccountFocusCircleErrorCode | string} errorCode
 * @returns {string}
 */
export function accountFocusCircleErrorCopyKey(errorCode) {
  switch (errorCode) {
    case 'unauthorized':
      return 'ACCOUNT_HUB_CIRCLE_ERR_UNAUTHORIZED';
    case 'forbidden':
      return 'ACCOUNT_HUB_CIRCLE_ERR_FORBIDDEN';
    case 'not_bound':
      return 'ACCOUNT_HUB_CIRCLE_ERR_NOT_BOUND';
    case 'circle_not_found':
      return 'ACCOUNT_HUB_CIRCLE_ERR_CIRCLE_NOT_FOUND';
    case 'email_bound_to_other_member':
      return 'ACCOUNT_HUB_CIRCLE_ERR_EMAIL_BOUND_OTHER';
    case 'member_bound_to_other_email':
      return 'ACCOUNT_HUB_CIRCLE_ERR_MEMBER_BOUND_OTHER';
    case 'circle_unavailable':
      return 'ACCOUNT_HUB_CIRCLE_ERR_CIRCLE_UNAVAILABLE';
    case 'not_member':
      return 'ACCOUNT_HUB_CIRCLE_ERR_NOT_MEMBER';
    case 'conflict':
      return 'ACCOUNT_HUB_CIRCLE_ERR_CONFLICT';
    case 'rate_limited':
      return 'ACCOUNT_HUB_CIRCLE_ERR_RATE_LIMITED';
    case 'service_unavailable':
      return 'ACCOUNT_HUB_CIRCLE_ERR_SERVICE_UNAVAILABLE';
    case 'network':
      return 'ACCOUNT_HUB_CIRCLE_ERR_NETWORK';
    default:
      return 'ACCOUNT_HUB_CIRCLE_ERR_UNKNOWN';
  }
}

/**
 * GET /api/account/focus-circle
 * @param {{
 *   storage?: Storage | null,
 *   deviceToken?: string | null,
 *   cloudBaseUrl?: string,
 *   fetchImpl?: typeof fetch,
 *   timeoutMs?: number
 * }} [opts]
 */
export async function getAccountFocusCircleStatus(opts = {}) {
  const res = await requestAccountFocusCircleJson({
    method: 'GET',
    path: ACCOUNT_FOCUS_CIRCLE_GET_PATH,
    storage: opts.storage,
    deviceToken: opts.deviceToken,
    cloudBaseUrl: opts.cloudBaseUrl,
    fetchImpl: opts.fetchImpl,
    timeoutMs: opts.timeoutMs
  });
  if (!res.ok) return res;
  const body = res.body;
  if (!body || body.ok !== true || typeof body.bound !== 'boolean') {
    return { ok: false, errorCode: /** @type {AccountFocusCircleErrorCode} */ ('service_unavailable') };
  }
  if (!body.bound) {
    return {
      ok: true,
      schemaVersion: Number(body.schemaVersion) || 1,
      bound: false
    };
  }
  const circleObj =
    body.circle && typeof body.circle === 'object' && !Array.isArray(body.circle)
      ? /** @type {Record<string, unknown>} */ (body.circle)
      : {};
  const memberCount = Number(circleObj.memberCount);
  return {
    ok: true,
    schemaVersion: Number(body.schemaVersion) || 1,
    bound: true,
    memberId: typeof body.memberId === 'string' ? body.memberId : '',
    circleId: typeof body.circleId === 'string' ? body.circleId : '',
    boundAt: typeof body.boundAt === 'string' ? body.boundAt : null,
    circle: {
      available: circleObj.available === true,
      isMember: circleObj.isMember === true,
      memberCount: Number.isFinite(memberCount) ? Math.max(0, Math.floor(memberCount)) : 0
    }
  };
}

/**
 * POST /api/account/focus-circle/bind
 * Sends STRICT 3-field whitelist ONLY: { circleId, memberId, code }.
 *
 * @param {{
 *   circleId: string,
 *   memberId: string,
 *   code: string,
 *   storage?: Storage | null,
 *   deviceToken?: string | null,
 *   cloudBaseUrl?: string,
 *   fetchImpl?: typeof fetch,
 *   timeoutMs?: number,
 *   persistCredential?: boolean
 * }} opts
 */
export async function bindAccountFocusCircle(opts) {
  const circleId = typeof opts?.circleId === 'string' ? opts.circleId.trim() : '';
  const memberId = typeof opts?.memberId === 'string' ? opts.memberId.trim() : '';
  const code = normalizeFocusCircleCode(opts?.code) ?? '';
  if (!circleId || !memberId || !code) {
    return { ok: false, errorCode: /** @type {AccountFocusCircleErrorCode} */ ('unknown') };
  }

  // Strict 3-field whitelist per T160-K1 contract
  const payload = { circleId, memberId, code };

  const res = await requestAccountFocusCircleJson({
    method: 'POST',
    path: ACCOUNT_FOCUS_CIRCLE_BIND_PATH,
    body: payload,
    storage: opts.storage,
    deviceToken: opts.deviceToken,
    cloudBaseUrl: opts.cloudBaseUrl,
    fetchImpl: opts.fetchImpl,
    timeoutMs: opts.timeoutMs
  });
  if (!res.ok) return res;
  const body = res.body;
  if (!body || body.ok !== true || body.bound !== true) {
    return { ok: false, errorCode: /** @type {AccountFocusCircleErrorCode} */ ('service_unavailable') };
  }

  const memberCredential =
    typeof body.memberCredential === 'string' && body.memberCredential.trim()
      ? body.memberCredential.trim()
      : null;

  if (opts.persistCredential !== false && memberCredential) {
    const store = opts.storage ?? defaultStorageOrNull();
    const existing = readFocusCircleMembership(store);
    if (
      store &&
      existing &&
      existing.circleId === circleId &&
      existing.memberId === memberId
    ) {
      writeFocusCircleMembership(store, {
        ...existing,
        memberCredential
      });
    }
  }

  return {
    ok: true,
    schemaVersion: Number(body.schemaVersion) || 1,
    bound: true,
    idempotent: body.idempotent === true,
    memberId: typeof body.memberId === 'string' ? body.memberId : memberId,
    circleId: typeof body.circleId === 'string' ? body.circleId : circleId,
    boundAt: typeof body.boundAt === 'string' ? body.boundAt : null,
    memberCredential
  };
}

/**
 * POST /api/account/focus-circle/restore
 * Restores the bound Focus Circle identity and writes it into local Focus Circle
 * storage so Focus Circle immediately recognizes the restored membership.
 *
 * @param {{
 *   storage?: Storage | null,
 *   deviceToken?: string | null,
 *   cloudBaseUrl?: string,
 *   fetchImpl?: typeof fetch,
 *   timeoutMs?: number,
 *   persistLocal?: boolean
 * }} [opts]
 */
export async function restoreAccountFocusCircle(opts = {}) {
  const res = await requestAccountFocusCircleJson({
    method: 'POST',
    path: ACCOUNT_FOCUS_CIRCLE_RESTORE_PATH,
    body: {},
    storage: opts.storage,
    deviceToken: opts.deviceToken,
    cloudBaseUrl: opts.cloudBaseUrl,
    fetchImpl: opts.fetchImpl,
    timeoutMs: opts.timeoutMs
  });
  if (!res.ok) return res;
  const body = res.body;
  const circleId = typeof body?.circleId === 'string' ? body.circleId.trim() : '';
  const memberId = typeof body?.memberId === 'string' ? body.memberId.trim() : '';
  const code = normalizeFocusCircleCode(body?.code) ?? '';
  if (!body || body.ok !== true || body.restored !== true || !circleId || !memberId || !code) {
    return { ok: false, errorCode: /** @type {AccountFocusCircleErrorCode} */ ('service_unavailable') };
  }

  const memberCountRaw = Number(body.memberCount);
  const memberCount = Number.isFinite(memberCountRaw)
    ? Math.max(0, Math.floor(memberCountRaw))
    : undefined;
  const memberCredential =
    typeof body.memberCredential === 'string' && body.memberCredential.trim()
      ? body.memberCredential.trim()
      : null;

  if (opts.persistLocal !== false) {
    const store = opts.storage ?? defaultStorageOrNull();
    if (store) {
      writeFocusCircleMembership(store, {
        circleId,
        memberId,
        code,
        memberCount,
        ...(memberCredential ? { memberCredential } : {})
      });
    }
  }

  return {
    ok: true,
    schemaVersion: Number(body.schemaVersion) || 1,
    restored: true,
    circleId,
    memberId,
    code,
    memberCount: memberCount ?? 0,
    boundAt: typeof body.boundAt === 'string' ? body.boundAt : null,
    memberCredential
  };
}

/**
 * Internal JSON request helper with Bearer auth, timeout, and strict error classification.
 * @param {{
 *   method: 'GET' | 'POST',
 *   path: string,
 *   body?: Record<string, unknown>,
 *   storage?: Storage | null,
 *   deviceToken?: string | null,
 *   cloudBaseUrl?: string,
 *   fetchImpl?: typeof fetch,
 *   timeoutMs?: number
 * }} req
 */
async function requestAccountFocusCircleJson(req) {
  const token =
    typeof req.deviceToken === 'string' && req.deviceToken.trim()
      ? req.deviceToken.trim()
      : resolveAccountDeviceToken(req.storage);
  if (!token) {
    return { ok: false, errorCode: /** @type {AccountFocusCircleErrorCode} */ ('unauthorized') };
  }

  const base = String(req.cloudBaseUrl ?? getCloudApiBaseUrl() ?? '').replace(/\/+$/, '');
  if (!base) {
    return { ok: false, errorCode: /** @type {AccountFocusCircleErrorCode} */ ('service_unavailable') };
  }

  const fetchFn = req.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    return { ok: false, errorCode: /** @type {AccountFocusCircleErrorCode} */ ('network') };
  }

  const url = base + req.path;
  const headers = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`
  };
  /** @type {RequestInit} */
  const init = { method: req.method, headers };
  if (req.method === 'POST') {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(req.body ?? {});
  }

  const timeoutMs =
    typeof req.timeoutMs === 'number' && req.timeoutMs > 0
      ? req.timeoutMs
      : ACCOUNT_FOCUS_CIRCLE_TIMEOUT_MS;

  let timer = null;
  let controller = null;
  if (typeof AbortController !== 'undefined') {
    controller = new AbortController();
    init.signal = controller.signal;
    timer = setTimeout(() => controller?.abort(), timeoutMs);
  }

  let response;
  try {
    response = await fetchFn(url, init);
  } catch {
    if (timer) clearTimeout(timer);
    return { ok: false, errorCode: /** @type {AccountFocusCircleErrorCode} */ ('network') };
  }
  if (timer) clearTimeout(timer);

  let parsed = null;
  let isNonJson = false;
  try {
    if (typeof response.text === 'function') {
      const rawText = await response.text();
      parsed = rawText ? JSON.parse(rawText) : null;
    } else if (typeof response.json === 'function') {
      parsed = await response.json();
    } else {
      isNonJson = true;
    }
  } catch {
    isNonJson = true;
  }

  const isObj = Boolean(parsed && typeof parsed === 'object' && !Array.isArray(parsed));
  if (!response.ok) {
    const errorCode = classifyAccountFocusCircleError({
      status: response.status,
      errorCode: isObj ? /** @type {Record<string, unknown>} */ (parsed).error : undefined,
      isNonJson
    });
    return { ok: false, errorCode };
  }

  if (isNonJson || !isObj) {
    return {
      ok: false,
      errorCode: classifyAccountFocusCircleError({ status: response.status, isNonJson: true })
    };
  }

  return {
    ok: true,
    body: /** @type {Record<string, unknown>} */ (parsed)
  };
}

function defaultStorageOrNull() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
