/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Desktop on-device companion purchase gate (separate from FEATURE_CATALOG).
 * Pro subscription OR Lifetime companion add-on OR Sanctuary Lifetime unlocks generate;
 * Base / Membership alone does not.
 *
 * @see companionAddonSku.js · task-desktop-on-device-companion.md
 */

import { getEntitlementState } from './entitlement/entitlementGate.js';
import { readEntitlementCache } from './entitlement/entitlementState.js';
import {
  COMPANION_ADDON_LIFETIME_ITEM_ID,
  COMPANION_ADDON_LIFETIME_SKU
} from './entitlement/companionAddonSku.js';
import { isClientQaHarnessAllowed } from './clientQaHarnessGate.js';
import {
  FREE_LOCAL_AI_TRIAL_LIMIT,
  consumeFreeLocalAiTrial,
  readFreeLocalAiTrialState
} from './freeLocalAiTrialCounter.js';

export const COMPANION_ENTITLEMENT_STORAGE_KEY =
  'focus-tiger.companion-entitlement.v1';

/** Stripe / Worker plan id for Samatia Pro (B-track + companion). Internal id stays focus-tiger-pro. */
export const FOCUS_TIGER_PRO_PLAN_ID = 'focus-tiger-pro';

/** Display-only USD for Support cards. */
export const FOCUS_TIGER_PRO_PRICE_DISPLAY = '12.99';

/**
 * @param {unknown} raw
 * @returns {{ active: boolean, itemId: string | null, unlockedAt: string | null, via: string | null }}
 */
function getSafeLocalStorage() {
  try {
    return typeof globalThis !== 'undefined'
      ? globalThis.localStorage ?? null
      : null;
  } catch {
    return null;
  }
}

function safeIsoNow(now) {
  try {
    const dt = typeof now === 'function' ? now() : new Date();
    if (dt instanceof Date && !Number.isNaN(dt.getTime())) {
      return dt.toISOString();
    }
  } catch {
    // fallback
  }
  return new Date().toISOString();
}

export function normalizeCompanionEntitlementCache(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { active: false, itemId: null, unlockedAt: null, via: null };
  }
  const o = /** @type {Record<string, unknown>} */ (raw);
  return {
    active: o.active === true,
    itemId:
      typeof o.itemId === 'string' && o.itemId.trim() ? o.itemId.trim() : null,
    unlockedAt:
      typeof o.unlockedAt === 'string' && o.unlockedAt.trim()
        ? o.unlockedAt.trim()
        : null,
    via:
      o.via === 'payment' || o.via === 'preview' || o.via === 'mock'
        ? o.via
        : null
  };
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {ReturnType<typeof normalizeCompanionEntitlementCache>}
 */
