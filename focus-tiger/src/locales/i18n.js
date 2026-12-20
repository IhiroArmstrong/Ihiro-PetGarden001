/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 多语言文案骨架（EMOTION_BIBLE.md 第七部分）。
 *
 * 业务逻辑只引用标识符（如 MINDFUL_FOCUS_MILESTONE_1），
 * 禁止把面向用户的句子硬编码在触发逻辑里。
 *
 * Picker policy: only `ready` locales (see localeRegistry.js / COVERAGE_GAP_AUDIT §9.6).
 */

import zh from './zh.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import ja from './ja.json' with { type: 'json' };
import { LOCALE_SLICES } from './localeSliceModules.js';
import { mergeLocalePack } from './mergeLocaleSlices.js';
import { overlayUiCopySliceText } from '../core/uiCopySliceOverlayState.js';
import {
  DEFAULT_LOCALE,
  isReadyLocale
} from './localeRegistry.js';
import {
  readLocalePreference,
  writeLocalePreference
} from './localePreference.js';

const mergedPack = mergeLocalePack({ en, zh, ja }, LOCALE_SLICES);
if (mergedPack.errors.length > 0) {
  throw new Error(`[i18n] ${mergedPack.errors.join('\n')}`);
}

/** @type {Record<string, Record<string, string>>} */
const DICTIONARIES = mergedPack.dictionaries;
const enDict = DICTIONARIES.en;

/** @type {import('./localeRegistry.js').LocaleId} */
let currentLocale = DEFAULT_LOCALE;

/** @type {Set<(locale: import('./localeRegistry.js').LocaleId) => void>} */
const localeListeners = new Set();

/**
 * Keep <html lang> in sync with the product locale (scheme A · JA typography).
 * @param {string} locale
 * @param {Document | null | undefined} [doc]
 * @returns {boolean} true when lang was written
 */
export function syncDocumentDocumentElementLang(
  locale,
  doc = globalThis.document
) {
  const root = doc?.documentElement;
  if (!root || typeof locale !== 'string' || !locale) return false;
  try {
    root.lang = locale;
    return true;
  } catch {
    return false;
  }
}

