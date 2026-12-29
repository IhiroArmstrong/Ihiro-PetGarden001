/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #30 K1 · Offline social share intent URLs + safe external opener.
 *
 * Pure URL builders for X / LinkedIn / Reddit / Threads prefilled compose
 * pages. No API calls, no uploads: the image travels via the clipboard.
 * Every external URL must be strictly `https:`.
 */

import { getDesktopShellBridge } from '../desktopShell.js';

export const SOCIAL_SHARE_PLATFORMS = Object.freeze([
  'x',
  'linkedin',
  'reddit',
  'threads',
  'instagram'
]);

/** Platforms that copy the image and open a prefilled compose page. */
export const SOCIAL_SHARE_COMPOSE_PLATFORMS = Object.freeze([
  'x',
  'linkedin',
  'reddit',
  'threads'
]);

const clean = (v) => String(v ?? '').trim();

/**
 * Strictly https URL?
 * @param {unknown} url
 */
export function isStrictHttpsUrl(url) {
  const raw = clean(url);
  if (!raw) return false;
  try {
    return new URL(raw).protocol === 'https:';
  } catch {
    return false;
  }
}

/** Optional share link: keep only strict https URLs, else ''. */
function safeShareLink(url) {
  const raw = clean(url);
  return raw && isStrictHttpsUrl(raw) ? raw : '';
}

function query(pairs) {
  return pairs
    .filter(([, v]) => v !== '' && v != null)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
}

/** @param {{ text?: string, url?: string }} [opts] */
export function buildXIntentUrl(opts = {}) {
  const q = query([
    ['text', clean(opts.text)],
    ['url', safeShareLink(opts.url)]
  ]);
  return `https://twitter.com/intent/tweet${q ? '?' + q : ''}`;
}

/**
 * LinkedIn: text-first composer (`feed/?shareActive=true`); when only a URL is
 * given, the URL-primary `share-offsite` endpoint.
 * @param {{ text?: string, url?: string }} [opts]
 */
export function buildLinkedInShareUrl(opts = {}) {
  const text = clean(opts.text);
  const url = safeShareLink(opts.url);
  if (!text && url) {
    return `https://www.linkedin.com/sharing/share-offsite/?${query([['url', url]])}`;
  }
  const combined = text && url && !text.includes(url) ? `${text}\n${url}` : text || url;
  const q = query([
    ['shareActive', 'true'],
    ['mini', 'true'],
    ['text', combined]
  ]);
  return `https://www.linkedin.com/feed/?${q}`;
}

/** @param {{ title?: string, text?: string, url?: string }} [opts] */
export function buildRedditSubmitUrl(opts = {}) {
  const url = safeShareLink(opts.url);
  const text = clean(opts.text);
  const title = clean(opts.title) || text.split('\n')[0] || '';
  const q = url
    ? query([
        ['title', title],
        ['url', url]
      ])
    : query([
        ['title', title],
        ['text', text && text !== title ? text : '']
      ]);
  return `https://www.reddit.com/submit${q ? '?' + q : ''}`;
}

/** @param {{ text?: string, url?: string }} [opts] */
export function buildThreadsIntentUrl(opts = {}) {
  const text = clean(opts.text);
  const url = safeShareLink(opts.url);
  const combined = text && url && !text.includes(url) ? `${text}\n${url}` : text || url;
  const q = query([['text', combined]]);
  return `https://www.threads.net/intent/post${q ? '?' + q : ''}`;
}

/**
 * @param {string} platform
 * @param {{ title?: string, text?: string, url?: string }} [opts]
 * @returns {string} https compose URL, or '' for platforms without one.
 */
export function buildSocialShareComposeUrl(platform, opts = {}) {
  switch (platform) {
    case 'x':
      return buildXIntentUrl(opts);
    case 'linkedin':
      return buildLinkedInShareUrl(opts);
    case 'reddit':
      return buildRedditSubmitUrl(opts);
    case 'threads':
      return buildThreadsIntentUrl(opts);
    default:
      return '';
  }
}

/**
 * Open an https URL outside the app: desktop bridge first, then window.open.
 * Refuses anything that is not strictly https.
 * @param {string} url
 * @param {{ desktopShell?: any, open?: typeof window.open, globalObj?: any }} [deps]
 * @returns {Promise<{ ok: boolean, via: 'desktop' | 'window' | 'none' | 'blocked', url: string }>}
 */
export async function openExternalHttps(url, deps = {}) {
  const href = clean(url);
  if (!isStrictHttpsUrl(href)) return { ok: false, via: 'blocked', url: href };
  const shell =
    deps.desktopShell !== undefined
      ? deps.desktopShell
      : getDesktopShellBridge(deps.globalObj ?? globalThis);
  if (shell && typeof shell.openExternal === 'function') {
    try {
      await shell.openExternal(href);
      return { ok: true, via: 'desktop', url: href };
    } catch {
      /* fall back to window.open */
    }
  }
  const open =
    deps.open ||
    (typeof globalThis !== 'undefined' && typeof globalThis.open === 'function'
      ? globalThis.open.bind(globalThis)
      : null);
  if (open) {
    try {
      open(href, '_blank', 'noopener,noreferrer');
      return { ok: true, via: 'window', url: href };
    } catch {
      /* ignore */
    }
  }
  return { ok: false, via: 'none', url: href };
}
