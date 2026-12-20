/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Optional cloud taste-layer overlay (weights + daily-wisdom pool).
 * Unknown schemaVersion / malformed payload → keep local freeze tables.
 * Duration banding overlay is applied in sceneAnimationDispatcher only
 * (do not edit HonestyCheckInController for this slice).
 */

import { DAILY_WISDOM_EN } from '../content/daily-wisdom/index.js';
import {
  CALM_ACTION_ARRIVE_EN,
  CALM_ACTION_RECOVER_EN,
  CALM_ACTION_REFLECT_EN
} from '../content/calm-action-wisdom/index.js';
import { COPY_POOLS, getLocale } from '../locales/i18n.js';
import { hashCompanionChannelText } from './companionChannelCopyHash.js';

export const TASTE_LAYER_SCHEMA_VERSION = 1;
/** Quiet Line mixed-pool overlay only; other taste slices stay on schema 1. */
export const QUIET_LINE_OVERLAY_SCHEMA_VERSION = 2;
/** Calm Action Recover + Arrive + Reflect pool overlay (C1+C2+C4 runtime). */
export const CALM_ACTION_OVERLAY_SCHEMA_VERSION = 2;
export const COMPANION_CHANNEL_COPY_OVERLAY_SCHEMA_VERSION = 1;
export const COMPANION_CHANNEL_COPY_CHANNEL_KEYS = Object.freeze([
  'session-end:observed-minutes',
  'awaken-invite:pause',
  'awaken-invite:extend',
  'refocus:acknowledge',
  'moment-whisper:arrive'
]);

// Read-only UI copy-slice overlay (first-release remote layer, PR 3).
export {
  UI_COPY_SLICES_OVERLAY_SCHEMA_VERSION,
  UI_COPY_SLICE_ALLOWLIST,
  UI_COPY_SLICE_KEYS_BY_SLICE,
  getUiCopySlicesOverlay,
  isUiCopySliceAllowedKey,
  isUiCopySliceSafetyKey,
  isUiCopySlicesCloudConfirmed,
  markUiCopySlicesCloudOk,
  overlayUiCopySliceText,
  parseUiCopySlicesOverlay,
  resetUiCopySlicesOverlayForTests,
  setUiCopySlicesOverlay
} from './uiCopySliceOverlayState.js';
import { resetUiCopySlicesOverlayForTests } from './uiCopySliceOverlayState.js';

const RISE_KEYS = new Set(['riseStretchCasual', 'teaDrinking', 'bookReading']);
const WELCOME_KEYS = new Set(['magicBookReading', 'nodGreeting']);
const LIGHT_KEYS = new Set([
  'sessionComplete',
  'mindfulAcknowledge',
  'parrotEarVisit'
]);
const DAILY_WISDOM_IDS = Object.freeze(DAILY_WISDOM_EN.map((e) => e.id));
const QUIET_LINE_KEYS = new Set([
  ...COPY_POOLS.DAILY_ZEN_QUOTE,
  ...COPY_POOLS.DAILY_ZEN_QUOTE_INSIGHT
]);
export const CONFIDE_COPY_TEMPLATE_KEYS = Object.freeze([
  'CONFIDE_BOUNDARY_RESPECT',
  'CONFIDE_COMPANION_PRESENCE',
  'CONFIDE_PREFERENCE_HONESTY',
  'CONFIDE_OBSERVATION_HONESTY'
]);
export const CONFIDE_COPY_CORPUS_IDS = Object.freeze([
  'safety-01',
  'fallback-01',
  'fallback-02',
  'fallback-03',
  'anxious-01',
  'anxious-02',
  'anxious-03',
  'tired-01',
  'tired-02',
  'tired-03',
  'stuck-01',
  'stuck-02',
  'stuck-03',
  'sad-01',
  'sad-02',
  'sad-03',
  'scattered-01',
  'scattered-02',
  'scattered-03'
]);
/**
 * Crisis / safety corpus lines are never taken from the cloud overlay (plan A,
 * 2026-12-20). The client always shows the locally frozen safety copy, even when
 * the deployed Worker still serves an older sentence.
 */
