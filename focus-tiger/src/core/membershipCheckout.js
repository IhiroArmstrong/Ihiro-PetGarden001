/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Yin Membership · subscription checkout helpers (B-track unlock via entitlement cache).
 *
 * Verification: same restraint as Sanctuary — never unlock from query alone.
 * Success path patches unified entitlement subscription cache (not a parallel gate).
 *
 * ZERO COUPLING: must not import tipJarGate. Sanctuary gate is independent.
 */

import { postCloudJson } from './cloudApiClient.js';
import {
  applyEntitlementPatch,
  getEntitlementState,
  isEntitled
} from './entitlement/entitlementGate.js';
import { persistMembershipDeviceCredentialFromBody } from './membershipDeviceCredential.js';
import {
  MEMBERSHIP_PLAN_ID,
  normalizeMembershipPlanId
} from './membershipPlanId.js';

export {
  MEMBERSHIP_PLAN_ID,
  MEMBERSHIP_PLAN_ID_MONTHLY,
  MEMBERSHIP_PLAN_ID_YEARLY,
  normalizeMembershipPlanId
} from './membershipPlanId.js';

/**
 * Default storage that tolerates a throwing localStorage getter
 * (SecurityError when storage is blocked). Falls back to null.
 * @returns {Storage | null}
 */
function safeDefaultMembershipStorage() {
  try {
    return typeof globalThis !== 'undefined'
      ? globalThis.localStorage ?? null
      : null;
  } catch {
    return null;
  }
}

/**
 * Read the current query string without throwing on a bad getSearch.
 * @param {() => unknown} getSearch
 * @returns {string}
 */
function safeMembershipSearch(getSearch) {
  try {
    const v = typeof getSearch === 'function' ? getSearch() : '';
    if (typeof v === 'string') return v;
    if (v == null) return '';
    try {
      return String(v);
    } catch {
      return '';
    }
  } catch {
    return '';
  }
}

/**
 * Display-only USD amount for Support / membership cards (`About ${price}`).
 * Stripe recurring Price on the Worker (`STRIPE_MEMBERSHIP_PRICE_ID`) is the
 * billing authority. Amount confirmed 2026-08-15 as **US$6.99 / month**
 * (same pattern as `TIP_JAR_PRICE_USD` / `SANCTUARY_LIFETIME_PRICE_USD`).
 */
export const MEMBERSHIP_PRICE_DISPLAY = '6.99';

/**
 * Apply confirmed subscription fields into entitlement cache.
 *
 * @param {Storage | null | undefined} storage
 * @param {object} opts
 * @param {string} opts.periodEndsAt
 * @param {string} [opts.planId]
 * @param {() => Date} [opts.now]
 * @returns {import('./entitlement/entitlementState.js').EntitlementCache}
 */
export function markMembershipFromPayment(
  storage,
  { periodEndsAt, planId = MEMBERSHIP_PLAN_ID, now = () => new Date() }
) {
  const ends =
    typeof periodEndsAt === 'string' && periodEndsAt.trim()
      ? periodEndsAt.trim()
      : null;
  if (!ends) {
    throw new Error('membership_missing_periodEndsAt');
  }
  return applyEntitlementPatch(
    {
      subscription: {
        active: true,
        periodEndsAt: ends,
        planId: normalizeMembershipPlanId(planId),
        via: 'payment'
      }
    },
    { storage, now, markVerified: true }
  );
}

/**
 * Whether the confirmed subscription patch is readable back from storage.
 * A lifetime holder stays unlocked even if the subscription patch did not land.
 * @param {Storage | null | undefined} storage
 * @param {import('./entitlement/entitlementState.js').EntitlementCache} patched
 * @param {() => Date} now
 */
function membershipPaymentPersisted(storage, patched, now = () => new Date()) {
  if (!storage) return false;
  try {
    const state = getEntitlementState({ storage, now });
    if (state.lifetimeActive === true) return true;
    return state.subscription.periodEndsAt === patched.subscription.periodEndsAt;
  } catch {
    return false;
  }
}

/**
 * After Checkout return: read `membership_session` query, confirm with server,
 * then patch entitlement. Never unlock from the query alone.
 *
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {() => string} [opts.getSearch]
 * @param {(path: string) => void} [opts.replaceUrl]
 * @param {(path: string, init?: RequestInit) => Promise<unknown>} [opts.postJson]
 * @param {() => Date} [opts.now]
 * @returns {Promise<{ consumed: boolean, unlocked: boolean, outcome: 'success' | 'cancel' | 'failed' | null }>}
 */
