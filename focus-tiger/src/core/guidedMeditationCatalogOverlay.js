/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Guided Meditation catalog — read-only remote overlay (first release).
 *
 * Built-in catalogs stay the offline SSOT:
 *   - script lessons: guidedMeditationScriptCatalog.js (the live Guided Meditation UI)
 *   - media lessons:  guidedMeditationLessons.js (R2 delivery metadata)
 *
 * The cloud endpoint `POST /api/guided-meditation-catalog` returns a full catalog
 * snapshot (freeze copy of the built-in catalogs, optionally edited in
 * TASTE_LAYER_KV). The client turns that snapshot into *patches* of built-in
 * lessons, matched by id:
 *   - `enabled: false` hides a built-in lesson;
 *   - array position (or explicit `order`) re-sorts lessons;
 *   - `nominalMinutes` / `durationSec` adjust listed durations;
 *   - `titles` / `blurbs` (`{ en, zh?, ja? }`) override displayed copy.
 * Unknown ids, script steps / sentences, and media URLs / hashes are never taken
 * from remote, so playback and media integrity can never break. Malformed
 * entries are dropped; if nothing usable remains the built-in catalog is used.
 */

import {
  GUIDED_MEDITATION_LESSONS,
  GUIDED_MEDITATION_MEDIA_HOST
} from './guidedMeditationLessons.js';
import { GUIDED_MEDITATION_SCRIPT_LESSONS } from './guidedMeditationScriptCatalog.js';

export const GUIDED_MEDITATION_CATALOG_SCHEMA_VERSION = 1;

/** Persisted remote snapshot (normalized patches). Registered in localStateKeys.js. */
export const GUIDED_MEDITATION_CATALOG_STORAGE_KEY =
  'focus-tiger.guided-meditation-catalog.v1';

export const GUIDED_MEDITATION_CATALOG_LOCALES = Object.freeze(['en', 'zh', 'ja']);

const MAX_ENTRIES = 50;
const MAX_TEXT_LEN = 300;
const MAX_ORDER = 1000;
const MAX_MINUTES = 240;
const MAX_DURATION_SEC = 4 * 60 * 60;
const ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

/**
 * @typedef {Partial<Record<'en' | 'zh' | 'ja', string>>} GuidedMeditationLocalizedText
 *
 * @typedef {object} GuidedMeditationCatalogPatch
 * @property {string} id
 * @property {boolean} [enabled]
 * @property {number} [order]
 * @property {number} [nominalMinutes]
 * @property {number} [durationSec]
 * @property {GuidedMeditationLocalizedText} [titles]
 * @property {GuidedMeditationLocalizedText} [blurbs]
 *
 * @typedef {object} GuidedMeditationCatalogOverlay
 * @property {1} schemaVersion
 * @property {GuidedMeditationCatalogPatch[]} [scriptLessons]
 * @property {GuidedMeditationCatalogPatch[]} [mediaLessons]
 */

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function builtInRows(section) {
  return section === 'media' ? GUIDED_MEDITATION_LESSONS : GUIDED_MEDITATION_SCRIPT_LESSONS;
}

/**
 * Media URL / key is accepted only if it resolves to the built-in R2 delivery
 * host over https. Returns the absolute https URL or null.
 * @param {unknown} value
 * @returns {string | null}
 */