export const CONFIDE_COPY_OVERLAY_SAFETY_EXEMPT_IDS = Object.freeze(['safety-01']);
const CONFIDE_SAFETY_EXEMPT_ID_SET = new Set(CONFIDE_COPY_OVERLAY_SAFETY_EXEMPT_IDS);

/** @param {unknown} id */
export function isConfideCopyOverlaySafetyExemptId(id) {
  return (
    typeof id === 'string' &&
    (CONFIDE_SAFETY_EXEMPT_ID_SET.has(id) || id.startsWith('safety-'))
  );
}

const CONFIDE_TEMPLATE_KEY_SET = new Set(CONFIDE_COPY_TEMPLATE_KEYS);
const CONFIDE_CORPUS_ID_SET = new Set(CONFIDE_COPY_CORPUS_IDS);
export const CALM_ACTION_RECOVER_IDS = Object.freeze(
  CALM_ACTION_RECOVER_EN.map((e) => e.id)
);
export const CALM_ACTION_ARRIVE_IDS = Object.freeze(
  CALM_ACTION_ARRIVE_EN.map((e) => e.id)
);
export const CALM_ACTION_REFLECT_IDS = Object.freeze(
  CALM_ACTION_REFLECT_EN.map((e) => e.id)
);
const CALM_ACTION_RECOVER_ID_SET = new Set(CALM_ACTION_RECOVER_IDS);
const CALM_ACTION_ARRIVE_ID_SET = new Set(CALM_ACTION_ARRIVE_IDS);
const CALM_ACTION_REFLECT_ID_SET = new Set(CALM_ACTION_REFLECT_IDS);

/** @typedef {{ key: string, weight: number }} WeightedEntry */
/** @typedef {{ id: string, text: string, attribution?: string }} DailyWisdomEntry */

/**
 * @typedef {{
 *   riseInterruptPool: ReadonlyArray<WeightedEntry>,
 *   welcomePool: ReadonlyArray<WeightedEntry>,
 *   lightCompletePool: ReadonlyArray<WeightedEntry>,
 *   honestyLongMinMinutes: number
 * }} TasteWeightOverlay
 */

/**
 * @typedef {{
 *   locale: string,
 *   pool: ReadonlyArray<DailyWisdomEntry>
 * }} TasteDailyWisdomOverlay
 */

/** @typedef {{ key: string, text: string }} QuietLineEntry */

/**
 * @typedef {{
 *   locale: string,
 *   pool: ReadonlyArray<QuietLineEntry>
 * }} TasteQuietLineOverlay
 */

/** @typedef {{ key: string, text: string }} ConfideCopyTemplateEntry */
/** @typedef {{ id: string, text: string }} ConfideCopyCorpusEntry */

/**
 * @typedef {{
 *   locale: string,
 *   templates: ReadonlyArray<ConfideCopyTemplateEntry>,
 *   corpus: ReadonlyArray<ConfideCopyCorpusEntry>
 * }} TasteConfideCopyOverlay
 */

/**
 * @typedef {{
 *   locale: string,
 *   recover: ReadonlyArray<{ id: string, text: string }>,
 *   arrive: ReadonlyArray<{ id: string, text: string }>,
 *   reflect: ReadonlyArray<{ id: string, text: string }>
 * }} TasteCalmActionCopyOverlay
 */

/**
 * @typedef {{
 *   id: string,
 *   text: string,
 *   reviewed: true,
 *   reviewer: string,
 *   reviewerType: string,
 *   reviewedOn: string,
 *   contentHash: string
 * }} CompanionChannelCopyLine
 */

/**
 * @typedef {{
 *   locale: string,
 *   overlayLive: boolean,
 *   channels: ReadonlyArray<{
 *     channelId: string,
 *     subtypeId: string,
 *     anchorId: string,
 *     lines: ReadonlyArray<CompanionChannelCopyLine>
 *   }>
 * }} TasteCompanionChannelCopyOverlay
 */

