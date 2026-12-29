/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Main-process IPC allowlists (no Electron import — unit-testable).
 */

/**
 * @param {unknown} apiPath
 * @returns {boolean}
 */
export function isAllowedCloudApiPath(apiPath) {
  if (typeof apiPath !== 'string') return false;
  if (!apiPath.startsWith('/api/')) return false;
  if (apiPath.includes('\\') || apiPath.includes('\0')) return false;
  if (/[?#\s]/.test(apiPath)) return false;
  if (/[\u0000-\u001f]/.test(apiPath)) return false;
  if (apiPath.includes('..')) return false;

  // Decode repeatedly so %2e%2e / double-encoding cannot skip the ".." check.
  let decoded = apiPath;
  try {
    for (let i = 0; i < 3; i += 1) {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    }
  } catch {
    return false;
  }
  if (
    !decoded.startsWith('/api/') ||
    decoded.includes('..') ||
    decoded.includes('\\') ||
    /[\u0000-\u001f?#]/.test(decoded)
  ) {
    return false;
  }

  // WHATWG resolve: /api/%2e%2e/admin → pathname /admin (leaves /api/).
  try {
    const resolved = new URL(apiPath, 'https://ipc-guard.invalid');
    if (resolved.origin !== 'https://ipc-guard.invalid') return false;
    if (resolved.username || resolved.password) return false;
    if (resolved.search || resolved.hash) return false;
    if (!resolved.pathname.startsWith('/api/')) return false;
    if (resolved.pathname.includes('..')) return false;
  } catch {
    return false;
  }
  return true;
}

/** GET `/api/custom-ritual-shares/:id` only — other verbs stay POST/DELETE. */
export const CUSTOM_RITUAL_SHARE_GET_PATH_RE =
  /^\/api\/custom-ritual-shares\/[A-Za-z0-9]{10,32}$/;

/**
 * @param {unknown} apiPath
 * @param {unknown} method
 * @returns {boolean}
 */
export function isAllowedDesktopCloudMethod(apiPath, method) {
  const normalized = String(method || 'POST').toUpperCase();
  if (normalized === 'POST' || normalized === 'DELETE') return true;
  return (
    normalized === 'GET' &&
    CUSTOM_RITUAL_SHARE_GET_PATH_RE.test(String(apiPath || ''))
  );
}

/**
 * GET must not send a JSON body (`fetch` rejects GET + body).
 * @param {unknown} method
 * @param {unknown} body
 * @returns {string | undefined}
 */
export function desktopCloudFetchBody(method, body) {
  if (String(method || '').toUpperCase() === 'GET') return undefined;
  if (body == null || body === '') return '{}';
  return String(body);
}

/**
 * Stripe Checkout is https. Local wrangler Stripe test pages may be http on loopback.
 *
 * @param {unknown} rawUrl
 * @param {{ allowLocalHttp?: boolean }} [options] loopback http only when explicitly allowed (dev)
 * @returns {boolean}
 */
export function isAllowedExternalUrl(rawUrl, options = {}) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const url = new URL(rawUrl);
    if (url.protocol === 'https:') return true;
    if (
      options?.allowLocalHttp === true &&
      url.protocol === 'http:' &&
      (url.hostname === '127.0.0.1' || url.hostname === 'localhost')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/** Packaged custom-protocol origin (must stay stable for storage + CORS docs). */
export const DESKTOP_CUSTOM_ORIGIN = 'focus-tiger://app';

/** Stripe Checkout deep-link return into the Electron shell. */
export const DESKTOP_CHECKOUT_SCHEME = 'focus-tiger';

/**
 * @param {unknown} rawUrl
 * @returns {boolean}
 */
export function isDesktopCheckoutReturnUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const url = new URL(rawUrl);
    return url.protocol === `${DESKTOP_CHECKOUT_SCHEME}:` && url.host === 'app';
  } catch {
    return false;
  }
}

/**
 * Query string from a desktop checkout return URL (`?product=1&pro_session=…`).
 *
 * @param {unknown} rawUrl
 * @returns {string}
 */
export function desktopCheckoutReturnSearch(rawUrl) {
  if (!isDesktopCheckoutReturnUrl(rawUrl)) return '';
  return new URL(String(rawUrl)).search || '';
}

/** Public brand deep-link scheme (Apple Shortcuts / Raycast / Alfred / BTT). */
export const DESKTOP_BRAND_SCHEME = 'samatia';

/** All custom URL schemes handled by the Electron desktop shell. */
export const DESKTOP_DEEP_LINK_SCHEMES = Object.freeze([
  DESKTOP_BRAND_SCHEME,
  DESKTOP_CHECKOUT_SCHEME
]);

/** Allowed hosts for custom-scheme deep links. */
export const DESKTOP_DEEP_LINK_HOSTS = Object.freeze(['app', 'practice']);

/** Defensive upper bound on incoming deep-link URL length. */
export const DESKTOP_DEEP_LINK_MAX_URL_LENGTH = 2048;

const DESKTOP_DEEP_LINK_CONTROL_RE = /[\u0000-\u001f\u007f]/;

/**
 * True when `rawUrl` is a safe `samatia://` or `focus-tiger://` deep link
 * targeting the `app` or `practice` host with no credentials or subpaths.
 *
 * @param {unknown} rawUrl
 * @returns {boolean}
 */
export function isDesktopDeepLinkUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > DESKTOP_DEEP_LINK_MAX_URL_LENGTH) return false;
  if (DESKTOP_DEEP_LINK_CONTROL_RE.test(trimmed)) return false;
  // Preserve 100% of existing focus-tiger://app desktop origin semantics.
  if (isDesktopCheckoutReturnUrl(trimmed)) return true;
  try {
    const url = new URL(trimmed);
    const scheme = url.protocol.replace(/:$/, '');
    if (scheme !== DESKTOP_BRAND_SCHEME && scheme !== DESKTOP_CHECKOUT_SCHEME) {
      return false;
    }
    if (url.username || url.password) return false;
    if (scheme === DESKTOP_CHECKOUT_SCHEME) {
      if (url.host !== 'practice') return false;
    } else {
      if (url.host !== 'practice' && url.host !== 'app') return false;
    }
    if (url.pathname && url.pathname !== '/') return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Query string from a valid desktop deep link (`samatia://` or `focus-tiger://`).
 *
 * @param {unknown} rawUrl
 * @returns {string}
 */
export function desktopDeepLinkSearch(rawUrl) {
  if (!isDesktopDeepLinkUrl(rawUrl)) return '';
  return new URL(String(rawUrl).trim()).search || '';
}

/**
 * Stable IPC error detail: keep a server-provided snake_case code (renderer
 * flows branch on codes such as `wrong_passphrase`), otherwise use `fallback`.
 * Never returns raw `HTTP ${status}`, exception text, or stacks.
 *
 * @param {unknown} detail
 * @param {string} fallback
 * @returns {string}
 */
export function stableCloudErrorDetail(detail, fallback) {
  const text = typeof detail === 'string' ? detail.trim() : '';
  if (/^[a-z][a-z0-9_]{0,63}$/.test(text)) return text;
  return fallback;
}
