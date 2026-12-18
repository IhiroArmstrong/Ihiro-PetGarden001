/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T117 · pull latest Cloud SYSTEM-MAINT note into in-app inbox.
 */

import { getCloudApiBaseUrl } from '../cloudApiClient.js';
import { wireSystemMaintNotification } from '../inAppNotificationWiring.js';
import {
  readLastSeenSystemMaintId,
  writeLastSeenSystemMaintId
} from './systemMaintSeen.js';

const SYNC_DELAY_MS = 14_000;
const MIN_RETRY_MS = 6 * 60 * 60 * 1000;

/** @type {number | null} */
let _timer = null;
/** @type {number} */
let _lastAttemptMs = 0;

/**
 * @param {string} path
 * @param {{ fetchFn?: typeof fetch, locale?: string, cloudBaseUrl?: string }} [opts]
 */
export async function fetchLatestSystemMaintNote(path, opts = {}) {
  const base = (opts.cloudBaseUrl ?? getCloudApiBaseUrl()).replace(/\/+$/, '');
  if (!base) return null;
  const fetchFn = opts.fetchFn ?? fetch;
  const locale = opts.locale ?? 'en';
  const url = `${base}${path}?locale=${encodeURIComponent(locale)}`;
  const res = await fetchFn(url, { method: 'GET', credentials: 'omit' });
  if (!res || !res.ok || typeof res.json !== 'function') return null;
  const body = await res.json().catch(() => null);
  if (!body || typeof body !== 'object') return null;
  const note = /** @type {{ note?: unknown }} */ (body).note;
  if (!note || typeof note !== 'object') return null;
  const n = /** @type {{ id?: unknown; subject?: unknown; text?: unknown; important?: unknown }} */ (
    note
  );
  const id = typeof n.id === 'string' ? n.id.trim() : '';
  if (!id) return null;
  const text = typeof n.text === 'string' ? n.text.trim() : '';
  if (!text) return null;
  const subject =
    typeof n.subject === 'string' && n.subject.trim() ? n.subject.trim() : '';
  return {
    id,
    subject,
    text,
    important: n.important === true
  };
}

/**
 * @param {import('../inAppNotificationService.js').InAppNotificationService | null | undefined} service
 * @param {{ storage?: Storage | null, fetchFn?: typeof fetch, locale?: string, nowMs?: number, cloudBaseUrl?: string }} [opts]
 * @returns {Promise<boolean>}
 */
export async function syncSystemMaintInbox(service, opts = {}) {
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

  let note;
  try {
    note = await fetchLatestSystemMaintNote('/api/system-maint/latest', {
      fetchFn: opts.fetchFn,
      locale: opts.locale,
      cloudBaseUrl: opts.cloudBaseUrl
    });
  } catch {
    return false;
  }
  if (!note) return false;

  const seen = readLastSeenSystemMaintId(storage);
  if (seen === note.id) return false;

  const item = wireSystemMaintNotification(service, note.id, {
    important: note.important,
    bodyParams: {
      ...(note.subject ? { subject: note.subject } : {}),
      text: note.text
    }
  });
  if (!item) return false;

  writeLastSeenSystemMaintId(storage, note.id);
  return true;
}

/**
 * @param {{
 *   service: import('../inAppNotificationService.js').InAppNotificationService | null | undefined,
 *   getBusyContext?: () => { state?: string, arrivalOpen?: boolean },
 *   getLocale?: () => string
 * }} ctx
 */
export function scheduleSystemMaintInboxSync(ctx) {
  if (_timer != null) return;
  if (!getCloudApiBaseUrl()) return;

  _timer = /** @type {any} */ (globalThis).setTimeout(() => {
    _timer = null;
    const busy = ctx.getBusyContext?.();
    if (busy?.arrivalOpen) return;
    if (busy?.state === 'Focusing') return;
    void syncSystemMaintInbox(ctx.service, {
      locale: ctx.getLocale?.()
    });
  }, SYNC_DELAY_MS);
}

/** @internal */
export function resetSystemMaintInboxSyncForTests() {
  if (_timer != null) {
    clearTimeout(_timer);
    _timer = null;
  }
  _lastAttemptMs = 0;
}