/** @type {TasteWeightOverlay | null} */
let weightOverlay = null;
/** @type {TasteDailyWisdomOverlay | null} */
let dailyWisdomOverlay = null;
/** @type {TasteQuietLineOverlay | null} */
let quietLineOverlay = null;
/** @type {TasteConfideCopyOverlay | null} */
let confideCopyOverlay = null;
/** @type {TasteCalmActionCopyOverlay | null} */
let calmActionCopyOverlay = null;
/** @type {TasteCompanionChannelCopyOverlay | null} */
let companionChannelCopyOverlay = null;
/** Cloud v1 validated even when we skip retaining a freeze-identical copy. */
let weightCloudOk = false;
let dailyCloudOk = false;
let quietLineCloudOk = false;
let confideCopyCloudOk = false;
let calmActionCopyCloudOk = false;
let companionChannelCopyCloudOk = false;

/**
 * @param {unknown} raw
 * @param {ReadonlySet<string>} allowed
 * @returns {WeightedEntry[] | null}
 */
export function parseWeightedPool(raw, allowed) {
  if (!Array.isArray(raw) || raw.length !== allowed.size) return null;
  /** @type {WeightedEntry[]} */
  const out = [];
  const seen = new Set();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') return null;
    const key = /** @type {{ key?: unknown }} */ (entry).key;
    const weight = /** @type {{ weight?: unknown }} */ (entry).weight;
    if (typeof key !== 'string' || !allowed.has(key) || seen.has(key)) return null;
    if (!Number.isFinite(weight) || Number(weight) < 0) return null;
    seen.add(key);
    out.push({ key, weight: Number(weight) });
  }
  if (seen.size !== allowed.size) return null;
  const total = out.reduce((sum, e) => sum + e.weight, 0);
  // Overflow to Infinity would make weighted picks always land on the last entry.
  if (!Number.isFinite(total) || total <= 0) return null;
  if (out.some((e) => /celebrat/i.test(e.key))) return null;
  return out;
}

/**
 * @param {unknown} body
 * @returns {TasteWeightOverlay | null}
 */
export function parseEmotionWeightOverlay(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const o = /** @type {Record<string, unknown>} */ (body);
  if (o.schemaVersion !== TASTE_LAYER_SCHEMA_VERSION) return null;
  const riseInterruptPool = parseWeightedPool(o.riseInterruptPool, RISE_KEYS);
  const welcomePool = parseWeightedPool(o.welcomePool, WELCOME_KEYS);
  const lightCompletePool = parseWeightedPool(o.lightCompletePool, LIGHT_KEYS);
  const honestyLongMinMinutes = o.honestyLongMinMinutes;
  if (!riseInterruptPool || !welcomePool || !lightCompletePool) return null;
  if (
    !Number.isFinite(honestyLongMinMinutes) ||
    Number(honestyLongMinMinutes) < 1 ||
    Number(honestyLongMinMinutes) > 180
  ) {
    return null;
  }
  return {
    riseInterruptPool: Object.freeze(riseInterruptPool.map((e) => Object.freeze({ ...e }))),
    welcomePool: Object.freeze(welcomePool.map((e) => Object.freeze({ ...e }))),
    lightCompletePool: Object.freeze(
      lightCompletePool.map((e) => Object.freeze({ ...e }))
    ),
    honestyLongMinMinutes: Number(honestyLongMinMinutes)
  };
}

/**
 * @param {unknown} body
 * @param {string} [expectedLocale]
 * @returns {TasteDailyWisdomOverlay | null}
 */
