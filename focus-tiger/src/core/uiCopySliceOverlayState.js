/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Read-only remote copy-slice overlay state (first-release remote layer, PR 3).
 *
 * Holds the validated cloud override for an explicit allowlist of UI copy keys
 * from four locale slices (Why Samatia deck, home idle greeting, return-after-gap
 * / home Yin greeting tiers, Confide fixed rule replies). i18n `t()` /
 * `tInLocale()` consult this module; when nothing is loaded every lookup returns
 * null and the bundled dictionaries are used unchanged.
 *
 * Safety / crisis copy is hard-isolated: keys matching the safety pattern are
 * never allowlisted and are rejected again at lookup time.
 *
 * This module intentionally imports nothing, so i18n.js can depend on it
 * without creating an import cycle through tasteLayerOverlay.js.
 */

import whySamatiaDeck from '../locales/slices/why-samatia-deck.json' with { type: 'json' };
import homeIdleGreeting from '../locales/slices/home-idle-greeting.json' with { type: 'json' };
import returnAfterGapWelcome from '../locales/slices/return-after-gap-welcome.json' with { type: 'json' };
import confideFixedRuleReplies from '../locales/slices/confide-fixed-rule-replies.json' with { type: 'json' };

export const UI_COPY_SLICES_OVERLAY_SCHEMA_VERSION = 1;

/** Slice id → bundled slice JSON (en / zh / ja). */
export const UI_COPY_SLICE_SOURCES = Object.freeze({
  'why-samatia-deck': whySamatiaDeck,
  'home-idle-greeting': homeIdleGreeting,
  'return-after-gap-welcome': returnAfterGapWelcome,
  'confide-fixed-rule-replies': confideFixedRuleReplies
});

export const UI_COPY_SLICE_LOCALES = Object.freeze(['en', 'zh', 'ja']);

/** Hard isolation: any key that looks like safety / crisis copy is never remote. */
const SAFETY_KEY_RE = /safety|crisis|helpline|suicid|emergency|hotline/i;

/** @param {unknown} key */
export function isUiCopySliceSafetyKey(key) {
  return typeof key === 'string' && SAFETY_KEY_RE.test(key);
}

/** @type {Record<string, ReadonlyArray<string>>} */
const keysBySlice = {};
for (const [sliceId, pack] of Object.entries(UI_COPY_SLICE_SOURCES)) {
  const keys = Object.keys(pack?.en || {}).filter((k) => !isUiCopySliceSafetyKey(k));
  keysBySlice[sliceId] = Object.freeze(keys);
}
export const UI_COPY_SLICE_KEYS_BY_SLICE = Object.freeze(keysBySlice);

export const UI_COPY_SLICE_ALLOWLIST = Object.freeze(
  Object.values(UI_COPY_SLICE_KEYS_BY_SLICE).flat()
);
const ALLOWLIST_SET = new Set(UI_COPY_SLICE_ALLOWLIST);

/**
 * The home Yin greeting banner always renders RETURN_AFTER_GAP_WELCOME, whose
 * dictionary value is rewritten to the chosen tier's copy. Overlay lookup for
 * that message key therefore follows the tier copy key last applied.
 */
export const HOME_YIN_GREETING_MESSAGE_KEY = 'RETURN_AFTER_GAP_WELCOME';

/** @param {unknown} key */
export function isUiCopySliceAllowedKey(key) {
  return (
    typeof key === 'string' &&
    ALLOWLIST_SET.has(key) &&
    !isUiCopySliceSafetyKey(key)
  );
}

/**
 * Local bundled text for an allowlisted key (null when not allowlisted).
 * @param {string} locale
 * @param {string} key
 * @returns {string | null}
 */
export function localUiCopySliceText(locale, key) {
  if (!isUiCopySliceAllowedKey(key)) return null;
  for (const pack of Object.values(UI_COPY_SLICE_SOURCES)) {
    const text = pack?.[locale]?.[key];
    if (typeof text === 'string') return text;
  }
  return null;
}