/** 轮换文案池：场景键 → 具体条目标识符列表 */
export const COPY_POOLS = Object.freeze({
  MINDFUL_FOCUS_MILESTONE: [
    'MINDFUL_FOCUS_MILESTONE_1',
    'MINDFUL_FOCUS_MILESTONE_2',
    'MINDFUL_FOCUS_MILESTONE_3',
    'MINDFUL_FOCUS_MILESTONE_4'
  ],
  STRETCH_REMINDER: [
    'STRETCH_REMINDER_1',
    'STRETCH_REMINDER_2',
    'STRETCH_REMINDER_3'
  ],
  REFOCUS_ACKNOWLEDGE: [
    'REFOCUS_ACKNOWLEDGE_1',
    'REFOCUS_ACKNOWLEDGE_2',
    'REFOCUS_ACKNOWLEDGE_3'
  ],
  ACTIVE_RECOVER: [
    'ACTIVE_RECOVER_1',
    'ACTIVE_RECOVER_2',
    'ACTIVE_RECOVER_3'
  ],
  FLOWER_BLOW_WELCOME: [
    'FLOWER_BLOW_WELCOME_1',
    'FLOWER_BLOW_WELCOME_2',
    'FLOWER_BLOW_WELCOME_3'
  ],
  ACROSS_TOOLS_IDLE: ['ACROSS_TOOLS_IDLE_1', 'ACROSS_TOOLS_IDLE_2'],
  /** Growth ③ · quiet line of the day (deterministic by localDate; en+ja product). */
  DAILY_ZEN_QUOTE: [
    'DAILY_ZEN_QUOTE_1',
    'DAILY_ZEN_QUOTE_2',
    'DAILY_ZEN_QUOTE_3',
    'DAILY_ZEN_QUOTE_4',
    'DAILY_ZEN_QUOTE_5',
    'DAILY_ZEN_QUOTE_6',
    'DAILY_ZEN_QUOTE_7'
  ],
  /**
   * Quiet Line insight-spark seed (Phase 1 · mixed with DAILY_ZEN_QUOTE).
   * Keys 1–14 are production; 15–22 = QL-C01–C08 observation expansion (overlay schema 2).
   */
  DAILY_ZEN_QUOTE_INSIGHT: [
    'DAILY_ZEN_QUOTE_INSIGHT_1',
    'DAILY_ZEN_QUOTE_INSIGHT_2',
    'DAILY_ZEN_QUOTE_INSIGHT_3',
    'DAILY_ZEN_QUOTE_INSIGHT_4',
    'DAILY_ZEN_QUOTE_INSIGHT_5',
    'DAILY_ZEN_QUOTE_INSIGHT_6',
    'DAILY_ZEN_QUOTE_INSIGHT_7',
    'DAILY_ZEN_QUOTE_INSIGHT_8',
    'DAILY_ZEN_QUOTE_INSIGHT_9',
    'DAILY_ZEN_QUOTE_INSIGHT_10',
    'DAILY_ZEN_QUOTE_INSIGHT_11',
    'DAILY_ZEN_QUOTE_INSIGHT_12',
    'DAILY_ZEN_QUOTE_INSIGHT_13',
    'DAILY_ZEN_QUOTE_INSIGHT_14',
    'DAILY_ZEN_QUOTE_INSIGHT_15',
    'DAILY_ZEN_QUOTE_INSIGHT_16',
    'DAILY_ZEN_QUOTE_INSIGHT_17',
    'DAILY_ZEN_QUOTE_INSIGHT_18',
    'DAILY_ZEN_QUOTE_INSIGHT_19',
    'DAILY_ZEN_QUOTE_INSIGHT_20',
    'DAILY_ZEN_QUOTE_INSIGHT_21',
    'DAILY_ZEN_QUOTE_INSIGHT_22'
  ],
  /** Mid-session awareness card (repeatable; not Moment Whisper). */
  FOCUS_AWARENESS: [
    'FOCUS_AWARENESS_1',
    'FOCUS_AWARENESS_2',
    'FOCUS_AWARENESS_3'
  ],
  /** Ritual Recipe · Deep work focus prompts (A1c). */
  RITUAL_RECIPE_FOCUS_DEEP_HOLD: [
    'RITUAL_RECIPE_FOCUS_DEEP_HOLD_1',
    'RITUAL_RECIPE_FOCUS_DEEP_HOLD_2',
    'RITUAL_RECIPE_FOCUS_DEEP_HOLD_3'
  ]
});

/**
 * Apply stored preference once at boot (before UI mounts).
 * @param {Storage | null | undefined} [storage]
 * @returns {import('./localeRegistry.js').LocaleId}
 */
function getSafeLocalStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function bootLocaleFromPreference(storage) {
  const resolvedStorage =
    storage === undefined ? getSafeLocalStorage() : storage;
  const preferred = readLocalePreference(resolvedStorage);
  currentLocale = preferred;
  syncDocumentDocumentElementLang(currentLocale);
  return currentLocale;
}

/**
 * @param {string} locale
 * @param {{ persist?: boolean, storage?: Storage | null }} [opts]
 */