export function parseDailyMessageOverlay(body, expectedLocale) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const o = /** @type {Record<string, unknown>} */ (body);
  if (o.schemaVersion !== TASTE_LAYER_SCHEMA_VERSION) return null;
  const rawLocale = typeof o.locale === 'string' ? o.locale.trim() : '';
  if (!rawLocale) return null;
  const have = rawLocale === 'ja' ? 'ja' : 'en';
  if (expectedLocale) {
    const want = expectedLocale === 'ja' ? 'ja' : 'en';
    if (have !== want) return null;
  }
  const poolRaw = o.pool;
  if (!Array.isArray(poolRaw) || poolRaw.length !== DAILY_WISDOM_IDS.length) {
    return null;
  }
  /** @type {DailyWisdomEntry[]} */
  const pool = [];
  const seen = new Set();
  for (const entry of poolRaw) {
    if (!entry || typeof entry !== 'object') return null;
    const id = /** @type {{ id?: unknown }} */ (entry).id;
    const text = /** @type {{ text?: unknown }} */ (entry).text;
    const attribution = /** @type {{ attribution?: unknown }} */ (entry).attribution;
    if (typeof id !== 'string' || !DAILY_WISDOM_IDS.includes(id) || seen.has(id)) {
      return null;
    }
    if (typeof text !== 'string' || !text.trim()) return null;
    if (attribution != null && typeof attribution !== 'string') return null;
    seen.add(id);
    /** @type {DailyWisdomEntry} */
    const next = { id, text: text.trim() };
    if (typeof attribution === 'string' && attribution.trim()) {
      next.attribution = attribution.trim();
    }
    pool.push(next);
  }
  if (seen.size !== DAILY_WISDOM_IDS.length) return null;
  return {
    locale: have,
    pool: Object.freeze(pool.map((e) => Object.freeze({ ...e })))
  };
}

/**
 * @param {unknown} body
 * @param {string} [expectedLocale]
 * @returns {TasteQuietLineOverlay | null}
 */
export function parseQuietLineOverlay(body, expectedLocale) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const o = /** @type {Record<string, unknown>} */ (body);
  if (o.schemaVersion !== QUIET_LINE_OVERLAY_SCHEMA_VERSION) return null;
  const rawLocale = typeof o.locale === 'string' ? o.locale.trim() : '';
  if (!rawLocale) return null;
  const have = rawLocale === 'ja' ? 'ja' : 'en';
  if (expectedLocale) {
    const want = expectedLocale === 'ja' ? 'ja' : 'en';
    if (have !== want) return null;
  }
  const poolRaw = o.pool;
  if (!Array.isArray(poolRaw) || poolRaw.length !== QUIET_LINE_KEYS.size) {
    return null;
  }
  /** @type {QuietLineEntry[]} */
  const pool = [];
  const seen = new Set();
  for (const entry of poolRaw) {
    if (!entry || typeof entry !== 'object') return null;
    const key = /** @type {{ key?: unknown }} */ (entry).key;
    const text = /** @type {{ text?: unknown }} */ (entry).text;
    if (typeof key !== 'string' || !QUIET_LINE_KEYS.has(key) || seen.has(key)) {
      return null;
    }
    if (typeof text !== 'string' || !text.trim()) return null;
    seen.add(key);
    pool.push({ key, text: text.trim() });
  }
  if (seen.size !== QUIET_LINE_KEYS.size) return null;
  return {
    locale: have,
    pool: Object.freeze(pool.map((e) => Object.freeze({ ...e })))
  };
}

/**
 * @param {string} [raw]
 * @returns {'en' | 'ja' | 'zh'}
 */
export function confideCopyOverlayLocale(raw) {
  if (raw === 'ja') return 'ja';
  if (raw === 'zh') return 'zh';
  return 'en';
}

/**
 * @param {unknown} body
 * @param {string} [expectedLocale]
 * @returns {TasteConfideCopyOverlay | null}
 */
