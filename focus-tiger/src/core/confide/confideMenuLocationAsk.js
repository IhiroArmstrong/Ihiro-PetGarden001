/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Thought Drop fixed-rule replies for where the in-app menu is.
 * No Local AI. Bare menu asks that miss catalog nouns.
 */

import { CONFIDE_ROUTE } from './confideRoutes.js';
import { overlayConfideTemplateTextForKey } from '../tasteLayerOverlay.js';
import { normalizeConfideIntentText } from './confideBoundaryRespect.js';

export const CONFIDE_MENU_LOCATION_REPLY_KEY = 'CONFIDE_MENU_LOCATION_REPLY';

const MENU_ASK_RES = Object.freeze([
  /^(?:the\s+)?menu[.!?]*$/i,
  /\bwhere\s+(?:is|are|do\s+i\s+find)\s+(?:the\s+)?menu\b/i,
  /\bhow\s+(?:do\s+i\s+)?(?:open|find)\s+(?:the\s+)?menu\b/i,
  /\bopen\s+(?:the\s+)?menu\b/i,
  /\u83dc\u5355(?:\u5728\u54ea|\u4ece\u54ea\u5f00|\u600e\u4e48\u5f00|\u5728\u54ea\u91cc)?[\uFF1F?\u3002.!\uFF01]*$/,
  /(?:\u5728\u54ea|\u4ece\u54ea|\u54ea\u91cc).{0,4}\u83dc\u5355/,
  /\u30e1\u30cb\u30e5\u30fc(?:\u306f\u3069\u3053|\u3069\u3053|\u306e\u958b\u304d\u65b9)?/,
  // JA feature / help questions (5173 #29 JA residual): answer with the menu explanation.
  /^(?:\u3053\u3053\u3067\u306f|\u3053\u3053\u3067|\u3053\u306e\u30a2\u30d7\u30ea\u3067|Samatia\u3067)?(?:\u4f55|\u306a\u306b)\u304c\u3067\u304d\u308b(?:\u306e|\u3093\u3067\u3059\u304b|\u306e\u3067\u3059\u304b|\u3067\u3059\u304b|\u3093\u3060\u308d\u3046|\u304b\u306a)?[\uff1f?\uff01!\u3002\.]*$/,
  /^(?:\u3069\u3093\u306a)?(?:\u6a5f\u80fd|\u3067\u304d\u308b\u3053\u3068)(?:\u306f|\u304c)?(?:\u3042\u308b|\u3042\u308a\u307e\u3059|\u3042\u308b\u306e|\u3042\u308a\u307e\u3059\u304b|\u4f55|\u306a\u306b)?(?:\u306e|\u3067\u3059\u304b)?[\uff1f?\uff01!\u3002\.]*$/,
  /^(?:\u4f7f\u3044\u65b9|\u30d8\u30eb\u30d7)(?:\u3092|\u306f)?(?:\u6559\u3048\u3066|\u77e5\u308a\u305f\u3044|\u3069\u3053)?(?:\u304f\u3060\u3055\u3044)?[\uff1f?\uff01!\u3002\.]*$/,
  /^\u30e1\u30cb\u30e5\u30fc(?:\u3092|\u306b\u3064\u3044\u3066)?(?:\u6559\u3048\u3066|\u898b\u305b\u3066|\u77e5\u308a\u305f\u3044|\u6848\u5185\u3057\u3066)(?:\u304f\u3060\u3055\u3044)?[\uff1f?\uff01!\u3002\.]*$/
]);

const MENU_EXCLUDE_RES = Object.freeze([
  /reminder\s+menu/i,
  /community\s+menu/i,
  /membership\s+menu/i,
  /wallpaper/i,
  /\u58c1\u7eb8\u83dc\u5355/,
  /\u63d0\u9192.*\u83dc\u5355/,
  /\u4f1a\u5458.*\u83dc\u5355/
]);

/**
 * @param {string} text
 * @returns {boolean}
 */
export function isConfideMenuLocationAsk(text) {
  const raw = normalizeConfideIntentText(text).replace(/\s+/g, ' ').trim();
  if (!raw) return false;
  const compact = raw.replace(/\s+/g, '');
  if (MENU_EXCLUDE_RES.some((re) => re.test(raw) || re.test(compact))) {
    return false;
  }
  return MENU_ASK_RES.some((re) => re.test(raw) || re.test(compact));
}

/**
 * @param {{ route?: string | null, text?: string }} [opts]
 * @returns {boolean}
 */
export function shouldHandleConfideMenuLocation({ route = null, text = '' } = {}) {
  if (route !== CONFIDE_ROUTE.FALLBACK) return false;
  return isConfideMenuLocationAsk(text);
}

/**
 * @param {(key: string) => string} tFn
 * @returns {string}
 */
export function formatConfideMenuLocationReply(tFn) {
  const overlay = overlayConfideTemplateTextForKey(CONFIDE_MENU_LOCATION_REPLY_KEY);
  if (overlay) return overlay;
  const t = typeof tFn === 'function' ? tFn : (key) => key;
  return t(CONFIDE_MENU_LOCATION_REPLY_KEY);
}
