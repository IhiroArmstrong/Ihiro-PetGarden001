/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Confirm Stripe Checkout in the Electron shell without waiting for Safari
 * to land on the Vite success_url.
 */

import { postCloudJson } from './cloudApiClient.js';
import { confirmCompanionAddonReturnQuery } from './companionAddonCheckout.js';
import { confirmYinArtReturnQuery } from './yinArtCollectionCheckout.js';
import { confirmProReturnQuery } from './proCheckout.js';
import { confirmMembershipReturnQuery } from './membershipCheckout.js';
import { confirmSanctuaryReturnQuery, isSanctuaryUnlocked } from './sanctuaryEntitlementGate.js';
import { consumeTipReturnQuery } from './tipJarGate.js';
import {
  isCompanionAddonActive,
  isProSubscriptionActive
} from './companionEntitlement.js';
import { getEntitlementState } from './entitlement/entitlementGate.js';
import {
  clearDesktopCheckoutPending,
  readDesktopCheckoutPending
} from './desktopCheckoutPending.js';
import { peekCheckoutReturnThanksKind } from './paymentCheckoutThanks.js';

/**
 * Default localStorage, or null when access is blocked (SecurityError) — never throws.
 * @returns {Storage | null}
 */
function safeDefaultLocalStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {string} [search]
 * @returns {import('./desktopCheckoutPending.js').DesktopCheckoutKind | null}
 */
export function checkoutKindFromSearch(search = '') {
  const raw = String(search || '');
  const params = new URLSearchParams(raw.startsWith('?') ? raw.slice(1) : raw);
  if ((params.get('art_session') || '').startsWith('cs_')) return 'art-collection';
  const thanks = peekCheckoutReturnThanksKind(raw);
  if (thanks === 'tip') return 'tea';
  if (thanks === 'sanctuary') return 'sanctuary';
  if (thanks === 'membership') return 'membership';
  if (thanks === 'pro') return 'pro';
  if (thanks === 'companion-addon') return 'companion-addon';
  return null;
}

/**
 * @param {object} opts
 * @param {(args: object) => Promise<{ outcome?: string | null }>} opts.confirm
 * @param {string} opts.sessionParam
 * @param {string | null} opts.sessionId
 * @param {Storage | null} opts.storage
 * @param {string} opts.search
 * @param {(path: string, init?: RequestInit) => Promise<unknown>} opts.postJson
 * @returns {Promise<'success' | 'failed' | 'idle' | 'cancel'>}
 */
async function resumeConfirmableKind({
  confirm,
  sessionParam,
  sessionId,
  storage,
  search,
  postJson
}) {
  if (sessionId) {
    const byId = await confirm({
      storage,
      getSearch: () => `?${sessionParam}=${encodeURIComponent(sessionId)}`,
      replaceUrl: () => {},
      postJson
    });
    if (byId.outcome === 'success') {
      clearDesktopCheckoutPending();
      return 'success';
    }
    if (byId.outcome === 'cancel') {
      clearDesktopCheckoutPending();
      return 'cancel';
    }
  }
  const fromUrl = await confirm({
    storage,
    getSearch: () => search,
    replaceUrl: () => {},
    postJson
  });
  if (fromUrl.outcome === 'success') {
    clearDesktopCheckoutPending();
    return 'success';
  }
  if (fromUrl.outcome === 'cancel') {
    clearDesktopCheckoutPending();
    return 'cancel';
  }
  return 'idle';
}

/**
 * Cancel flag names carried by each kind's Stripe cancel_url.
 * @type {Readonly<Record<string, readonly string[]>>}
 */
const DESKTOP_CHECKOUT_CANCEL_PARAMS = Object.freeze({
  pro: ['pro'],
  'companion-addon': ['companion_addon'],
  sanctuary: ['sanctuary'],
  membership: ['membership'],
  'art-collection': ['art'],
  tea: ['tip', 'tea']
});

/**
 * True when the return query is this kind's cancel return.
 * @param {string | null | undefined} kind
 * @param {string} search
 * @returns {boolean}
 */
