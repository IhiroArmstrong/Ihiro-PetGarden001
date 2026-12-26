/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Shared Cloud API helpers (tip + sanctuary).
 * No entitlement state — safe for either track to import.
 */

import { getDesktopShellBridge, isDesktopShellRuntime } from './desktopShell.js';

/** Keep in sync with `desktop/main.js` `DEFAULT_CLOUD_API_BASE`. */
export const DEFAULT_CLOUD_API_BASE_URL =
  'https://focus-tiger-cloud.ihiro.workers.dev';

/**
 * @param {object} [globalObj]
 * @param {{ viteDev?: boolean }} [flags]
 * @returns {string} Cloud API base without trailing slash, or "" if unset.
 */
export function getCloudApiBaseUrl(globalObj = globalThis, flags = {}) {
  // Packaged Electron: IPC POST; URL is a fallback signal for UI “cloud ready”.
  if (isDesktopShellRuntime(globalObj)) {
    try {
      const raw = String(import.meta.env?.VITE_CLOUD_API_BASE_URL || '').trim();
      if (raw) return raw.replace(/\/+$/, '');
    } catch {
      // Vite env unavailable.
    }
    return DEFAULT_CLOUD_API_BASE_URL;
  }
  let viteDev = flags.viteDev;
  if (viteDev === undefined) {
    try {
      viteDev = Boolean(import.meta.env?.DEV);
    } catch {
      viteDev = false;
    }
  }
  // Vite `npm run dev` on :5174+ is not on Worker ALLOWED_ORIGIN (:5173 only).
  // Same-origin `/api` → vite.config.js proxy, so Safari is not CORS-blocked.
  if (viteDev) {
    const origin = String(globalObj?.location?.origin || '').replace(/\/+$/, '');
    if (origin) return origin;
  }
  try {
    const raw = String(import.meta.env?.VITE_CLOUD_API_BASE_URL || '').trim();
    if (raw) return raw.replace(/\/+$/, '');
  } catch {
    // Vite env unavailable (unit tests / non-bundled).
  }
  return '';
}

/** Stable renderer-side codes, mirroring desktop `stableCloudErrorDetail`. */
const STABLE_CLOUD_CODE_RE = /^[a-z][a-z0-9_]{0,63}$/;
const CLOUD_HTTP_ERROR_CODE = 'cloud_http_error';
const CLOUD_NETWORK_ERROR_CODE = 'cloud_network_error';

/**
 * Keep a snake_case product code (callers branch on codes such as
 * `cloud_api_unconfigured` / `timeout`); otherwise use the fallback. Raw HTTP status text,
 * `Failed to fetch`, HTML snippets, exception text and stacks never become the
 * error message.
 *
 * @param {unknown} detail
 * @param {string} fallback
 * @returns {string}
 */
function stableCloudErrorCode(detail, fallback) {
  const text = typeof detail === 'string' ? detail.trim() : '';
  return STABLE_CLOUD_CODE_RE.test(text) ? text : fallback;
}

/**
 * Replace a thrown transport error's technical message with a stable code,
 * keeping the same error object (name such as `AbortError`, plus status / body).
 *
 * @param {unknown} err
 * @param {string} fallback
 */
function normalizeThrownCloudError(err, fallback) {
  const error = err instanceof Error ? err : new Error(String(err));
  const code = stableCloudErrorCode(error.message, fallback);
  if (code !== error.message) {
    try {
      error.message = code;
    } catch {
      const copy = new Error(code);
      copy.name = error.name;
      return attachCloudError(copy, error.status, error.body);
    }
  }
  return error;
}

/** Click-mutation default. Callers may pass `deps.timeoutMs`; `0` disables (tests only). */
export const CLOUD_JSON_DEFAULT_TIMEOUT_MS = 12000;

/**
 * @param {unknown} err
 * @param {number} [status]
 * @param {unknown} [body]
 */
function attachCloudError(err, status, body) {
  if (err && typeof err === 'object') {
    if (status != null) /** @type {any} */ (err).status = status;
    if (body !== undefined) /** @type {any} */ (err).body = body;
  }
  return err;
}

/**
 * @param {Promise<unknown>} promise
 * @param {number} timeoutMs
 */
export async function withCloudJsonTimeout(promise, timeoutMs) {
  if (!(timeoutMs > 0)) return promise;
  let timer = null;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(attachCloudError(new Error('timeout'), 408));
        }, timeoutMs);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * @param {{ timeoutMs?: number }} [deps]
 */