export function parseConfideCopyOverlay(body, expectedLocale) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const o = /** @type {Record<string, unknown>} */ (body);
  if (o.schemaVersion !== TASTE_LAYER_SCHEMA_VERSION) return null;
  const have = confideCopyOverlayLocale(
    typeof o.locale === 'string' ? o.locale.trim() : ''
  );
  if (expectedLocale) {
    if (have !== confideCopyOverlayLocale(expectedLocale)) return null;
  }
  const templatesRaw = o.templates;
  const corpusRaw = o.corpus;
  if (
    !Array.isArray(templatesRaw) ||
    templatesRaw.length !== CONFIDE_COPY_TEMPLATE_KEYS.length
  ) {
    return null;
  }
  if (
    !Array.isArray(corpusRaw) ||
    corpusRaw.length !== CONFIDE_COPY_CORPUS_IDS.length
  ) {
    return null;
  }
  /** @type {ConfideCopyTemplateEntry[]} */
  const templates = [];
  const seenKeys = new Set();
  for (const entry of templatesRaw) {
    if (!entry || typeof entry !== 'object') return null;
    const key = /** @type {{ key?: unknown }} */ (entry).key;
    const text = /** @type {{ text?: unknown }} */ (entry).text;
    if (
      typeof key !== 'string' ||
      !CONFIDE_TEMPLATE_KEY_SET.has(key) ||
      seenKeys.has(key)
    ) {
      return null;
    }
    if (typeof text !== 'string' || !text.trim()) return null;
    seenKeys.add(key);
    templates.push({ key, text: text.trim() });
  }
  if (seenKeys.size !== CONFIDE_COPY_TEMPLATE_KEYS.length) return null;

  /** @type {ConfideCopyCorpusEntry[]} */
  const corpus = [];
  const seenIds = new Set();
  for (const entry of corpusRaw) {
    if (!entry || typeof entry !== 'object') return null;
    const id = /** @type {{ id?: unknown }} */ (entry).id;
    const text = /** @type {{ text?: unknown }} */ (entry).text;
    if (
      typeof id !== 'string' ||
      !CONFIDE_CORPUS_ID_SET.has(id) ||
      seenIds.has(id)
    ) {
      return null;
    }
    if (typeof text !== 'string' || !text.trim()) return null;
    seenIds.add(id);
    corpus.push({ id, text: text.trim() });
  }
  if (seenIds.size !== CONFIDE_COPY_CORPUS_IDS.length) return null;
  return {
    locale: have,
    templates: Object.freeze(templates.map((e) => Object.freeze({ ...e }))),
    corpus: Object.freeze(corpus.map((e) => Object.freeze({ ...e })))
  };
}

/**
 * @param {ReadonlyArray<{ id: string, text: string }>} poolRaw
 * @param {ReadonlySet<string>} allowed
 * @param {number} expectedSize
 * @returns {ReadonlyArray<{ id: string, text: string }> | null}
 */
function parseCalmActionPoolSlice(poolRaw, allowed, expectedSize) {
  if (!Array.isArray(poolRaw) || poolRaw.length !== expectedSize) return null;
  /** @type {{ id: string, text: string }[]} */
  const pool = [];
  const seen = new Set();
  for (const entry of poolRaw) {
    if (!entry || typeof entry !== 'object') return null;
    const id = /** @type {{ id?: unknown }} */ (entry).id;
    const text = /** @type {{ text?: unknown }} */ (entry).text;
    if (typeof id !== 'string' || !allowed.has(id) || seen.has(id)) {
      return null;
    }
    if (typeof text !== 'string' || !text.trim()) return null;
    seen.add(id);
    pool.push({ id, text: text.trim() });
  }
  if (seen.size !== expectedSize) return null;
  return Object.freeze(pool.map((e) => Object.freeze({ ...e })));
}

/**
 * @param {unknown} body
 * @param {string} [expectedLocale]
 * @returns {TasteCalmActionCopyOverlay | null}
 */
export function parseCalmActionCopyOverlay(body, expectedLocale) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const o = /** @type {Record<string, unknown>} */ (body);
  if (o.schemaVersion !== CALM_ACTION_OVERLAY_SCHEMA_VERSION) return null;
  const rawLocale = typeof o.locale === 'string' ? o.locale.trim() : '';
  if (!rawLocale) return null;
  const have = rawLocale === 'ja' ? 'ja' : 'en';
  if (expectedLocale) {
    const want = expectedLocale === 'ja' ? 'ja' : 'en';
    if (have !== want) return null;
  }
  const recover = parseCalmActionPoolSlice(
    o.recover,
    CALM_ACTION_RECOVER_ID_SET,
    CALM_ACTION_RECOVER_IDS.length
  );
  const arrive = parseCalmActionPoolSlice(
    o.arrive,
    CALM_ACTION_ARRIVE_ID_SET,
    CALM_ACTION_ARRIVE_IDS.length
  );
  const reflect = parseCalmActionPoolSlice(
    o.reflect,
    CALM_ACTION_REFLECT_ID_SET,
    CALM_ACTION_REFLECT_IDS.length
  );
  if (!recover || !arrive || !reflect) return null;
  return {
    locale: have,
    recover,
    arrive,
    reflect
  };
}