export function readCompanionEntitlementCache(storage) {
  if (!storage) return normalizeCompanionEntitlementCache(null);
  try {
    const raw = storage.getItem(COMPANION_ENTITLEMENT_STORAGE_KEY);
    if (!raw) return normalizeCompanionEntitlementCache(null);
    return normalizeCompanionEntitlementCache(JSON.parse(raw));
  } catch {
    return normalizeCompanionEntitlementCache(null);
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {Partial<ReturnType<typeof normalizeCompanionEntitlementCache>>} patch
 * @param {() => Date} [now]
 */
export function writeCompanionEntitlementCache(storage, patch, now = () => new Date()) {
  if (!storage) return readCompanionEntitlementCache(null);
  const safePatch =
    patch && typeof patch === 'object' && !Array.isArray(patch) ? patch : {};
  const prev = readCompanionEntitlementCache(storage);
  const next = normalizeCompanionEntitlementCache({
    ...prev,
    ...safePatch,
    unlockedAt:
      safePatch.active === true && !safePatch.unlockedAt
        ? safeIsoNow(now)
        : safePatch.unlockedAt ?? prev.unlockedAt,
    itemId:
      safePatch.itemId ??
      (safePatch.active === true ? COMPANION_ADDON_LIFETIME_ITEM_ID : prev.itemId)
  });
  try {
    storage.setItem(COMPANION_ENTITLEMENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota / private mode
  }
  return next;
}

/**
 * QA harness: `?companionEntitled=1` (Electron desktop:dev may append).
 *
 * @param {string} [search]
 * @returns {boolean}
 */
export function isCompanionEntitledHarness(search = '') {
  return /(?:^|[?&])companionEntitled=1(?:&|$)/.test(String(search || ''));
}

/**
 * @param {string} [search]
 * @returns {boolean}
 */
export function isCompanionEntitledMockSearch(search = '') {
  return /(?:^|[?&])entitlementMock=pro(?:&|$)/.test(String(search || ''));
}

/**
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {() => Date} [opts.now]
 * @param {string} [opts.search]
 * @param {boolean} [opts.qaHarnessAllowed]
 * @returns {boolean}
 */
export function isProSubscriptionActive({
  storage = getSafeLocalStorage(),
  now = () => new Date(),
  search = typeof location !== 'undefined' ? location.search : '',
  qaHarnessAllowed = isClientQaHarnessAllowed()
} = {}) {
  if (qaHarnessAllowed && isCompanionEntitledMockSearch(search)) return true;
  const sub = getEntitlementState({ storage, now }).subscription;
  const planId = readEntitlementCache(storage).subscription.planId;
  return sub.entitled === true && planId === FOCUS_TIGER_PRO_PLAN_ID;
}

/**
 * Lifetime add-on one-time purchase (not FEATURE_CATALOG).
 *
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 */
export function isCompanionAddonActive({
  storage = getSafeLocalStorage()
} = {}) {
  const cache = readCompanionEntitlementCache(storage);
  return (
    cache.active === true &&
    (cache.itemId === COMPANION_ADDON_LIFETIME_ITEM_ID ||
      cache.itemId === COMPANION_ADDON_LIFETIME_SKU)
  );
}

/**
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {() => Date} [opts.now]
 * @param {string} [opts.search]
 * @param {boolean} [opts.qaHarnessAllowed]
 * @returns {boolean}
 */
export function isCompanionEntitled({
  storage = getSafeLocalStorage(),
  now = () => new Date(),
  search = typeof location !== 'undefined' ? location.search : '',
  qaHarnessAllowed = isClientQaHarnessAllowed()
} = {}) {
  if (qaHarnessAllowed && isCompanionEntitledHarness(search)) return true;
  if (qaHarnessAllowed && isCompanionEntitledMockSearch(search)) return true;
  return (
    isProSubscriptionActive({ storage, now, search, qaHarnessAllowed }) ||
    isCompanionAddonActive({ storage }) ||
    // Sanctuary Lifetime now includes on-device Local AI.
    getEntitlementState({ storage, now }).lifetimeActive === true
  );
}

/**
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {() => Date} [opts.now]
 * @returns {boolean}
 */
export function isLifetimeActiveForAddonOffer({
  storage = getSafeLocalStorage(),
  now = () => new Date()
} = {}) {
  return getEntitlementState({ storage, now }).lifetimeActive === true;
}

export { FREE_LOCAL_AI_TRIAL_LIMIT };

/** Existing user-facing paid tier title key (merged locale value: "Samatia Pro"). */
export const FREE_LOCAL_AI_TRIAL_UPGRADE_TITLE_KEY = 'SUPPORT_PRO_TITLE';

/**
 * Gentle upgrade guidance after the 3 free local AI trials are used.
 * Structured only: no error, no interruption; fixed companion copy continues.
 */
export const FREE_LOCAL_AI_TRIAL_EXHAUSTED_GUIDANCE = Object.freeze({
  kind: 'upgrade',
  productName: 'Samatia Pro',
  titleKey: FREE_LOCAL_AI_TRIAL_UPGRADE_TITLE_KEY,
  gentle: true,
  blocking: false
});

/**
 * Decide whether this user may use real on-device local AI right now, adding
 * the free-user first-3-trials hook on top of the unchanged paid rule.
 *
 * - Paid (isCompanionEntitled: Pro incl. grace, or lifetime companion add-on):
 *   unchanged, via 'paid', never consumes a trial.
 * - Free, trials left, explicit opt-in, model ready: via 'trial', allowed;
 *   consume one trial only after the real generation succeeds.
 * - Free, trials left, explicit opt-in, model not ready / downloading:
 *   not allowed (fixed companion fallback), mayStartDownload true so the
 *   user-initiated flow may start the download. No trial burned.
 * - Free without explicit opt-in: not allowed, mayStartDownload false
 *   (never a silent download).
 * - Free, 3 trials used: not allowed, trialExhausted true, gentle
 *   Samatia Pro upgrade guidance, fixed companion fallback continues.
 *
 * isCompanionEntitled() itself is not changed, so existing callers keep
 * their paid-only behaviour (and never start a download for free users).
 *
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {() => Date} [opts.now]
 * @param {string} [opts.search]
 * @param {boolean} [opts.qaHarnessAllowed]
 * @param {boolean} [opts.userInitiatedLocalAiTrial] explicit "try local AI" action in this call
 * @param {boolean} [opts.modelReady] local model downloaded and ready
 * @param {string | null} [opts.modelPhase] optional status phase ('downloading', ...)
 */
export function resolveCompanionLocalAiAccess({
  storage = getSafeLocalStorage(),
  now = () => new Date(),
  search = typeof location !== 'undefined' ? location.search : '',
  qaHarnessAllowed = isClientQaHarnessAllowed(),
  userInitiatedLocalAiTrial = false,
  modelReady = false,
  modelPhase = null
} = {}) {
  let paid = false;
  try {
    paid = isCompanionEntitled({ storage, now, search, qaHarnessAllowed }) === true;
  } catch {
    paid = false;
  }
  const trial = readFreeLocalAiTrialState(storage);
  const remaining = FREE_LOCAL_AI_TRIAL_LIMIT - trial.used;
  const base = {
    trialLimit: FREE_LOCAL_AI_TRIAL_LIMIT,
    trialsUsed: trial.used,
    trialsRemaining: remaining,
    trialExhausted: false,
    consumeTrialOnSuccess: false,
    mayStartDownload: false,
    fallback: null,
    upgradeGuidance: null
  };
  if (paid) {
    return { ...base, allowed: true, via: 'paid', mayStartDownload: true };
  }
  if (remaining <= 0) {
    return {
      ...base,
      allowed: false,
      via: 'trial-exhausted',
      trialExhausted: true,
      fallback: 'fixed-companion',
      upgradeGuidance: FREE_LOCAL_AI_TRIAL_EXHAUSTED_GUIDANCE
    };
  }
  const optedIn = userInitiatedLocalAiTrial === true || trial.optedIn === true;
  if (!optedIn) {
    return { ...base, allowed: false, via: 'trial-not-opted-in', fallback: 'fixed-companion' };
  }
  if (modelReady !== true) {
    return {
      ...base,
      allowed: false,
      via: modelPhase === 'downloading' ? 'trial-model-downloading' : 'trial-model-not-ready',
      mayStartDownload: true,
      fallback: 'fixed-companion'
    };
  }
  return {
    ...base,
    allowed: true,
    via: 'trial',
    consumeTrialOnSuccess: true
  };
}

/**
 * Call after a real local AI generation succeeded. Burns one trial only when
 * the decision was a free trial (consumeTrialOnSuccess). Paid users, fixed
 * fallbacks and failed generations never burn a trial.
 *
 * @param {ReturnType<typeof resolveCompanionLocalAiAccess> | null | undefined} access
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {boolean} [opts.generationSucceeded]
 * @returns {{ consumed: boolean, trialsRemaining: number }}
 */
export function consumeCompanionLocalAiTrialAfterSuccess(
  access,
  { storage = getSafeLocalStorage(), generationSucceeded = false } = {}
) {
  if (
    generationSucceeded === true &&
    access &&
    typeof access === 'object' &&
    access.via === 'trial' &&
    access.consumeTrialOnSuccess === true
  ) {
    const r = consumeFreeLocalAiTrial(storage);
    return { consumed: r.consumed, trialsRemaining: r.remaining };
  }
  return {
    consumed: false,
    trialsRemaining: FREE_LOCAL_AI_TRIAL_LIMIT - readFreeLocalAiTrialState(storage).used
  };
}