function isDesktopCheckoutCancelReturn(kind, search) {
  const names =
    typeof kind === 'string' && Object.hasOwn(DESKTOP_CHECKOUT_CANCEL_PARAMS, kind)
      ? DESKTOP_CHECKOUT_CANCEL_PARAMS[kind]
      : null;
  if (!names) return false;
  const raw = String(search || '');
  const params = new URLSearchParams(raw.startsWith('?') ? raw.slice(1) : raw);
  return names.some((name) => params.get(name) === 'cancel');
}

/**
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {string} [opts.search]
 * @param {(path: string, init?: RequestInit) => Promise<unknown>} [opts.postJson]
 * @returns {Promise<'success' | 'failed' | 'idle' | 'cancel'>}
 */
export async function resumePendingDesktopCheckout({
  storage = safeDefaultLocalStorage(),
  search = typeof location !== 'undefined' ? location.search : '',
  postJson = postCloudJson
} = {}) {
  const pending = readDesktopCheckoutPending();
  const kind = pending?.kind || checkoutKindFromSearch(search);
  if (!kind) return 'idle';
  const sessionId = pending?.sessionId || null;

  // A cancel return must not confirm the stored session id first: that could
  // report success for a checkout the user cancelled, and left the marker
  // pending so the 2.5s resume tick kept re-confirming it.
  if (isDesktopCheckoutCancelReturn(kind, search)) {
    clearDesktopCheckoutPending();
    return 'cancel';
  }

  if (kind === 'sanctuary' && isSanctuaryUnlocked({ storage })) {
    clearDesktopCheckoutPending();
    return 'success';
  }
  if (kind === 'pro' && isProSubscriptionActive({ storage, search })) {
    clearDesktopCheckoutPending();
    return 'success';
  }
  if (kind === 'companion-addon' && isCompanionAddonActive({ storage })) {
    clearDesktopCheckoutPending();
    return 'success';
  }
  if (
    kind === 'membership' &&
    getEntitlementState({ storage }).subscription.entitled === true
  ) {
    clearDesktopCheckoutPending();
    return 'success';
  }

  if (kind === 'pro') {
    return resumeConfirmableKind({
      confirm: confirmProReturnQuery,
      sessionParam: 'pro_session',
      sessionId,
      storage,
      search,
      postJson
    });
  }

  if (kind === 'companion-addon') {
    return resumeConfirmableKind({
      confirm: confirmCompanionAddonReturnQuery,
      sessionParam: 'companion_addon_session',
      sessionId,
      storage,
      search,
      postJson
    });
  }

  if (kind === 'sanctuary') {
    return resumeConfirmableKind({
      confirm: confirmSanctuaryReturnQuery,
      sessionParam: 'sanctuary_session',
      sessionId,
      storage,
      search,
      postJson
    });
  }

  if (kind === 'membership') {
    return resumeConfirmableKind({
      confirm: confirmMembershipReturnQuery,
      sessionParam: 'membership_session',
      sessionId,
      storage,
      search,
      postJson
    });
  }

  if (kind === 'art-collection') {
    return resumeConfirmableKind({
      confirm: confirmYinArtReturnQuery,
      sessionParam: 'art_session',
      sessionId,
      storage,
      search,
      postJson
    });
  }

  if (kind === 'tea') {
    const tip = consumeTipReturnQuery({
      storage,
      search,
      replaceUrl: () => {}
    });
    if (tip.outcome === 'success') {
      clearDesktopCheckoutPending();
      return 'success';
    }
    if (tip.outcome === 'cancel') {
      clearDesktopCheckoutPending();
      return 'cancel';
    }
    return 'idle';
  }

  return 'idle';
}

/**
 * @param {import('./desktopCheckoutPending.js').DesktopCheckoutKind | string | null | undefined} pendingKind
 * @returns {import('./paymentCheckoutThanks.js').PaymentThanksKind | null}
 */
export function paymentThanksKindFromDesktopPending(pendingKind) {
  if (pendingKind === 'companion-addon') return 'companion-addon';
  if (pendingKind === 'sanctuary') return 'sanctuary';
  if (pendingKind === 'membership') return 'membership';
  if (pendingKind === 'tea') return 'tip';
  if (pendingKind === 'pro') return 'pro';
  return null;
}