export function normalizeGuidedMeditationMediaRef(value) {
  if (typeof value !== 'string') return null;
  const raw = value.trim();
  if (!raw || raw.length > 512 || /[\s<>"'`]/.test(raw)) return null;
  if (raw.includes('..')) return null;
  let absolute = raw;
  if (!/^https:\/\//i.test(raw)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith('//')) return null;
    const path = raw.replace(/^\/+/, '');
    if (!path) return null;
    absolute = `${GUIDED_MEDITATION_MEDIA_HOST}/${path}`;
  }
  try {
    const url = new URL(absolute);
    if (url.protocol !== 'https:') return null;
    if (url.username || url.password) return null;
    if (url.origin !== GUIDED_MEDITATION_MEDIA_HOST) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * @param {unknown} value
 * @returns {GuidedMeditationLocalizedText | null}
 */
function parseLocalizedText(value) {
  if (!isPlainObject(value)) return null;
  /** @type {Record<string, string>} */
  const out = {};
  for (const [locale, text] of Object.entries(value)) {
    if (!GUIDED_MEDITATION_CATALOG_LOCALES.includes(locale)) return null;
    if (typeof text !== 'string') return null;
    const trimmed = text.trim();
    if (!trimmed || trimmed.length > MAX_TEXT_LEN) return null;
    out[locale] = trimmed;
  }
  if (!out.en) return null;
  return Object.freeze(out);
}

function intInRange(value, min, max) {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

/**
 * Validate one remote catalog entry and reduce it to a patch of the built-in
 * lesson with the same id. Returns null for malformed / unknown entries.
 * @param {unknown} raw
 * @param {'script' | 'media'} section
 * @param {number} position
 * @returns {GuidedMeditationCatalogPatch | null}
 */
function parseEntry(raw, section, position, fullList = true) {
  // position == null → stored patch form: only an explicit order counts.
  const inferOrder = position != null;
  if (!isPlainObject(raw)) return null;
  const id = raw.id;
  if (typeof id !== 'string' || !ID_RE.test(id)) return null;
  const builtIn = builtInRows(section).find((row) => row.id === id);
  if (!builtIn) return null;

  if (raw.enabled !== undefined && typeof raw.enabled !== 'boolean') return null;
  if (raw.order !== undefined && !intInRange(raw.order, 0, MAX_ORDER)) return null;
  if (raw.nominalMinutes !== undefined && !intInRange(raw.nominalMinutes, 1, MAX_MINUTES)) {
    return null;
  }
  if (
    section === 'media' &&
    raw.durationSec !== undefined &&
    !intInRange(raw.durationSec, 1, MAX_DURATION_SEC)
  ) {
    return null;
  }
  if (section === 'script' && raw.delivery !== undefined && raw.delivery !== 'script') {
    return null;
  }
  if (section === 'media' && raw.kind !== undefined && raw.kind !== builtIn.kind) {
    return null;
  }
  if (raw.locales !== undefined) {
    if (
      !Array.isArray(raw.locales) ||
      raw.locales.length === 0 ||
      raw.locales.some((l) => typeof l !== 'string' || !/^[a-z]{2}(-[A-Za-z]{2,4})?$/.test(l))
    ) {
      return null;
    }
  }
  for (const field of ['titleKey', 'blurbKey']) {
    if (raw[field] !== undefined && (typeof raw[field] !== 'string' || !raw[field])) return null;
  }
  /** @type {Record<string, GuidedMeditationLocalizedText>} */
  const localized = {};
  for (const field of ['titles', 'blurbs']) {
    if (raw[field] !== undefined) {
      const text = parseLocalizedText(raw[field]);
      if (!text) return null;
      localized[field] = text;
    }
  }
  if (section === 'script' && raw.steps !== undefined) {
    if (!Array.isArray(raw.steps) || raw.steps.length === 0) return null;
    for (const step of raw.steps) {
      if (!isPlainObject(step) || !Array.isArray(step.sentences)) return null;
      if (step.sentences.some((s) => typeof s !== 'string' || !s.trim())) return null;
      if (step.pauseSec !== undefined && !(typeof step.pauseSec === 'number' && step.pauseSec >= 0)) {
        return null;
      }
    }
  }
  if (section === 'media') {
    for (const field of ['videoUrl', 'audioUrl']) {
      if (raw[field] !== undefined && !normalizeGuidedMeditationMediaRef(raw[field])) return null;
    }
    for (const field of ['deliverySha256', 'audioSha256']) {
      if (
        raw[field] !== undefined &&
        (typeof raw[field] !== 'string' || (raw[field] !== '' && !/^[a-f0-9]{64}$/.test(raw[field])))
      ) {
        return null;
      }
    }
    for (const field of ['deliveryBytes', 'audioBytes']) {
      if (raw[field] !== undefined && !intInRange(raw[field], 0, Number.MAX_SAFE_INTEGER)) {
        return null;
      }
    }
  }

  /** @type {Record<string, unknown>} */
  const patch = { id };
  if (raw.enabled === false) patch.enabled = false;
  const order =
    raw.order !== undefined
      ? raw.order
      : inferOrder && fullList
        ? position
        : undefined;
  if (order !== undefined && order !== builtInRows(section).indexOf(builtIn)) {
    patch.order = order;
  }
  if (raw.nominalMinutes !== undefined && raw.nominalMinutes !== builtIn.nominalMinutes) {
    patch.nominalMinutes = raw.nominalMinutes;
  }
  if (
    section === 'media' &&
    raw.durationSec !== undefined &&
    raw.durationSec !== builtIn.durationSec
  ) {
    patch.durationSec = raw.durationSec;
  }
  if (localized.titles) patch.titles = localized.titles;
  if (localized.blurbs) patch.blurbs = localized.blurbs;
  return Object.freeze(patch);
}

function hasEffect(patch) {
  return Object.keys(patch).length > 1;
}

/**
 * @param {unknown} rawList
 * @param {'script' | 'media'} section
 * @param {boolean} strict stored patches must only contain patch fields
 * @returns {GuidedMeditationCatalogPatch[] | null}
 */
function parseSection(rawList, section, strict) {
  if (rawList === undefined) return [];
  if (!Array.isArray(rawList) || rawList.length > MAX_ENTRIES) return null;
  if (rawList.length === 0) return [];
  const out = [];
  const seen = new Set();
  rawList.forEach((entry, position) => {
    if (strict && isPlainObject(entry)) {
      const allowed = new Set(['id', 'enabled', 'order', 'nominalMinutes', 'durationSec', 'titles', 'blurbs']);
      if (Object.keys(entry).some((k) => !allowed.has(k))) return;
    }
    const patch = parseEntry(
      entry,
      section,
      strict ? null : position,
      rawList.length === builtInRows(section).length
    );
    if (!patch || seen.has(patch.id)) return;
    seen.add(patch.id);
    out.push(patch);
  });
  return out;
}

function buildOverlay(payload, strict) {
  if (!isPlainObject(payload)) return null;
  if (payload.schemaVersion !== GUIDED_MEDITATION_CATALOG_SCHEMA_VERSION) return null;
  const script = parseSection(payload.scriptLessons, 'script', strict);
  const media = parseSection(payload.mediaLessons, 'media', strict);
  if (script == null || media == null) return null;
  const scriptLessons = script.filter(hasEffect);
  const mediaLessons = media.filter(hasEffect);
  if (scriptLessons.length === 0 && mediaLessons.length === 0) return null;
  /** @type {Record<string, unknown>} */
  const overlay = { schemaVersion: GUIDED_MEDITATION_CATALOG_SCHEMA_VERSION };
  if (scriptLessons.length) overlay.scriptLessons = Object.freeze(scriptLessons);
  if (mediaLessons.length) overlay.mediaLessons = Object.freeze(mediaLessons);
  return Object.freeze(overlay);
}

/**
 * Parse a remote catalog snapshot (full catalog entries) into normalized patches.
 * @param {unknown} payload
 * @returns {GuidedMeditationCatalogOverlay | null} null when unusable or identical to built-in
 */
export function parseGuidedMeditationCatalogOverlay(payload) {
  return buildOverlay(payload, false);
}

/**
 * Parse a previously stored normalized overlay (patch form).
 * @param {unknown} payload
 * @returns {GuidedMeditationCatalogOverlay | null}
 */
export function parseStoredGuidedMeditationCatalogOverlay(payload) {
  return buildOverlay(payload, true);
}

/** @type {GuidedMeditationCatalogOverlay | null} */
let activeOverlay = null;
let hydrated = false;
/** @type {Set<() => void>} */
const listeners = new Set();

function getStorage(storage) {
  if (storage !== undefined) return storage;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function notify() {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // listener errors never break catalog reads
    }
  }
}

/**
 * Load the cached remote snapshot once (invalid cache → built-in catalog).
 * @param {Storage | null} [storage]
 */
export function hydrateGuidedMeditationCatalogOverlay(storage) {
  if (hydrated) return;
  hydrated = true;
  try {
    const raw = getStorage(storage)?.getItem?.(GUIDED_MEDITATION_CATALOG_STORAGE_KEY);
    if (!raw) return;
    activeOverlay = parseStoredGuidedMeditationCatalogOverlay(JSON.parse(raw));
  } catch {
    activeOverlay = null;
  }
}

/**
 * @param {unknown} payload raw remote catalog snapshot
 * @param {{ storage?: Storage | null, persist?: boolean }} [opts]
 * @returns {boolean} true when a valid overlay with effect was applied
 */
export function applyGuidedMeditationCatalogOverlay(payload, opts = {}) {
  const parsed = parseGuidedMeditationCatalogOverlay(payload);
  if (!parsed) return false;
  hydrated = true;
  const changed = JSON.stringify(parsed) !== JSON.stringify(activeOverlay);
  activeOverlay = parsed;
  if (opts.persist !== false) {
    try {
      getStorage(opts.storage)?.setItem?.(
        GUIDED_MEDITATION_CATALOG_STORAGE_KEY,
        JSON.stringify(parsed)
      );
    } catch {
      // Quota / privacy mode: keep in-memory overlay only.
    }
  }
  if (changed) notify();
  return true;
}

/**
 * Drop the overlay (memory + cache) and return to the built-in catalog.
 * @param {{ storage?: Storage | null }} [opts]
 */
export function clearGuidedMeditationCatalogOverlay(opts = {}) {
  hydrated = true;
  const changed = activeOverlay != null;
  activeOverlay = null;
  try {
    getStorage(opts.storage)?.removeItem?.(GUIDED_MEDITATION_CATALOG_STORAGE_KEY);
  } catch {
    // ignore
  }
  if (changed) notify();
}

/** @returns {GuidedMeditationCatalogOverlay | null} */
export function getGuidedMeditationCatalogOverlay() {
  hydrateGuidedMeditationCatalogOverlay();
  return activeOverlay;
}

/**
 * @param {() => void} fn
 * @returns {() => void} unsubscribe
 */
export function onGuidedMeditationCatalogChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function resetGuidedMeditationCatalogOverlayForTests() {
  activeOverlay = null;
  hydrated = false;
  listeners.clear();
}

/**
 * @param {readonly object[]} builtIn
 * @param {readonly GuidedMeditationCatalogPatch[] | undefined} patches
 */
function applyPatches(builtIn, patches) {
  if (!patches || patches.length === 0) return builtIn;
  const byId = new Map(patches.map((p) => [p.id, p]));
  const merged = builtIn
    .map((lesson, index) => {
      const patch = byId.get(lesson.id);
      const row = { ...lesson };
      if (patch) {
        if (patch.nominalMinutes !== undefined) row.nominalMinutes = patch.nominalMinutes;
        if (patch.durationSec !== undefined) row.durationSec = patch.durationSec;
        if (patch.titles) row.titles = patch.titles;
        if (patch.blurbs) row.blurbs = patch.blurbs;
      }
      return {
        row: Object.freeze(row),
        hidden: patch?.enabled === false,
        order: patch?.order ?? index,
        index
      };
    })
    .filter((entry) => !entry.hidden)
    .sort((a, b) => a.order - b.order || a.index - b.index)
    .map((entry) => entry.row);
  // Never let remote hide every lesson: an empty list would break the menu.
  return merged.length > 0 ? Object.freeze(merged) : builtIn;
}

/** @returns {readonly object[]} */
export function getActiveGuidedMeditationScriptLessons() {
  const overlay = getGuidedMeditationCatalogOverlay();
  return applyPatches(GUIDED_MEDITATION_SCRIPT_LESSONS, overlay?.scriptLessons);
}

/** @returns {readonly object[]} */
export function getActiveGuidedMeditationMediaLessons() {
  const overlay = getGuidedMeditationCatalogOverlay();
  return applyPatches(GUIDED_MEDITATION_LESSONS, overlay?.mediaLessons);
}

/**
 * Active script lesson by id; falls back to the built-in lesson so a lesson
 * hidden remotely (or a stale id) can still finish / credit.
 * @param {string} id
 */
export function findActiveGuidedMeditationScriptLesson(id) {
  return (
    getActiveGuidedMeditationScriptLessons().find((row) => row.id === id) ||
    GUIDED_MEDITATION_SCRIPT_LESSONS.find((row) => row.id === id) ||
    null
  );
}

/**
 * @param {string} id
 */
export function findActiveGuidedMeditationMediaLesson(id) {
  return (
    getActiveGuidedMeditationMediaLessons().find((row) => row.id === id) ||
    GUIDED_MEDITATION_LESSONS.find((row) => row.id === id) ||
    null
  );
}

/** @returns {boolean} */
export function isActiveGuidedMeditationCatalogAvailable() {
  return getActiveGuidedMeditationScriptLessons().length > 0;
}

/**
 * Display title / blurb: remote localized override for the locale (→ en), else i18n key.
 * @param {object} lesson
 * @param {'title' | 'blurb'} field
 * @param {string} locale
 * @param {(key: string) => string} translate
 */
export function resolveGuidedMeditationLessonText(lesson, field, locale, translate) {
  const map = field === 'title' ? lesson?.titles : lesson?.blurbs;
  if (map && typeof map === 'object') {
    const text = map[locale] || map.en;
    if (typeof text === 'string' && text.trim()) return text;
  }
  const key = field === 'title' ? lesson?.titleKey : lesson?.blurbKey;
  return key ? translate(key) : '';
}