export function resolveCloudJsonTimeoutMs(deps = {}) {
  if (deps.timeoutMs === 0) return 0;
  if (Number.isFinite(deps.timeoutMs) && /** @type {number} */ (deps.timeoutMs) > 0) {
    return /** @type {number} */ (deps.timeoutMs);
  }
  return CLOUD_JSON_DEFAULT_TIMEOUT_MS;
}

/**
 * @param {string} path e.g. "/api/create-tip-checkout-session"
 * @param {RequestInit} [init]
 * @param {{ desktopShell?: ReturnType<typeof getDesktopShellBridge>, timeoutMs?: number }} [deps]
 */
export async function postCloudJson(path, init = {}, deps = {}) {
  const timeoutMs = resolveCloudJsonTimeoutMs(deps);
  if (!(timeoutMs > 0)) {
    return postCloudJsonOnce(path, init, deps);
  }
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  let onExternalAbort = null;
  if (controller && init?.signal) {
    if (init.signal.aborted) {
      controller.abort();
    } else if (typeof init.signal.addEventListener === 'function') {
      onExternalAbort = () => controller.abort();
      init.signal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  const requestInit = controller ? { ...init, signal: controller.signal } : init;
  let timer = null;
  try {
    return await Promise.race([
      postCloudJsonOnce(path, requestInit, deps),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller?.abort();
          reject(attachCloudError(new Error('timeout'), 408));
        }, timeoutMs);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
    if (onExternalAbort && init?.signal && typeof init.signal.removeEventListener === 'function') {
      init.signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

/**
 * @param {string} path
 * @param {RequestInit} [init]
 * @param {{ desktopShell?: ReturnType<typeof getDesktopShellBridge> }} [deps]
 */
async function postCloudJsonOnce(path, init = {}, deps = {}) {
  const shell = deps.desktopShell ?? getDesktopShellBridge();
  const method = String(init.method || 'POST').toUpperCase();
  if (shell && typeof shell.cloudPostJson === 'function') {
    let result;
    try {
      result = await shell.cloudPostJson(
        path,
        method === 'GET'
          ? ''
          : typeof init.body === 'string'
            ? init.body
            : init.body == null
              ? '{}'
              : String(init.body),
        { method }
      );
    } catch (err) {
      const status = /** @type {any} */ (err)?.status;
      const body = /** @type {any} */ (err)?.body;
      // IPC / transport failures: never surface fetch-failed text, remote-method
      // prefixes or stacks; keep stable snake_case codes and timeout.
      throw attachCloudError(
        normalizeThrownCloudError(
          err,
          Number(status) > 0 ? CLOUD_HTTP_ERROR_CODE : CLOUD_NETWORK_ERROR_CODE
        ),
        status,
        body
      );
    }
    // Main-process envelope keeps HTTP status across IPC (thrown Error
    // custom fields are not reliable after Electron clone).
    if (result && typeof result === 'object' && result.ok === false) {
      const detail = stableCloudErrorCode(
        result.detail,
        Number(result.status) > 0 ? CLOUD_HTTP_ERROR_CODE : CLOUD_NETWORK_ERROR_CODE
      );
      throw attachCloudError(new Error(detail), result.status, result.body);
    }
    if (result && typeof result === 'object' && result.ok === true && 'body' in result) {
      return result.body;
    }
    return result;
  }

  const base = getCloudApiBaseUrl();
  if (!base) {
    throw new Error('cloud_api_unconfigured');
  }
  const requestInit = {
    ...init,
    method,
    headers: {
      ...(init.headers || {})
    }
  };
  if (method === 'GET' || method === 'HEAD') {
    delete requestInit.body;
  } else {
    requestInit.headers = {
      'content-type': 'application/json',
      ...requestInit.headers
    };
  }
  let res;
  try {
    res = await fetch(`${base}${path}`, requestInit);
  } catch (err) {
    // Offline / DNS / connection reset (Failed to fetch) or abort: stable code,
    // same error object so AbortError stays recognisable by name.
    throw attachCloudError(
      normalizeThrownCloudError(err, CLOUD_NETWORK_ERROR_CODE),
      /** @type {any} */ (err)?.status,
      undefined
    );
  }
  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok) {
    const rawDetail =
      body && typeof body === 'object'
        ? /** @type {{ detail?: unknown }} */ (body).detail
        : '';
    const err = new Error(stableCloudErrorCode(rawDetail, CLOUD_HTTP_ERROR_CODE));
    throw attachCloudError(err, res.status, body);
  }
  return body;
}

export { openCheckoutUrl } from './desktopShell.js';
