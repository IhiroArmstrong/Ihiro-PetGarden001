/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Thought Drop fixed-rule replies for who Yin is / what Yin's name is.
 * No Local AI. Full-utterance style asks only.
 */

import { CONFIDE_ROUTE } from './confideRoutes.js';
import { overlayConfideTemplateTextForKey } from '../tasteLayerOverlay.js';
import { normalizeConfideIntentText } from './confideBoundaryRespect.js';

export const CONFIDE_YIN_IDENTITY_REPLY_KEY = 'CONFIDE_YIN_IDENTITY_REPLY';

const IDENTITY_RES = Object.freeze([
  /\bwho\s+is\s+yin\b/i,
  /\bwho\s+are\s+you\b/i,
  /\bwhat(?:\u0027s|\s+is)\s+your\s+name\b/i,
  /\byour\s+name\b/i,
  /\u963f\u5bc5\u662f\u8c01/,
  /\u4f60\u662f\u8c01/,
  /\u4f60\u53eb\u4ec0\u4e48(?:\u540d\u5b57)?/,
  /\u4f60\u7684\u540d\u5b57/,
  /\u304a\u540d\u524d\u306f/,
  /\u3042\u306a\u305f\u306f\u8ab0/
]);

/**
 * @param {string} text
 * @returns {boolean}
 */
export function isConfideYinIdentityAsk(text) {
  const raw = normalizeConfideIntentText(text).replace(/\s+/g, ' ').trim();
  if (!raw) return false;
  const compact = raw.replace(/\s+/g, '');
  return IDENTITY_RES.some((re) => re.test(raw) || re.test(compact));
}

/**
 * @param {{ route?: string | null, text?: string }} [opts]
 * @returns {boolean}
 */
export function shouldHandleConfideYinIdentity({ route = null, text = '' } = {}) {
  if (route !== CONFIDE_ROUTE.FALLBACK) return false;
  return isConfideYinIdentityAsk(text);
}

/**
 * @param {(key: string) => string} tFn
 * @returns {string}
 */
export function formatConfideYinIdentityReply(tFn) {
  const overlay = overlayConfideTemplateTextForKey(CONFIDE_YIN_IDENTITY_REPLY_KEY);
  if (overlay) return overlay;
  const t = typeof tFn === 'function' ? tFn : (key) => key;
  return t(CONFIDE_YIN_IDENTITY_REPLY_KEY);
}
