/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Session-scoped toast when background presence polling cannot reach the cloud.
 * Covers Quiet Together lanterns and Focus Circle member presence (shared failure mode).
 */

import { getCloudApiBaseUrl } from './cloudApiClient.js';
import {
  isFocusCircleClientEnabled,
  readFocusCircleMembership
} from './focusCircleMembership.js';
import { isQuietTogetherEnabled } from './quietTogetherPreference.js';

export const CLOUD_PRESENCE_HINT_SESSION_KEY = 'focus-tiger.cloud-presence-hint.v1';
export const CLOUD_PRESENCE_NETWORK_FAILURE_THRESHOLD = 2;

let consecutiveNetworkFailures = 0;
let hintShownThisSession = false;
/** @type {(() => void) | null} */
let notifyFn = null;
/** @type {() => boolean} */
let isIdleProbe = () => true;
/** @type {() => boolean} */
let isInlineStatusActiveProbe = () => false;

/**
 * @param {() => void} fn
 */
export function setCloudPresenceDegradedHintNotifier(fn) {
  notifyFn = typeof fn === 'function' ? fn : null;
}

/**
 * @param {() => boolean} fn
 */
export function setCloudPresenceDegradedHintIdleProbe(fn) {
  isIdleProbe = typeof fn === 'function' ? fn : () => true;
}

/**
 * Coordinates with inline presence status (e.g. Focus Circle micro-seat)
 * so the user is not double-notified by both an inline status and a toast.
 * @param {(() => boolean) | null} fn
 */
export function setCloudPresenceInlineStatusActiveProbe(fn) {
  isInlineStatusActiveProbe = typeof fn === 'function' ? fn : () => false;
}

export function resetCloudPresenceDegradedHintForTests() {
  consecutiveNetworkFailures = 0;
  hintShownThisSession = false;
  notifyFn = null;
  isIdleProbe = () => true;
  isInlineStatusActiveProbe = () => false;
}

/**
 * @param {string} [search]
 * @returns {boolean}
 */
function readQuietTogetherOptOut(search = '') {
  const raw = String(search || '');
  const q = raw.startsWith('?') ? raw.slice(1) : raw;
  try {
    const value = new URLSearchParams(q).get('quietTogether');
    return value === '0' || value === 'false';
  } catch {
    return false;
  }
}

/**
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {string} [opts.search]
 * @param {() => string} [opts.getBaseUrl]
 * @returns {boolean}
 */
export function isCloudPresenceFeatureRelevant({
  storage = globalThis.localStorage,
  search = globalThis.location?.search ?? '',
  getBaseUrl = getCloudApiBaseUrl
} = {}) {
  const cloudBaseUrl = getBaseUrl();
  if (!cloudBaseUrl) return false;
  const quietTogether =
    !readQuietTogetherOptOut(search) && isQuietTogetherEnabled(storage);
  const circle =
    isFocusCircleClientEnabled({ search, cloudBaseUrl }) &&
    Boolean(readFocusCircleMembership(storage));
  return quietTogether || circle;
}

/**
 * @param {object} [opts]
 * @param {Storage | null} [opts.sessionStorage]
 * @returns {{ notified: boolean, reason?: string }}
 */
function maybeShowCloudPresenceDegradedHint(opts = {}) {
  const sessionStorage =
    opts.sessionStorage ??
    (typeof globalThis !== 'undefined' ? globalThis.sessionStorage : null);
  let shownInStorage = false;
  try {
    shownInStorage =
      sessionStorage?.getItem(CLOUD_PRESENCE_HINT_SESSION_KEY) === '1';
  } catch {
    // sessionStorage blocked (SecurityError): fall back to the in-memory flag
  }
  if (shownInStorage) hintShownThisSession = true;
  if (hintShownThisSession) {
    return { notified: false, reason: 'already_shown' };
  }
  if (!isIdleProbe()) {
    return { notified: false, reason: 'not_idle' };
  }
  if (!notifyFn) {
    return { notified: false, reason: 'no_notifier' };
  }
  hintShownThisSession = true;
  try {
    sessionStorage?.setItem(CLOUD_PRESENCE_HINT_SESSION_KEY, '1');
  } catch {
    // quota / blocked storage: the in-memory flag still prevents repeats
  }
  notifyFn();
  return { notified: true };
}

export function noteCloudPresenceNetworkSuccess() {
  consecutiveNetworkFailures = 0;
}

/**
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {string} [opts.search]
 * @param {() => string} [opts.getBaseUrl]
 * @param {Storage | null} [opts.sessionStorage]
 * @returns {{ notified: boolean, reason?: string }}
 */
export function noteCloudPresenceNetworkFailure(opts = {}) {
  if (!isCloudPresenceFeatureRelevant(opts)) {
    return { notified: false, reason: 'not_relevant' };
  }
  if (opts.source === 'focus-circle' && isInlineStatusActiveProbe()) {
    return { notified: false, reason: 'inline_status_active' };
  }
  consecutiveNetworkFailures += 1;
  if (consecutiveNetworkFailures < CLOUD_PRESENCE_NETWORK_FAILURE_THRESHOLD) {
    return { notified: false, reason: 'below_threshold' };
  }
  return maybeShowCloudPresenceDegradedHint(opts);
}