export function setLocale(locale, opts = {}) {
  const safeOpts = opts && typeof opts === 'object' ? opts : {};
  const persist = safeOpts.persist !== false;
  const storage =
    safeOpts.storage === undefined ? getSafeLocalStorage() : safeOpts.storage;

  if (!isReadyLocale(locale) || !Object.hasOwn(DICTIONARIES, locale)) {
    console.warn(`[i18n] 未知或未就绪语言 "${locale}"，保持 ${currentLocale}`);
    return;
  }
  if (currentLocale === locale) {
    if (persist) writeLocalePreference(locale, storage);
    syncDocumentDocumentElementLang(currentLocale);
    return;
  }
  currentLocale = /** @type {import('./localeRegistry.js').LocaleId} */ (locale);
  if (persist) writeLocalePreference(currentLocale, storage);
  syncDocumentDocumentElementLang(currentLocale);
  for (const fn of [...localeListeners]) {
    try {
      fn(currentLocale);
    } catch (err) {
      console.error('[i18n] locale listener error:', err);
    }
  }
}

/**
 * @param {(locale: import('./localeRegistry.js').LocaleId) => void} fn
 * @returns {() => void}
 */
export function onLocaleChange(fn) {
  if (typeof fn !== 'function') return () => {};
  localeListeners.add(fn);
  return () => localeListeners.delete(fn);
}

/** @returns {import('./localeRegistry.js').LocaleId} */
export function getLocale() {
  return currentLocale;
}

/**
 * @param {string} key
 * @returns {string}
 */
export function t(key) {
  if (typeof key !== 'string') return '';
  const remote = overlayUiCopySliceText(key, currentLocale);
  if (remote) return remote;
  const dict = Object.hasOwn(DICTIONARIES, currentLocale)
    ? DICTIONARIES[currentLocale]
    : null;
  if (dict && Object.hasOwn(dict, key) && typeof dict[key] === 'string' && dict[key]) {
    return dict[key];
  }
  if (
    currentLocale !== 'en' &&
    Object.hasOwn(enDict, key) &&
    typeof enDict[key] === 'string' &&
    enDict[key]
  ) {
    return enDict[key];
  }
  console.warn(`[i18n] 缺少文案键 "${key}"（locale=${currentLocale}）`);
  return key;
}

/**
 * Look up a key in an explicit locale (bilingual stacks / Lab previews).
 * @param {string} locale
 * @param {string} key
 * @returns {string}
 */
export function tInLocale(locale, key) {
  if (typeof key !== 'string') return '';
  const dict =
    typeof locale === 'string' && Object.hasOwn(DICTIONARIES, locale)
      ? DICTIONARIES[locale]
      : null;
  const remote = overlayUiCopySliceText(key, locale);
  if (remote) return remote;
  if (dict && Object.hasOwn(dict, key) && typeof dict[key] === 'string' && dict[key]) {
    return dict[key];
  }
  if (
    locale !== 'en' &&
    Object.hasOwn(enDict, key) &&
    typeof enDict[key] === 'string' &&
    enDict[key]
  ) {
    return enDict[key];
  }
  console.warn(`[i18n] 缺少文案键 "${key}"（locale=${locale}）`);
  return key;
}

/**
 * @param {keyof typeof COPY_POOLS} poolKey
 * @returns {string}
 */
export function tPool(poolKey) {
  const keys =
    typeof poolKey === 'string' && Object.hasOwn(COPY_POOLS, poolKey)
      ? COPY_POOLS[poolKey]
      : null;
  if (!Array.isArray(keys) || keys.length === 0) {
    console.warn(`[i18n] 空文案池 "${poolKey}"`);
    return typeof poolKey === 'string' ? poolKey : '';
  }
  const pick = keys[Math.floor(Math.random() * keys.length)];
  return t(pick);
}

/**
 * Dictionary key sets for parity tests (ready locales with loaded dicts only).
 * @returns {Record<string, string[]>}
 */
export function listLoadedDictionaryKeys() {
  /** @type {Record<string, string[]>} */
  const out = {};
  for (const [id, dict] of Object.entries(DICTIONARIES)) {
    out[id] = Object.keys(dict).sort();
  }
  return out;
}

/**
 * Merged dictionaries (base JSON plus slices). Read-only for tests.
 * @returns {Record<string, Record<string, string>>}
 */
export function listLoadedDictionaries() {
  return DICTIONARIES;
}
