/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Electron `open-url` classifier (Brief C + T149-K1):
 * accepts `samatia://` and `focus-tiger://`, checkout first, then practice
 * whitelist, else discard. No fetch. No Sit apply (that is Web B).
 */

import {
  DESKTOP_CUSTOM_ORIGIN,
  desktopCheckoutReturnSearch,
  desktopDeepLinkSearch,
  isDesktopCheckoutReturnUrl,
  isDesktopDeepLinkUrl
} from './ipcGuard.js';
import { isCheckoutReturnSearch } from '../src/core/paymentCheckoutThanks.js';
import {
  PRACTICE_DEEP_LINK_START_PARAM,
  parsePracticeDeepLink
} from '../src/core/practiceDeepLinkParse.js';

/** Keep in sync with CUSTOM_RITUAL_SHARE_QUERY_PARAM (payload module; avoid importing it into Electron). */
const PRACTICE_SHARE_PARAM = 'practiceShare';
const PRACTICE_SHARE_ID_RE = /^[A-Za-z0-9]{10,32}$/;

/** @typedef {'foreign' | 'checkout' | 'practice' | 'practiceShare' | 'discard' | 'open'} DesktopDeepLinkKind */

/**
 * @param {unknown} rawUrl
 * @returns {{
 *   kind: DesktopDeepLinkKind,
 *   search: string,
 *   intent?: import('../src/core/practiceDeepLinkParse.js').PracticeDeepLinkIntent
 * }}
 */
export function classifyDesktopDeepLink(rawUrl) {
  if (!isDesktopDeepLinkUrl(rawUrl)) {
    return { kind: 'foreign', search: '' };
  }
  if (isDesktopCheckoutReturnUrl(rawUrl)) {
    const checkoutSearch = desktopCheckoutReturnSearch(rawUrl);
    if (isCheckoutReturnSearch(checkoutSearch)) {
      return { kind: 'checkout', search: checkoutSearch };
    }
  }
  const search = desktopDeepLinkSearch(rawUrl);
  const intent = parsePracticeDeepLink(search);
  if (intent) {
    return { kind: 'practice', search, intent };
  }
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  const startRaw = params.get(PRACTICE_DEEP_LINK_START_PARAM);
  if (startRaw != null && String(startRaw).trim() !== '') {
    return { kind: 'discard', search };
  }
  const shareRaw = String(params.get(PRACTICE_SHARE_PARAM) || '').trim();
  if (PRACTICE_SHARE_ID_RE.test(shareRaw)) {
    return { kind: 'practiceShare', search };
  }
  return { kind: 'open', search };
}

/**
 * @param {string} search
 * @param {{ isDev?: boolean }} [opts]
 * @returns {string}
 */
export function desktopPracticeLoadUrl(search, opts = {}) {
  const qs = String(search || '').replace(/^\?/, '');
  if (opts.isDev) {
    return `http://127.0.0.1:5173/?${qs}`;
  }
  return `${DESKTOP_CUSTOM_ORIGIN}/index.html?${qs}`;
}
