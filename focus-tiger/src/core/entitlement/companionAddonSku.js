/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Desktop on-device companion · legacy Lifetime add-on SKU id (Plan A, retired).
 *
 * T141: the one-time companion add-on is no longer sold. Its price and Stripe
 * Price constants were removed. The SKU id stays only so historical add-on
 * purchases already cached on this device keep unlocking local AI
 * (see companionEntitlement.js `isCompanionAddonActive`).
 *
 * Sanctuary Lifetime (`yin-sanctuary-lifetime`) covers B-track only and now
 * includes on-device Local AI. Putting this id in FEATURE_CATALOG would let
 * the global lifetime ∪ subscription union grant companion.
 *
 * Current tiers: Membership US$6.99/mo · Samatia Pro US$12.99/mo ·
 * Sanctuary Lifetime US$99.99 one-time.
 *
 * @see docs/FREE_PAID_MATRIX.md A6
 * @see docs/task-briefs/task-desktop-on-device-companion.md
 */

/** Catalog-isolated commerce SKU — never a FEATURE_CATALOG featureKey. */
export const COMPANION_ADDON_LIFETIME_SKU = 'companion.addon.lifetime';

/** Stored itemId when Checkout exists; must stay ≠ SANCTUARY_LIFETIME_ITEM_ID. */
export const COMPANION_ADDON_LIFETIME_ITEM_ID = COMPANION_ADDON_LIFETIME_SKU;

/**
 * @param {unknown} value
 * @returns {boolean}
 */
export function isCompanionAddonLifetimeSku(value) {
  return value === COMPANION_ADDON_LIFETIME_SKU;
}

/**
 * Isolation lock: this SKU must not live in FEATURE_CATALOG.
 *
 * @param {Record<string, unknown> | null | undefined} catalog
 * @returns {boolean}
 */
export function companionAddonIsCatalogIsolated(catalog) {
  if (!catalog || typeof catalog !== 'object') return true;
  return !Object.prototype.hasOwnProperty.call(
    catalog,
    COMPANION_ADDON_LIFETIME_SKU
  );
}

/**
 * T141: the one-time companion add-on is retired for every user, so nobody is
 * offered it any more. Kept as an exported predicate for existing callers.
 *
 * @param {{ lifetimeActive?: boolean }} [_opts]
 * @returns {false}
 */
export function mayOfferCompanionLifetimeAddon(_opts = {}) {
  return false;
}
