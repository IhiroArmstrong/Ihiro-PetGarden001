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
  /\u3042\u306a\u305f\u306f\u8ab0/,
  // JA identity / name questions (5173 #29 JA residual). Question-shaped only,
  // so a passing mention of Yin or a name in a confiding sentence is not hijacked.
  /^(?:\u963f\u5bc5|\u3042\u3068\u3089|\u30a2\u30c8\u30e9|\u5bc5|\u30c8\u30e9|\u30a4\u30f3)(?:\u3063\u3066|\u3068\u306f|\u3063\u3061\u3085\u3046|\u306f|\u3063\u3066\u3044\u3046\u306e\u306f)?(?:\u4e00\u4f53)?(?:\u8ab0|\u3060\u308c|\u4f55|\u306a\u306b)(?:\u306a\u306e|\u3067\u3059\u304b|\u306a\u3093\u3067\u3059\u304b|\u306a\u306e\u3067\u3059\u304b|\u3060|\u306a\u3093\u3060)?[\uff1f?\uff01!\u3002\.]*$/,
  /^(?:\u3042\u306a\u305f|\u3042\u306a\u305f\u3055\u307e|\u541b|\u304d\u307f|\u304a\u524d)(?:\u3063\u3066|\u3068\u306f|\u306f)?(?:\u4e00\u4f53)?(?:\u8ab0|\u3060\u308c|\u4f55\u8005|\u306a\u306b\u3082\u306e)(?:\u306a\u306e|\u3067\u3059\u304b|\u306a\u3093\u3067\u3059\u304b|\u306a\u306e\u3067\u3059\u304b|\u3060|\u306a\u3093\u3060)?[\uff1f?\uff01!\u3002\.]*$/,
  /^(?:\u4e00\u4f53)?(?:\u8ab0|\u3060\u308c)(?:\u3067\u3059\u304b|\u306a\u306e|\u306a\u3093\u3067\u3059\u304b|\u3060)?[\uff1f?\uff01!\u3002\.]*$/,
  /^(?:\u3042\u306a\u305f|\u541b|\u304d\u307f)?(?:\u306e)?\u304a?\u540d\u524d\u306f(?:\u4f55|\u306a\u3093|\u306a\u306b)?(?:\u3067\u3059\u304b|\u306a\u306e)?[\uff1f?\uff01!\u3002\.]*$/,
  /^(?:\u3042\u306a\u305f|\u541b|\u304d\u307f)?(?:\u306e)?\u304a?\u540d\u524d(?:\u3092)?(?:\u6559\u3048\u3066|\u805e\u304b\u305b\u3066|\u306f[\uff1f?])[\uff1f?\uff01!\u3002\.]*$/,
  /^\u81ea\u5df1\u7d39\u4ecb(?:\u3092)?(?:\u3057\u3066|\u3057\u3066\u304f\u3060\u3055\u3044|\u3057\u3066\u307b\u3057\u3044|\u304a\u9858\u3044\u3057\u307e\u3059)?[\uff1f?\uff01!\u3002\.]*$/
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