/**
 * @param {unknown} body
 * @param {string} [expectedLocale]
 * @returns {Promise<TasteCompanionChannelCopyOverlay | null>}
 */
export async function parseCompanionChannelCopyOverlay(body, expectedLocale) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const o = /** @type {Record<string, unknown>} */ (body);
  if (o.schemaVersion !== COMPANION_CHANNEL_COPY_OVERLAY_SCHEMA_VERSION) return null;
  if (o.overlayLive !== true && o.overlayLive !== false) return null;
  const rawLocale = typeof o.locale === 'string' ? o.locale.trim() : '';
  if (rawLocale !== 'en') return null;
  if (expectedLocale && expectedLocale !== 'en' && expectedLocale !== '') {
    const want = expectedLocale === 'ja' || expectedLocale === 'zh' ? expectedLocale : 'en';
    if (want !== 'en') return null;
  }
  const pack = o.companionChannelCopy;
  if (!pack || typeof pack !== 'object' || Array.isArray(pack)) return null;
  const channelsRaw = /** @type {{ channels?: unknown }} */ (pack).channels;
  if (!Array.isArray(channelsRaw) || channelsRaw.length !== COMPANION_CHANNEL_COPY_CHANNEL_KEYS.length) {
    return null;
  }
  const allowed = new Set(COMPANION_CHANNEL_COPY_CHANNEL_KEYS);
  const seenKeys = new Set();
  /** @type {TasteCompanionChannelCopyOverlay['channels'] extends ReadonlyArray<infer C> ? C[] : never} */
  const channels = [];
  for (const channel of channelsRaw) {
    if (!channel || typeof channel !== 'object') return null;
    const channelId = /** @type {{ channelId?: unknown }} */ (channel).channelId;
    const subtypeId = /** @type {{ subtypeId?: unknown }} */ (channel).subtypeId;
    const anchorId = /** @type {{ anchorId?: unknown }} */ (channel).anchorId;
    const linesRaw = /** @type {{ lines?: unknown }} */ (channel).lines;
    if (typeof channelId !== 'string' || typeof subtypeId !== 'string') return null;
    const key = `${channelId}:${subtypeId}`;
    if (!allowed.has(key) || seenKeys.has(key)) return null;
    seenKeys.add(key);
    if (!Array.isArray(linesRaw) || linesRaw.length === 0) return null;
    /** @type {CompanionChannelCopyLine[]} */
    const lines = [];
    const seenIds = new Set();
    for (const line of linesRaw) {
      if (!line || typeof line !== 'object') return null;
      const id = /** @type {{ id?: unknown }} */ (line).id;
      const text = /** @type {{ text?: unknown }} */ (line).text;
      const reviewed = /** @type {{ reviewed?: unknown }} */ (line).reviewed;
      const reviewer = /** @type {{ reviewer?: unknown }} */ (line).reviewer;
      const reviewerType = /** @type {{ reviewerType?: unknown }} */ (line).reviewerType;
      const reviewedOn = /** @type {{ reviewedOn?: unknown }} */ (line).reviewedOn;
      const contentHash = /** @type {{ contentHash?: unknown }} */ (line).contentHash;
      if (typeof id !== 'string' || !id.trim() || seenIds.has(id)) return null;
      if (typeof text !== 'string' || !text.trim()) return null;
      if (reviewed !== true) continue;
      if (typeof reviewer !== 'string' || !reviewer.trim()) continue;
      if (typeof reviewerType !== 'string' || !reviewerType.trim()) continue;
      if (typeof reviewedOn !== 'string' || !reviewedOn.trim()) continue;
      if (typeof contentHash !== 'string' || !contentHash.trim()) continue;
      const digest = await hashCompanionChannelText(text);
      if (digest !== contentHash.trim().toLowerCase()) continue;
      seenIds.add(id);
      lines.push({
        id,
        text: text.trim(),
        reviewed: true,
        reviewer: reviewer.trim(),
        reviewerType: reviewerType.trim(),
        reviewedOn: reviewedOn.trim(),
        contentHash: contentHash.trim().toLowerCase()
      });
    }
    if (lines.length === 0) return null;
    channels.push({
      channelId,
      subtypeId,
      anchorId: typeof anchorId === 'string' ? anchorId : '',
      lines: Object.freeze(lines.map((e) => Object.freeze({ ...e })))
    });
  }
  if (seenKeys.size !== COMPANION_CHANNEL_COPY_CHANNEL_KEYS.length) return null;
  return {
    locale: 'en',
    overlayLive: o.overlayLive === true,
    channels: Object.freeze(channels)
  };
}

