/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T149-K2 — Apple Shortcuts presets, strict samatia:// validator, and one-click copy text.
 *
 * Pure functions only: no UI imports, no storage, no network, no timers.
 * Every URL is checked against the T149-K1 contract in ./practiceDeepLinkParse.js
 * (hosts practice|app, start=sit|breath|micro|breathing|grounding|ritual|confide,
 * built-in and safe custom ritual ids). There is no quiet-wisdom route in that
 * contract, so the "today's quiet wisdom" idea maps to the Morning Arrival ritual.
 */

import {
  PRACTICE_DEEP_LINK_ALLOWED_HOSTS,
  PRACTICE_DEEP_LINK_BREATH_MINUTES,
  PRACTICE_DEEP_LINK_BREATHING_DEFAULT_MINUTES,
  PRACTICE_DEEP_LINK_MAX_LENGTH,
  PRACTICE_DEEP_LINK_MINUTES_MAX,
  PRACTICE_DEEP_LINK_MINUTES_MIN,
  PRACTICE_DEEP_LINK_SIT_MINUTES,
  PRACTICE_DEEP_LINK_START_WHITELIST,
  isPracticeDeepLinkBuiltinRitualId,
  isSafePracticeDeepLinkCustomRitualId,
  parsePracticeDeepLink
} from '../practiceDeepLinkParse.js';
import slice from '../../locales/slices/apple-shortcuts-presets.json' with { type: 'json' };

export const APPLE_SHORTCUTS_PRESET_LOCALES = Object.freeze(['en', 'ja', 'zh']);
export const APPLE_SHORTCUTS_PRESET_DEFAULT_LOCALE = 'en';
export const APPLE_SHORTCUTS_PRESET_SCHEME = 'samatia';
export const APPLE_SHORTCUTS_PRESET_DEFAULT_HOST = 'practice';

