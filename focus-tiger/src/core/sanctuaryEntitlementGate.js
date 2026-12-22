/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Yin's Sanctuary · Lifetime entitlement gate (content unlock).
 *
 * ZERO COUPLING (Brief §2.6 · code-review gate):
 * This module and consumers MUST NOT import, read, or depend on the A-track
 * tip-jar gate module or its local tip counters. Unlock decisions are
 * independent. No "prior tip ⇒ discount / bonus unlock" without a separate Brief.
 *
 * Verification: real paid unlocks require server-confirmed Checkout Session.
 * Do NOT reuse optimistic tip-return query patterns here.
 *
 * Prestigious badges live on this entitlement (`badgeIds`) — separate visual
 * catalog from Tip kindness badges; see sanctuaryBadges.js.
 */

import {
  normalizeSanctuaryBadgeIds,
  planSanctuaryBadgeAward
} from './sanctuaryBadges.js';

export const SANCTUARY_STORAGE_KEY = 'focus-tiger.sanctuary-entitlement.v1';

/**
 * Entitlement whose write failed (quota / blocked storage). raw = stored string
 * at failure time, so an external change (clear / backup restore) drops it.
 * @type {WeakMap<object, { raw: string | null, payload: string }>}
 */
const pendingEntitlement = new WeakMap();

function safeRaw(storage) {
  try {
    return storage.getItem(SANCTUARY_STORAGE_KEY);
  } catch {
    return undefined;
  }
}

/** @returns {Storage | null} */
function defaultStorage() {
  try {
    return typeof globalThis !== 'undefined'
      ? globalThis.localStorage ?? null
      : null;
  } catch {
    return null;
  }
}

export const SANCTUARY_LIFETIME_ITEM_ID = 'yin-sanctuary-lifetime';

/**
 * @typedef {{
 *   unlocked: boolean,
 *   unlockedVia: 'payment' | 'preview' | null,
 *   unlockedAt: string | null,
 *   itemId: string,
 *   badgeIds: string[]
 * }} SanctuaryEntitlement
 */

/**
 * @param {unknown} raw
 * @returns {SanctuaryEntitlement}
 */
export function normalizeSanctuaryEntitlement(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      unlocked: false,
      unlockedVia: null,
      unlockedAt: null,
      itemId: SANCTUARY_LIFETIME_ITEM_ID,
      badgeIds: []
    };
  }
  const o = /** @type {Record<string, unknown>} */ (raw);
  const unlockedVia =
    o.unlockedVia === 'payment' || o.unlockedVia === 'preview'
      ? o.unlockedVia
      : null;
  return {
    // Only a real boolean true unlocks; corrupt "false" / 1 must not grant Lifetime.
    unlocked: o.unlocked === true,
    unlockedVia,
    unlockedAt:
      typeof o.unlockedAt === 'string' && o.unlockedAt ? o.unlockedAt : null,
    itemId:
      typeof o.itemId === 'string' && o.itemId
        ? o.itemId
        : SANCTUARY_LIFETIME_ITEM_ID,
    badgeIds: normalizeSanctuaryBadgeIds(o.badgeIds)
  };
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {SanctuaryEntitlement}
 */
