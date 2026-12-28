/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { postCloudJson } from './cloudApiClient.js';
import { COMPANION_ADDON_LIFETIME_ITEM_ID } from './entitlement/companionAddonSku.js';
import {
  isCompanionAddonActive,
  writeCompanionEntitlementCache
} from './companionEntitlement.js';

// T141: the retired one-time companion add-on is no longer sold, so this module
// only confirms a historical Stripe return and keeps the cached entitlement.
// No price is exported or displayed here.

/**
 * @param {Storage | null | undefined} storage
 * @param {object} [opts]
 * @param {string} [opts.itemId]
 * @param {() => Date} [opts.now]
 */
export function markCompanionAddonFromPayment(
  storage,
  { itemId = COMPANION_ADDON_LIFETIME_ITEM_ID, now = () => new Date() } = {}
) {
  return writeCompanionEntitlementCache(
    storage,
    { active: true, itemId, via: 'payment' },
    now
  );
}

/**
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {() => string} [opts.getSearch]
 * @param {(path: string) => void} [opts.replaceUrl]
 * @param {(path: string, init?: RequestInit) => Promise<unknown>} [opts.postJson]
 * @param {() => Date} [opts.now]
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

export async function confirmCompanionAddonReturnQuery({
  storage = getSafeLocalStorage(),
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
  const rawSearch = typeof getSearch === 'function' ? getSearch() : '';
  const params = new URLSearchParams(String(rawSearch ?? '').replace(/^\?/, ''));
  const cancel = params.get('companion_addon') === 'cancel';
  const sessionId = params.get('companion_addon_session') || '';

  const strip = () => {
    params.delete('companion_addon');
    params.delete('companion_addon_session');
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
    const body = await postJson('/api/confirm-companion-addon-session', {
      body: JSON.stringify({ sessionId })
    });
    const unlocked =
      body &&
      typeof body === 'object' &&
      /** @type {{ unlocked?: unknown }} */ (body).unlocked === true;
    const rawItemId =
      body &&
      typeof body === 'object' &&
      typeof /** @type {{ itemId?: unknown }} */ (body).itemId === 'string'
        ? /** @type {{ itemId: string }} */ (body).itemId.trim()
        : '';
    const itemId = rawItemId || COMPANION_ADDON_LIFETIME_ITEM_ID;

    if (unlocked) {
      markCompanionAddonFromPayment(storage, { itemId, now });
      return { consumed: true, unlocked: true, outcome: 'success' };
    }
    return { consumed: true, unlocked: false, outcome: 'failed' };
  } catch {
    return { consumed: true, unlocked: false, outcome: 'failed' };
  }
}

export async function bootCompanionAddonReturnConfirm(opts = {}) {
  return confirmCompanionAddonReturnQuery({
    storage: opts.storage,
    postJson: postCloudJson
  });
}

export function isCompanionAddonActiveLocally(opts = {}) {
  return isCompanionAddonActive(opts);
}

export { postCloudJson } from './cloudApiClient.js';
