/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T114 · pull latest Cloud digest into in-app NEWSLETTER-DIGEST (no email required).
 */

import { getCloudApiBaseUrl } from '../cloudApiClient.js';
import { wireNewsletterDigestNotification } from '../inAppNotificationWiring.js';
import {
  readLastSeenNewsletterDigestId,
  writeLastSeenNewsletterDigestId
} from './newsletterDigestSeen.js';

const SYNC_DELAY_MS = 12_000;
const MIN_RETRY_MS = 6 * 60 * 60 * 1000;

/** @type {number | null} */
let _timer = null;
/** @type {number} */
let _lastAttemptMs = 0;

/**
 * @param {string} path
 * @param {{ fetchFn?: typeof fetch, locale?: string, cloudBaseUrl?: string }} [opts]
 */
export async function fetchLatestNewsletterDigest(path, opts = {}) {
  const base = (opts.cloudBaseUrl ?? getCloudApiBaseUrl()).replace(/\/+$/, '');
  if (!base) return null;
  const fetchFn = opts.fetchFn ?? fetch;
  const locale = opts.locale ?? 'en';
  const url = `${base}${path}?locale=${encodeURIComponent(locale)}`;
  const res = await fetchFn(url, { method: 'GET', credentials: 'omit' });
  if (!res || !res.ok || typeof res.json !== 'function') return null;
  const body = await res.json().catch(() => null);
  if (!body || typeof body !== 'object') return null;
  const digest = /** @type {{ digest?: unknown }} */ (body).digest;
  if (!digest || typeof digest !== 'object') return null;
  const d = /** @type {{ id?: unknown; preview?: unknown; subject?: unknown }} */ (
    digest
  );
  const id = typeof d.id === 'string' ? d.id.trim() : '';
  if (!id) return null;
  const preview =
    typeof d.preview === 'string' && d.preview.trim()
      ? d.preview.trim()
      : '';
  const subject =
    typeof d.subject === 'string' && d.subject.trim()
      ? d.subject.trim()
      : '';
  return { id, preview, subject };
}

/**
 * @param {import('../inAppNotificationService.js').InAppNotificationService | null | undefined} service
 * @param {{ storage?: Storage | null, fetchFn?: typeof fetch, locale?: string, nowMs?: number, cloudBaseUrl?: string }} [opts]
 * @returns {Promise<boolean>} true when a new inbox row was enqueued
 */
export async function syncNewsletterDigestInbox(service, opts = {}) {
  if (!service) return false;
  let storage = opts.storage;
  if (storage === undefined) {
    try {
      storage = typeof localStorage !== 'undefined' ? localStorage : null;
    } catch {
      storage = null;
    }
  }
  const nowMs = opts.nowMs ?? Date.now();
  if (_lastAttemptMs > 0 && nowMs - _lastAttemptMs < MIN_RETRY_MS) {
    return false;
  }
  _lastAttemptMs = nowMs;

  let digest;
  try {
    digest = await fetchLatestNewsletterDigest('/api/newsletter/digest/latest', {
      fetchFn: opts.fetchFn,
      locale: opts.locale,
      cloudBaseUrl: opts.cloudBaseUrl
    });
  } catch {
    return false;
  }
  if (!digest) return false;

  const seen = readLastSeenNewsletterDigestId(storage);
  if (seen === digest.id) return false;

  const bodyParams = {
    ...(digest.subject ? { subject: digest.subject } : {}),
    ...(digest.preview ? { preview: digest.preview } : {})
  };
  const item = wireNewsletterDigestNotification(
    service,
    digest.id,
    Object.keys(bodyParams).length > 0 ? bodyParams : undefined
  );
  if (!item) return false;

  writeLastSeenNewsletterDigestId(storage, digest.id);
  return true;
}

/**
 * Idle-delayed background pull (one attempt per session window).
 *
 * @param {{
 *   service: import('../inAppNotificationService.js').InAppNotificationService | null | undefined,
 *   getBusyContext?: () => { state?: string, arrivalOpen?: boolean },
 *   getLocale?: () => string
 * }} ctx
 */
export function scheduleNewsletterDigestInboxSync(ctx) {
  if (_timer != null) return;
  if (!getCloudApiBaseUrl()) return;

  _timer = /** @type {any} */ (globalThis).setTimeout(() => {
    _timer = null;
    const busy = ctx.getBusyContext?.();
    if (busy?.arrivalOpen) return;
    if (busy?.state === 'Focusing') return;
    void syncNewsletterDigestInbox(ctx.service, {
      locale: ctx.getLocale?.()
    });
  }, SYNC_DELAY_MS);
}

/** @internal */
export function resetNewsletterDigestInboxSyncForTests() {
  if (_timer != null) {
    clearTimeout(_timer);
    _timer = null;
  }
  _lastAttemptMs = 0;
}