export function readSanctuaryEntitlement(storage) {
  if (!storage) return normalizeSanctuaryEntitlement(null);
  const pending =
    typeof storage === 'object' ? pendingEntitlement.get(storage) : undefined;
  if (pending) {
    const raw = safeRaw(storage);
    if (raw === undefined || raw === pending.raw) {
      return normalizeSanctuaryEntitlement(JSON.parse(pending.payload));
    }
    pendingEntitlement.delete(storage);
  }
  try {
    const raw = storage.getItem(SANCTUARY_STORAGE_KEY);
    if (!raw) return normalizeSanctuaryEntitlement(null);
    return normalizeSanctuaryEntitlement(JSON.parse(raw));
  } catch {
    return normalizeSanctuaryEntitlement(null);
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {SanctuaryEntitlement} entitlement
 */
export function writeSanctuaryEntitlement(storage, entitlement) {
  if (!storage) return;
  const canTrack = typeof storage === 'object';
  let payload;
  try {
    const n = normalizeSanctuaryEntitlement(entitlement);
    payload = JSON.stringify({
      unlocked: Boolean(n.unlocked),
      unlockedVia: n.unlockedVia,
      unlockedAt: n.unlockedAt,
      itemId: n.itemId,
      badgeIds: n.badgeIds
    });
    storage.setItem(SANCTUARY_STORAGE_KEY, payload);
    // Silent no-op writes do not throw; confirm by reading back.
    if (safeRaw(storage) === payload) {
      if (canTrack) pendingEntitlement.delete(storage);
      return;
    }
  } catch {
    // keep unpersisted entitlement in memory below
  }
  if (canTrack && typeof payload === 'string') {
    const raw = safeRaw(storage);
    pendingEntitlement.set(storage, {
      raw: raw === undefined ? null : raw,
      payload
    });
  }
}

/**
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @returns {boolean}
 */
export function isSanctuaryUnlocked({ storage = defaultStorage() } = {}) {
  return readSanctuaryEntitlement(storage).unlocked === true;
}

/**
 * Lifetime CTA on the Sanctuary card must not open Stripe after unlock.
 *
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @returns {boolean}
 */
export function shouldStartSanctuaryLifetimeCheckout({ storage = defaultStorage() } = {}) {
  return isSanctuaryUnlocked({ storage }) !== true;
}

/** Invalid injected clock must not abort a confirmed unlock. */
function safeUnlockedAtIso(now) {
  try {
    const d = typeof now === 'function' ? now() : null;
    if (d instanceof Date && Number.isFinite(d.getTime())) {
      return d.toISOString();
    }
  } catch {
    // fall through
  }
  return new Date().toISOString();
}

/**
 * Preview / lab gift only — not a payment path.
 *
 * @param {Storage | null | undefined} storage
 * @param {object} [opts]
 * @param {() => Date} [opts.now]
 * @returns {{ newlyAddedIds: string[] }}
 */
export function markSanctuaryPreview(
  storage,
  { now = () => new Date() } = {}
) {
  const unlockedAt = safeUnlockedAtIso(now);
  const prev = readSanctuaryEntitlement(storage);
  const award = planSanctuaryBadgeAward(storage, prev.badgeIds);
  writeSanctuaryEntitlement(storage, {
    unlocked: true,
    unlockedVia: 'preview',
    unlockedAt,
    itemId: SANCTUARY_LIFETIME_ITEM_ID,
    badgeIds: award.badgeIds
  });
  return { newlyAddedIds: award.newlyAddedIds };
}

/**
 * Call only after server confirms Checkout Session.
 *
 * @param {Storage | null | undefined} storage
 * @param {object} [opts]
 * @param {() => Date} [opts.now]
 * @returns {{ newlyAddedIds: string[] }}
 */
export function markSanctuaryFromPayment(
  storage,
  { now = () => new Date() } = {}
) {
  const unlockedAt = safeUnlockedAtIso(now);
  const prev = readSanctuaryEntitlement(storage);
  const award = planSanctuaryBadgeAward(storage, prev.badgeIds);
  writeSanctuaryEntitlement(storage, {
    unlocked: true,
    unlockedVia: 'payment',
    unlockedAt,
    itemId: SANCTUARY_LIFETIME_ITEM_ID,
    badgeIds: award.badgeIds
  });
  return { newlyAddedIds: award.newlyAddedIds };
}

/**
 * Grow prestigious badges when practice level rises.
 * Award when Sanctuary lifetime is unlocked **or** B-track subscription is
 * entitled. Does **not** flip `unlocked` (Membership ≠ Lifetime SKU).
 *
 * @param {Storage | null | undefined} storage
 * @param {{ entitled?: boolean }} [opts]
 * @returns {{ newlyAddedIds: string[] }}
 */
export function syncSanctuaryBadgesFromPractice(storage, { entitled = false } = {}) {
  const prev = readSanctuaryEntitlement(storage);
  if (!prev.unlocked && entitled !== true) return { newlyAddedIds: [] };
  const award = planSanctuaryBadgeAward(storage, prev.badgeIds);
  const same =
    award.badgeIds.length === prev.badgeIds.length &&
    award.badgeIds.every((id, i) => id === prev.badgeIds[i]);
  if (same) return { newlyAddedIds: [] };
  writeSanctuaryEntitlement(storage, {
    ...prev,
    badgeIds: award.badgeIds
  });
  return { newlyAddedIds: award.newlyAddedIds };
}

/**
 * @param {Storage | null | undefined} storage
 */
export function clearSanctuaryEntitlement(storage) {
  writeSanctuaryEntitlement(storage, normalizeSanctuaryEntitlement(null));
}

/**
 * After Checkout return: read `sanctuary_session` query, confirm with server,
 * then unlock locally. Never unlock from the query alone.
 *
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {() => string} [opts.getSearch]
 * @param {(path: string) => void} [opts.replaceUrl]
 * @param {(path: string, init?: RequestInit) => Promise<unknown>} [opts.postJson]
 * @returns {Promise<{ consumed: boolean, unlocked: boolean, outcome: 'success' | 'cancel' | 'failed' | null }>}
 */
export async function confirmSanctuaryReturnQuery({
  storage = defaultStorage(),
  getSearch = () =>
    typeof location !== 'undefined' ? location.search || '' : '',
  replaceUrl = (path) => {
    if (typeof history !== 'undefined' && history.replaceState) {
      history.replaceState(null, '', path);
    }
  },
  postJson
} = {}) {
  const params = new URLSearchParams(getSearch().replace(/^\?/, ''));
  const cancel = params.get('sanctuary') === 'cancel';
  const sessionId = params.get('sanctuary_session') || '';

  const strip = () => {
    params.delete('sanctuary');
    params.delete('sanctuary_session');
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
    const body = await postJson('/api/confirm-sanctuary-session', {
      body: JSON.stringify({ sessionId })
    });
    const unlocked =
      body &&
      typeof body === 'object' &&
      /** @type {{ unlocked?: unknown }} */ (body).unlocked === true;
    if (unlocked) {
      markSanctuaryFromPayment(storage);
      return { consumed: true, unlocked: true, outcome: 'success' };
    }
    return { consumed: true, unlocked: false, outcome: 'failed' };
  } catch {
    return { consumed: true, unlocked: false, outcome: 'failed' };
  }
}