export async function confirmMembershipReturnQuery({
  storage = safeDefaultMembershipStorage(),
  getSearch = () =>
    typeof location !== 'undefined' ? location.search || '' : '',
  replaceUrl = (path) => {
    if (typeof history !== 'undefined' && history.replaceState) {
      history.replaceState(null, '', path);
    }
  },
  postJson,
  now = () => new Date()
} = {}) {
  const params = new URLSearchParams(safeMembershipSearch(getSearch).replace(/^\?/, ''));
  const cancel = params.get('membership') === 'cancel';
  const sessionId = params.get('membership_session') || '';

  const strip = () => {
    params.delete('membership');
    params.delete('membership_session');
    const qs = params.toString();
    const path =
      typeof location !== 'undefined'
        ? `${location.pathname}${qs ? `?${qs}` : ''}${location.hash || ''}`
        : qs
          ? `?${qs}`
          : '/';
    try {
      replaceUrl(path);
    } catch {
      // ignore
    }
  };

  if (cancel) {
    strip();
    return { consumed: true, unlocked: false, outcome: 'cancel' };
  }
  if (!sessionId.startsWith('cs_')) {
    return { consumed: false, unlocked: false, outcome: null };
  }

  strip();

  if (typeof postJson !== 'function') {
    return { consumed: true, unlocked: false, outcome: 'failed' };
  }

  try {
    const body = await postJson('/api/confirm-membership-session', {
      body: JSON.stringify({ sessionId })
    });
    const active =
      body &&
      typeof body === 'object' &&
      (/** @type {{ active?: unknown, unlocked?: unknown }} */ (body).active ===
        true ||
        /** @type {{ unlocked?: unknown }} */ (body).unlocked === true);
    const periodEndsAt =
      body &&
      typeof body === 'object' &&
      typeof /** @type {{ periodEndsAt?: unknown }} */ (body).periodEndsAt ===
        'string'
        ? /** @type {{ periodEndsAt: string }} */ (body).periodEndsAt
        : '';
    const planId =
      body &&
      typeof body === 'object' &&
      typeof /** @type {{ planId?: unknown }} */ (body).planId === 'string'
        ? /** @type {{ planId: string }} */ (body).planId
        : MEMBERSHIP_PLAN_ID;

    if (active && periodEndsAt) {
      const patched = markMembershipFromPayment(storage, {
        periodEndsAt,
        planId,
        now
      });
      persistMembershipDeviceCredentialFromBody(storage, body);
      if (!membershipPaymentPersisted(storage, patched, now)) {
        // Quota / private mode: the entitlement cache did not land, so the
        // membership is not actually unlocked locally. Report failure instead
        // of a false success (thanks sprite / clearing the pending marker).
        return { consumed: true, unlocked: false, outcome: 'failed' };
      }
      return { consumed: true, unlocked: true, outcome: 'success' };
    }
    return { consumed: true, unlocked: false, outcome: 'failed' };
  } catch {
    return { consumed: true, unlocked: false, outcome: 'failed' };
  }
}

/**
 * Boot: confirm Membership return query once (server-confirmed only).
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 */
export async function bootMembershipReturnConfirm(opts = {}) {
  return confirmMembershipReturnQuery({
    storage: opts.storage,
    postJson: postCloudJson
  });
}

/**
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {() => Date} [opts.now]
 * @returns {boolean}
 */
export function isMembershipActiveLocally({
  storage = safeDefaultMembershipStorage(),
  now = () => new Date()
} = {}) {
  return getEntitlementState({ storage, now }).subscription.entitled === true;
}

/**
 * Advanced RitualFlow scenes unlock with Membership ∪ Sanctuary Lifetime.
 * Menu Subscription (unlocked testId) and the status card use this — not subscription alone.
 *
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {() => Date} [opts.now]
 * @returns {boolean}
 */
export function hasAdvancedScenesUnlock({
  storage = safeDefaultMembershipStorage(),
  now = () => new Date()
} = {}) {
  return isEntitled('ritual.morning.access', { storage, now });
}

/**
 * @typedef {'subscribe' | 'membership-active' | 'sanctuary-active'} PaidContentUnlockView
 */

/**
 * Which Membership card view to show when the user taps the menu unlock row.
 *
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {() => Date} [opts.now]
 * @returns {PaidContentUnlockView}
 */
export function resolvePaidContentUnlockView({
  storage = safeDefaultMembershipStorage(),
  now = () => new Date()
} = {}) {
  if (!hasAdvancedScenesUnlock({ storage, now })) return 'subscribe';
  if (isMembershipActiveLocally({ storage, now })) return 'membership-active';
  return 'sanctuary-active';
}

/**
 * Convenience: advanced rituals / B-tier ongoing keys after membership confirm.
 * @param {string} featureKey
 * @param {object} [opts]
 */
export function isMembershipFeatureEntitled(featureKey, opts = {}) {
  return isEntitled(featureKey, opts);
}

export { postCloudJson, getCloudApiBaseUrl } from './cloudApiClient.js';