const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;
const STRICT_URL_RE = /^samatia:\/\/([a-z]+)(\/?)(?:\?([^#]*))?$/;
const PLAIN_QUERY_RE = /^[A-Za-z0-9=&_-]*$/;
const KNOWN_PARAMS = new Set(['start', 'minutes', 'min', 'id']);

/** @type {ReadonlyArray<Readonly<{ id: string, url: string, route: string, keyBase: string }>>} */
const PRESET_DEFS = Object.freeze([
  Object.freeze({
    id: 'morning-sit-5',
    url: 'samatia://practice?start=sit&minutes=5',
    route: 'sit',
    keyBase: 'APPLE_SHORTCUTS_PRESET_MORNING_SIT'
  }),
  Object.freeze({
    id: 'deep-work-breathing-1',
    url: 'samatia://practice?start=breathing&minutes=1',
    route: 'breathing',
    keyBase: 'APPLE_SHORTCUTS_PRESET_DEEP_WORK_BREATHING'
  }),
  Object.freeze({
    id: 'evening-grounding',
    url: 'samatia://practice?start=grounding',
    route: 'grounding',
    keyBase: 'APPLE_SHORTCUTS_PRESET_EVENING_GROUNDING'
  }),
  Object.freeze({
    id: 'evening-unwind',
    url: 'samatia://practice?start=ritual&id=evening-unwind',
    route: 'ritual',
    keyBase: 'APPLE_SHORTCUTS_PRESET_EVENING_UNWIND'
  }),
  Object.freeze({
    id: 'morning-arrival',
    url: 'samatia://practice?start=ritual&id=morning-arrival',
    route: 'ritual',
    keyBase: 'APPLE_SHORTCUTS_PRESET_MORNING_ARRIVAL'
  })
]);

/**
 * @param {unknown} locale
 * @returns {'en' | 'ja' | 'zh'}
 */
export function normalizeAppleShortcutsPresetLocale(locale) {
  if (typeof locale !== 'string') return APPLE_SHORTCUTS_PRESET_DEFAULT_LOCALE;
  const base = locale.trim().toLowerCase().split(/[-_]/)[0];
  return APPLE_SHORTCUTS_PRESET_LOCALES.includes(base)
    ? /** @type {'en' | 'ja' | 'zh'} */ (base)
    : APPLE_SHORTCUTS_PRESET_DEFAULT_LOCALE;
}

/**
 * @param {'en' | 'ja' | 'zh'} locale
 * @param {string} key
 */
function text(locale, key) {
  const table = slice[locale] || slice.en;
  const value = table[key] ?? slice.en[key];
  return typeof value === 'string' ? value : '';
}

function localeFromOptions(options) {
  if (typeof options === 'string') return normalizeAppleShortcutsPresetLocale(options);
  if (options && typeof options === 'object') {
    return normalizeAppleShortcutsPresetLocale(/** @type {{ locale?: unknown }} */ (options).locale);
  }
  return APPLE_SHORTCUTS_PRESET_DEFAULT_LOCALE;
}

/**
 * Curated Apple Shortcuts presets with localized strings.
 *
 * @param {{ locale?: string } | string} [options]
 * @returns {ReadonlyArray<Readonly<Record<string, string>>>}
 */
export function getAppleShortcutsPresets(options) {
  const locale = localeFromOptions(options);
  return Object.freeze(
    PRESET_DEFS.map((def) =>
      Object.freeze({
        id: def.id,
        url: def.url,
        route: def.route,
        locale,
        titleKey: def.keyBase + '_TITLE',
        descriptionKey: def.keyBase + '_DESC',
        copySummaryKey: def.keyBase + '_COPY',
        title: text(locale, def.keyBase + '_TITLE'),
        description: text(locale, def.keyBase + '_DESC'),
        copySummary: text(locale, def.keyBase + '_COPY')
      })
    )
  );
}

function fail(reason) {
  return Object.freeze({ ok: false, reason });
}

/**
 * @param {string} raw
 * @returns {number | null}
 */
function strictPositiveInt(raw) {
  if (!/^[1-9]\d{0,3}$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) ? n : null;
}

function minutesInShortcutRange(n) {
  return n >= PRACTICE_DEEP_LINK_MINUTES_MIN && n <= PRACTICE_DEEP_LINK_MINUTES_MAX;
}

/**
 * Strict allowlist validator for Apple Shortcuts samatia:// links.
 * Never throws and never echoes the input.
 *
 * @param {unknown} url
 * @returns {Readonly<Record<string, unknown>>}
 */
export function validateAppleShortcutUrl(url) {
  try {
    if (typeof url !== 'string') return fail('not-a-string');
    if (url.length === 0) return fail('empty');
    if (url.length > PRACTICE_DEEP_LINK_MAX_LENGTH) return fail('too-long');
    if (CONTROL_CHAR_RE.test(url)) return fail('control-character');
    if (url !== url.trim() || /\s/.test(url)) return fail('whitespace');
    const match = STRICT_URL_RE.exec(url);
    if (!match) {
      if (!url.startsWith('samatia://')) return fail('unsupported-scheme');
      if (url.includes('#')) return fail('fragment');
      if (url.includes('@')) return fail('credentials');
      return fail('malformed-url');
    }
    const host = match[1];
    if (!PRACTICE_DEEP_LINK_ALLOWED_HOSTS.includes(host)) return fail('foreign-host');
    const query = match[3] ?? '';
    if (!query) return fail('missing-start');
    if (!PLAIN_QUERY_RE.test(query)) return fail('encoded-or-unsafe-character');

    /** @type {Map<string, string>} */
    const params = new Map();
    for (const part of query.split('&')) {
      if (!part) return fail('empty-parameter');
      const eq = part.indexOf('=');
      if (eq <= 0) return fail('malformed-parameter');
      const key = part.slice(0, eq);
      const value = part.slice(eq + 1);
      if (!KNOWN_PARAMS.has(key)) return fail('unknown-parameter');
      if (params.has(key)) return fail('duplicate-parameter');
      if (!value) return fail('empty-parameter-value');
      params.set(key, value);
    }

    const start = params.get('start');
    if (start == null) return fail('missing-start');
    if (!PRACTICE_DEEP_LINK_START_WHITELIST.has(/** @type {any} */ (start))) {
      return fail('unknown-route');
    }
    const hasMinutes = params.has('minutes');
    const hasMin = params.has('min');
    const hasId = params.has('id');

    /** @type {Record<string, unknown>} */
    const result = { ok: true, url, route: start, host };

    if (start === 'grounding' || start === 'confide') {
      if (params.size !== 1) return fail('unexpected-parameter');
    } else if (start === 'ritual') {
      if (!hasId) return fail('missing-ritual-id');
      if (hasMinutes || hasMin) return fail('unexpected-parameter');
      const id = /** @type {string} */ (params.get('id'));
      const builtin = id.toLowerCase();
      if (isPracticeDeepLinkBuiltinRitualId(builtin) && builtin === id) {
        result.ritualId = id;
        result.isCustomRitual = false;
      } else if (isSafePracticeDeepLinkCustomRitualId(id) && !isPracticeDeepLinkBuiltinRitualId(builtin)) {
        result.ritualId = id;
        result.isCustomRitual = true;
      } else {
        return fail('invalid-ritual-id');
      }
    } else {
      if (hasId) return fail('unexpected-parameter');
      if (hasMinutes && hasMin) return fail('duplicate-duration');
      if (start === 'breathing') {
        const raw = hasMinutes ? params.get('minutes') : hasMin ? params.get('min') : null;
        if (raw == null) {
          result.minutes = PRACTICE_DEEP_LINK_BREATHING_DEFAULT_MINUTES;
        } else {
          const n = strictPositiveInt(raw);
          if (n == null || !minutesInShortcutRange(n)) return fail('invalid-duration');
          result.minutes = n;
        }
      } else if (start === 'sit') {
        if (hasMinutes) {
          const n = strictPositiveInt(/** @type {string} */ (params.get('minutes')));
          if (n == null || !minutesInShortcutRange(n)) return fail('invalid-duration');
          result.minutes = n;
        } else if (hasMin) {
          const n = strictPositiveInt(/** @type {string} */ (params.get('min')));
          if (n == null || !PRACTICE_DEEP_LINK_SIT_MINUTES.includes(n)) return fail('invalid-duration');
          result.minutes = n;
        } else {
          return fail('missing-duration');
        }
      } else {
        // Legacy breath | micro use min= only.
        if (!hasMin || hasMinutes) return fail('missing-duration');
        const n = strictPositiveInt(/** @type {string} */ (params.get('min')));
        const allowed = start === 'breath' ? PRACTICE_DEEP_LINK_BREATH_MINUTES : PRACTICE_DEEP_LINK_SIT_MINUTES;
        if (n == null || !allowed.includes(n)) return fail('invalid-duration');
        result.minutes = n;
      }
    }

    // Cross-check with the real T149-K1 parser; the strict result must agree.
    const intent = parsePracticeDeepLink(url);
    if (!intent || intent.start !== start) return fail('rejected-by-deeplink-contract');
    if ('minutes' in result && /** @type {any} */ (intent).minutes !== result.minutes) {
      return fail('rejected-by-deeplink-contract');
    }
    if (start === 'ritual' && /** @type {any} */ (intent).ritualId !== result.ritualId) {
      return fail('rejected-by-deeplink-contract');
    }
    return Object.freeze(result);
  } catch {
    return fail('invalid-input');
  }
}

/**
 * Build a samatia://practice URL from structured params.
 * Accepts { start, minutes?, id? | ritualId?, host? } or a preset id string.
 * Invalid input returns { ok: false, reason } and never throws.
 *
 * @param {unknown} spec
 * @returns {Readonly<Record<string, unknown>>}
 */
export function buildAppleShortcutUrl(spec) {
  try {
    if (typeof spec === 'string') {
      const preset = PRESET_DEFS.find((def) => def.id === spec);
      if (preset) return validateAppleShortcutUrl(preset.url);
      if (spec.startsWith('samatia://')) return validateAppleShortcutUrl(spec);
      return fail('unknown-preset');
    }
    if (!spec || typeof spec !== 'object' || Array.isArray(spec)) return fail('invalid-spec');
    const s = /** @type {Record<string, unknown>} */ (spec);
    if (typeof s.preset === 'string') {
      const preset = PRESET_DEFS.find((def) => def.id === s.preset);
      return preset ? validateAppleShortcutUrl(preset.url) : fail('unknown-preset');
    }
    const host = s.host == null ? APPLE_SHORTCUTS_PRESET_DEFAULT_HOST : s.host;
    if (typeof host !== 'string' || !PRACTICE_DEEP_LINK_ALLOWED_HOSTS.includes(host)) {
      return fail('foreign-host');
    }
    const start = s.start;
    if (typeof start !== 'string') return fail('missing-start');
    if (CONTROL_CHAR_RE.test(start)) return fail('control-character');
    if (!PRACTICE_DEEP_LINK_START_WHITELIST.has(/** @type {any} */ (start))) return fail('unknown-route');

    let url = 'samatia://' + host + '?start=' + start;
    if (start === 'sit' || start === 'breathing' || start === 'breath' || start === 'micro') {
      const minutes = s.minutes;
      if (minutes != null) {
        if (typeof minutes !== 'number' || !Number.isSafeInteger(minutes)) return fail('invalid-duration');
        if (start === 'breath' || start === 'micro') {
          url += '&min=' + String(minutes);
        } else {
          url += '&minutes=' + String(minutes);
        }
      } else if (start === 'sit' || start === 'breath' || start === 'micro') {
        return fail('missing-duration');
      }
      if (s.id != null || s.ritualId != null) return fail('unexpected-parameter');
    } else if (start === 'ritual') {
      const id = s.id ?? s.ritualId;
      if (typeof id !== 'string' || !id) return fail('missing-ritual-id');
      if (CONTROL_CHAR_RE.test(id)) return fail('control-character');
      if (s.minutes != null) return fail('unexpected-parameter');
      url += '&id=' + id;
    } else if (s.minutes != null || s.id != null || s.ritualId != null) {
      return fail('unexpected-parameter');
    }
    return validateAppleShortcutUrl(url);
  } catch {
    return fail('invalid-spec');
  }
}

/**
 * Localized one-click copy text: summary line with the URL, then a short
 * setup note for the macOS Shortcuts "Open URLs" action.
 * Invalid input returns the gentle localized fallback text.
 *
 * @param {unknown} presetOrUrl preset object, preset id, or samatia:// URL
 * @param {{ locale?: string } | string} [options]
 * @returns {string}
 */
export function formatAppleShortcutCopyText(presetOrUrl, options) {
  let locale = localeFromOptions(options);
  try {
    let url = null;
    let summary = null;
    if (typeof presetOrUrl === 'string') {
      const preset = PRESET_DEFS.find((def) => def.id === presetOrUrl);
      if (preset) {
        url = preset.url;
        summary = text(locale, preset.keyBase + '_COPY');
      } else {
        url = presetOrUrl;
      }
    } else if (presetOrUrl && typeof presetOrUrl === 'object') {
      const p = /** @type {Record<string, unknown>} */ (presetOrUrl);
      if (typeof p.url === 'string') url = p.url;
      if (options == null && typeof p.locale === 'string') {
        locale = normalizeAppleShortcutsPresetLocale(p.locale);
      }
      const def = typeof p.id === 'string' ? PRESET_DEFS.find((d) => d.id === p.id) : null;
      if (def && def.url === url) summary = text(locale, def.keyBase + '_COPY');
    }
    const checked = validateAppleShortcutUrl(url);
    if (!checked.ok) return text(locale, 'APPLE_SHORTCUTS_PRESET_COPY_FALLBACK');
    const line = summary || String(checked.url);
    return line + '\n' + text(locale, 'APPLE_SHORTCUTS_PRESET_COPY_SETUP_NOTE');
  } catch {
    return text(locale, 'APPLE_SHORTCUTS_PRESET_COPY_FALLBACK');
  }
}