/** @returns {TasteWeightOverlay | null} */
export function getTasteWeightOverlay() {
  return weightOverlay;
}

/** @returns {TasteDailyWisdomOverlay | null} */
export function getTasteDailyWisdomOverlay() {
  return dailyWisdomOverlay;
}

/** @returns {TasteQuietLineOverlay | null} */
export function getTasteQuietLineOverlay() {
  return quietLineOverlay;
}

/** @returns {TasteConfideCopyOverlay | null} */
export function getTasteConfideCopyOverlay() {
  return confideCopyOverlay;
}

/** @returns {TasteCalmActionCopyOverlay | null} */
export function getTasteCalmActionCopyOverlay() {
  return calmActionCopyOverlay;
}

/** @returns {TasteCompanionChannelCopyOverlay | null} */
export function getTasteCompanionChannelCopyOverlay() {
  return companionChannelCopyOverlay;
}

/** @param {TasteWeightOverlay | null} next */
export function setTasteWeightOverlay(next) {
  weightOverlay = next;
}

/** @param {TasteDailyWisdomOverlay | null} next */
export function setTasteDailyWisdomOverlay(next) {
  dailyWisdomOverlay = next;
}

/** @param {TasteQuietLineOverlay | null} next */
export function setTasteQuietLineOverlay(next) {
  quietLineOverlay = next;
}

/** @param {TasteConfideCopyOverlay | null} next */
export function setTasteConfideCopyOverlay(next) {
  confideCopyOverlay = next;
}

/** @param {TasteCalmActionCopyOverlay | null} next */
export function setTasteCalmActionCopyOverlay(next) {
  calmActionCopyOverlay = next;
}

/** @param {TasteCompanionChannelCopyOverlay | null} next */
export function setTasteCompanionChannelCopyOverlay(next) {
  companionChannelCopyOverlay = next;
}

/** Mark cloud weights as schemaVersion 1 OK without retaining a duplicate freeze copy. */
export function markTasteWeightCloudOk() {
  weightCloudOk = true;
}

/** Mark cloud daily-wisdom as schemaVersion 1 OK without retaining a duplicate freeze copy. */
export function markTasteDailyWisdomCloudOk() {
  dailyCloudOk = true;
}

/** Mark cloud quiet-line as schemaVersion 1 OK without retaining a duplicate freeze copy. */
export function markTasteQuietLineCloudOk() {
  quietLineCloudOk = true;
}

/** Mark cloud Confide copy as schemaVersion 1 OK without retaining a duplicate freeze copy. */
export function markTasteConfideCopyCloudOk() {
  confideCopyCloudOk = true;
}

/** Mark cloud Calm Action copy as schemaVersion 1 OK without retaining a duplicate freeze copy. */
export function markTasteCalmActionCopyCloudOk() {
  calmActionCopyCloudOk = true;
}

export function markTasteCompanionChannelCopyCloudOk() {
  companionChannelCopyCloudOk = true;
}

/** @returns {boolean} */
export function isTasteWeightCloudConfirmed() {
  return weightCloudOk || Boolean(weightOverlay);
}

/** @returns {boolean} */
export function isTasteDailyWisdomCloudConfirmed() {
  return dailyCloudOk || Boolean(dailyWisdomOverlay);
}

/** @returns {boolean} */
export function isTasteQuietLineCloudConfirmed() {
  return quietLineCloudOk || Boolean(quietLineOverlay);
}

/** @returns {boolean} */
export function isTasteConfideCopyCloudConfirmed() {
  return confideCopyCloudOk || Boolean(confideCopyOverlay);
}

/** @returns {boolean} */
export function isTasteCalmActionCopyCloudConfirmed() {
  return calmActionCopyCloudOk || Boolean(calmActionCopyOverlay);
}