/** @param {unknown} raw @returns {'en' | 'zh' | 'ja'} */
export function uiCopySliceLocale(raw) {
  if (raw === 'ja') return 'ja';
  if (raw === 'zh') return 'zh';
  return 'en';
}

/**
 * @typedef {{
 *   locale: 'en' | 'zh' | 'ja',
 *   entries: Readonly<Record<string, string>>
 * }} UiCopySlicesOverlay
 */

/** @type {UiCopySlicesOverlay | null} */
let uiCopySlicesOverlay = null;
let uiCopySlicesCloudOk = false;
/** @type {string | null} */
let activeHomeYinGreetingCopyKey = null;

/**
 * Parse a /api/ui-copy-slices response. Unknown schema → null (keep local).
 * Entries that are not allowlisted, are safety keys, or are malformed are
 * dropped individually; the rest still apply.
 * @param {unknown} body
 * @param {string} [expectedLocale]
 * @returns {UiCopySlicesOverlay | null}
 */
export function parseUiCopySlicesOverlay(body, expectedLocale) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const o = /** @type {Record<string, unknown>} */ (body);
  if (o.schemaVersion !== UI_COPY_SLICES_OVERLAY_SCHEMA_VERSION) return null;
  if (typeof o.locale !== 'string') return null;
  const have = uiCopySliceLocale(o.locale.trim());
  if (expectedLocale && have !== uiCopySliceLocale(expectedLocale)) return null;
  const raw = o.entries;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  /** @type {Record<string, string>} */
  const entries = {};
  for (const [key, text] of Object.entries(/** @type {Record<string, unknown>} */ (raw))) {
    if (!isUiCopySliceAllowedKey(key)) continue;
    if (typeof text !== 'string' || !text.trim()) continue;
    if (text.length > 600) continue;
    entries[key] = text.trim();
  }
  return { locale: have, entries: Object.freeze(entries) };
}

/** @param {UiCopySlicesOverlay | null} next */
export function setUiCopySlicesOverlay(next) {
  uiCopySlicesOverlay = next;
}
export function getUiCopySlicesOverlay() {
  return uiCopySlicesOverlay;
}
export function markUiCopySlicesCloudOk() {
  uiCopySlicesCloudOk = true;
}
export function isUiCopySlicesCloudConfirmed() {
  return uiCopySlicesCloudOk || Boolean(uiCopySlicesOverlay);
}

/** @param {unknown} copyKey */
export function noteActiveHomeYinGreetingCopyKey(copyKey) {
  activeHomeYinGreetingCopyKey =
    typeof copyKey === 'string' && isUiCopySliceAllowedKey(copyKey) ? copyKey : null;
}
export function getActiveHomeYinGreetingCopyKey() {
  return activeHomeYinGreetingCopyKey;
}

export function resetUiCopySlicesOverlayForTests() {
  uiCopySlicesOverlay = null;
  uiCopySlicesCloudOk = false;
  activeHomeYinGreetingCopyKey = null;
}

/**
 * Remote override text for a key in a locale, or null to use the bundled copy.
 * @param {unknown} key
 * @param {string} locale
 * @returns {string | null}
 */
export function overlayUiCopySliceText(key, locale) {
  if (!uiCopySlicesOverlay || typeof key !== 'string') return null;
  if (uiCopySlicesOverlay.locale !== uiCopySliceLocale(locale)) return null;
  let lookupKey = key;
  if (key === HOME_YIN_GREETING_MESSAGE_KEY && activeHomeYinGreetingCopyKey) {
    lookupKey = activeHomeYinGreetingCopyKey;
  }
  if (!isUiCopySliceAllowedKey(lookupKey)) return null;
  const text = uiCopySlicesOverlay.entries[lookupKey];
  return typeof text === 'string' && text ? text : null;
}