/** @returns {boolean} */
export function isTasteCompanionChannelCopyCloudConfirmed() {
  return companionChannelCopyCloudOk || Boolean(companionChannelCopyOverlay);
}

export function resetTasteLayerOverlayForTests() {
  weightOverlay = null;
  dailyWisdomOverlay = null;
  quietLineOverlay = null;
  confideCopyOverlay = null;
  calmActionCopyOverlay = null;
  companionChannelCopyOverlay = null;
  weightCloudOk = false;
  dailyCloudOk = false;
  quietLineCloudOk = false;
  confideCopyCloudOk = false;
  calmActionCopyCloudOk = false;
  companionChannelCopyCloudOk = false;
  resetUiCopySlicesOverlayForTests();
}

/**
 * @param {string} [locale]
 * @returns {ReadonlyArray<DailyWisdomEntry> | null}
 */
export function overlayDailyWisdomPoolForLocale(locale) {
  if (!dailyWisdomOverlay) return null;
  const want = locale === 'ja' ? 'ja' : 'en';
  if (dailyWisdomOverlay.locale !== want) return null;
  return dailyWisdomOverlay.pool;
}

/**
 * @param {string} key
 * @param {string} [locale]
 * @returns {string | null}
 */
export function overlayQuietLineTextForKey(key, locale) {
  if (!quietLineOverlay || !key) return null;
  const want = locale === 'ja' ? 'ja' : 'en';
  if (quietLineOverlay.locale !== want) return null;
  const row = quietLineOverlay.pool.find((e) => e.key === key);
  return row?.text || null;
}

/**
 * @param {string} key
 * @param {string} [locale]
 * @returns {string | null}
 */
export function overlayConfideTemplateTextForKey(key, locale) {
  if (!confideCopyOverlay || !key) return null;
  const want = confideCopyOverlayLocale(locale || getLocale());
  if (confideCopyOverlay.locale !== want) return null;
  const row = confideCopyOverlay.templates.find((e) => e.key === key);
  return row?.text || null;
}

/**
 * @param {string} id
 * @param {string} [locale]
 * @returns {string | null}
 */
export function overlayConfideCorpusTextForId(id, locale) {
  if (!confideCopyOverlay || !id) return null;
  if (isConfideCopyOverlaySafetyExemptId(id)) return null;
  const want = confideCopyOverlayLocale(locale || getLocale());
  if (confideCopyOverlay.locale !== want) return null;
  const row = confideCopyOverlay.corpus.find((e) => e.id === id);
  return row?.text || null;
}

/**
 * @param {string} id
 * @param {string} [locale]
 * @returns {string | null}
 */
export function overlayCalmActionRecoverTextForId(id, locale) {
  if (!calmActionCopyOverlay || !id) return null;
  const want = locale === 'ja' ? 'ja' : 'en';
  if (calmActionCopyOverlay.locale !== want) return null;
  const row = calmActionCopyOverlay.recover.find((e) => e.id === id);
  return row?.text || null;
}

/**
 * @param {string} id
 * @param {string} [locale]
 * @returns {string | null}
 */
export function overlayCalmActionArriveTextForId(id, locale) {
  if (!calmActionCopyOverlay || !id) return null;
  const want = locale === 'ja' ? 'ja' : 'en';
  if (calmActionCopyOverlay.locale !== want) return null;
  const row = calmActionCopyOverlay.arrive.find((e) => e.id === id);
  return row?.text || null;
}

/**
 * @param {string} id
 * @param {string} [locale]
 * @returns {string | null}
 */
export function overlayCalmActionReflectTextForId(id, locale) {
  if (!calmActionCopyOverlay || !id) return null;
  const want = locale === 'ja' ? 'ja' : 'en';
  if (calmActionCopyOverlay.locale !== want) return null;
  const row = calmActionCopyOverlay.reflect.find((e) => e.id === id);
  return row?.text || null;
}

export { DAILY_WISDOM_IDS as TASTE_LAYER_DAILY_WISDOM_IDS };
export { QUIET_LINE_KEYS as TASTE_LAYER_QUIET_LINE_KEYS };
